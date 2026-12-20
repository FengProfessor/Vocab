#!/usr/bin/env bash
# ==============================================================================
# Script Tối Ưu Hóa Tiến Trình Node.js Standalone, Network & Clock (LingoPro Self-Host)
# Operator-only systemd/OS tuning helper — KHÔNG phải script deploy production.
# ==============================================================================
set -euo pipefail

echo "🚀 [Optimize-Server] Đang tối ưu hóa cấu hình VPS cho LingoPro..."

SERVICE_FILE="/etc/systemd/system/lingopro.service"
DROPIN_DIR="/etc/systemd/system/lingopro.service.d"
JOURNALD_DIR="/etc/systemd/journald.conf.d"

# 1. Tối ưu lingopro.service & drop-in giới hạn RAM / ưu tiên CPU
if [ ! -f "$SERVICE_FILE" ]; then
  echo "⚠️ Tệp dịch vụ $SERVICE_FILE chưa tồn tại. Đang tạo mới dịch vụ chuẩn..."
  sudo tee "$SERVICE_FILE" >/dev/null <<'EOF'
[Unit]
Description=LingoPro Next.js Standalone Web App
After=network.target

[Service]
Type=simple
User=ubuntu
WorkingDirectory=/home/ubuntu/Vocab
EnvironmentFile=/home/ubuntu/Vocab/.env.local
ExecStart=/usr/bin/node --max-old-space-size=1536 /home/ubuntu/Vocab/.next/standalone/server.js
Restart=always
RestartSec=3s
Environment=NODE_ENV=production
Environment=PORT=3000

[Install]
WantedBy=multi-user.target
EOF
else
  echo "🔧 Cập nhật --max-old-space-size=1536 (nếu chưa có) & drop-in CPU/RAM..."
  if ! grep -q "max-old-space-size" "$SERVICE_FILE"; then
    sudo sed -i 's|ExecStart=/usr/bin/node /home/ubuntu/Vocab/.next/standalone/server.js|ExecStart=/usr/bin/node --max-old-space-size=1536 /home/ubuntu/Vocab/.next/standalone/server.js|g' "$SERVICE_FILE" || true
  fi
fi

sudo mkdir -p "$DROPIN_DIR"
sudo tee "$DROPIN_DIR/tuning.conf" >/dev/null <<'EOF'
[Service]
Nice=-5
CPUWeight=200
MemoryHigh=1800M
MemoryMax=2600M
LimitNOFILE=65535
EOF

# 2. Giới hạn dung lượng journald tránh phình đĩa
echo "🧹 Giới hạn nhật ký journald tối đa 200M / 14 ngày..."
sudo mkdir -p "$JOURNALD_DIR"
sudo tee "$JOURNALD_DIR/lingopro.conf" >/dev/null <<'EOF'
[Journal]
SystemMaxUse=200M
MaxRetentionSec=14day
EOF
sudo systemctl restart systemd-journald || true
sudo journalctl --vacuum-size=200M || true

# 3. Kích hoạt TCP BBR + fq qdisc (cải thiện đường truyền tới Upstash/Supabase)
if modinfo tcp_bbr >/dev/null 2>&1; then
  echo "🌐 Kích hoạt TCP BBR congestion control + fq qdisc..."
  echo 'tcp_bbr' | sudo tee /etc/modules-load.d/bbr.conf >/dev/null
  sudo modprobe tcp_bbr || true
  sudo tee /etc/sysctl.d/99-lingopro-network.conf >/dev/null <<'EOF'
net.core.default_qdisc = fq
net.ipv4.tcp_congestion_control = bbr
EOF
  sudo sysctl --system >/dev/null || true
else
  echo "ℹ️ Kernel chưa có module tcp_bbr; bỏ qua BBR."
fi

# 4. Fallback đồng bộ đồng hồ qua HTTPS Date header khi nhà cung cấp chặn UDP/123 NTP
echo "🕒 Cài đặt HTTPS dual-source clock sync fallback (lingopro-timesync.timer)..."
sudo tee /usr/local/sbin/lingopro-http-timesync.sh >/dev/null <<'EOF'
#!/usr/bin/env bash
set -euo pipefail

if [ "$(timedatectl show -p NTPSynchronized --value 2>/dev/null || echo no)" = "yes" ]; then
  exit 0
fi

fetch_epoch() {
  local url="$1" hdr epoch
  hdr="$(curl -fsI --max-time 5 "$url" | tr -d '\r' | grep -i '^date:' | head -n1 | sed -E 's/^[Dd]ate:[[:space:]]*//')"
  [ -n "$hdr" ] || return 1
  epoch="$(date -u -d "$hdr" +%s 2>/dev/null || true)"
  [[ "$epoch" =~ ^[0-9]+$ ]] || return 1
  printf '%s\n' "$epoch"
}

t1="$(fetch_epoch https://cloudflare.com)"
t2="$(fetch_epoch https://www.google.com)"

diff_src=$(( t1 > t2 ? t1 - t2 : t2 - t1 ))
if [ "$diff_src" -gt 3 ]; then
  echo "[timesync] Sources disagree by ${diff_src}s; skipping clock update" >&2
  exit 0
fi

now_epoch="$(date -u +%s)"
drift=$(( t1 > now_epoch ? t1 - now_epoch : now_epoch - t1 ))
if [ "$drift" -gt 3 ]; then
  date -u -s "@$t1" >/dev/null
  echo "[timesync] Adjusted UTC clock via dual HTTPS Date (drift=${drift}s)"
fi
EOF
sudo chmod 755 /usr/local/sbin/lingopro-http-timesync.sh

sudo tee /etc/systemd/system/lingopro-timesync.service >/dev/null <<'EOF'
[Unit]
Description=LingoPro Dual-Source HTTPS Clock Sync Fallback
After=network-online.target
Wants=network-online.target

[Service]
Type=oneshot
ExecStart=/usr/local/sbin/lingopro-http-timesync.sh
EOF

sudo tee /etc/systemd/system/lingopro-timesync.timer >/dev/null <<'EOF'
[Unit]
Description=Hourly LingoPro HTTPS Clock Sync Fallback

[Timer]
OnBootSec=2min
OnUnitActiveSec=1h
Persistent=true

[Install]
WantedBy=timers.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable --now lingopro-timesync.timer
sudo systemctl start lingopro-timesync.service || true

# 4.5. Bật local DNS caching qua systemd-resolved (giảm ~45ms DNS mỗi lần lookup xuống <1ms)
if systemctl list-unit-files systemd-resolved.service 2>/dev/null | grep -q '^systemd-resolved\.service'; then
  echo "🔎 Cấu hình local DNS cache (systemd-resolved)..."
  sudo mkdir -p /etc/systemd/resolved.conf.d
  sudo tee /etc/systemd/resolved.conf.d/lingopro-dns.conf >/dev/null <<'EOF'
[Resolve]
DNS=1.1.1.1 8.8.8.8
FallbackDNS=1.0.0.1 8.8.4.4
Cache=yes
EOF
  sudo systemctl enable --now systemd-resolved
  if resolvectl query cloudflare.com >/dev/null 2>&1; then
    if [ ! -L /etc/resolv.conf ] && [ -f /etc/resolv.conf ] && [ ! -f /etc/resolv.conf.pre-lingopro.bak ]; then
      sudo cp -p /etc/resolv.conf /etc/resolv.conf.pre-lingopro.bak
    fi
    sudo ln -sf /run/systemd/resolve/stub-resolv.conf /etc/resolv.conf
    if ! getent hosts cloudflare.com >/dev/null 2>&1; then
      echo "⚠️ DNS check sau khi chuyển stub-resolv.conf thất bại; khôi phục /etc/resolv.conf cũ..." >&2
      if [ -f /etc/resolv.conf.pre-lingopro.bak ]; then
        sudo rm -f /etc/resolv.conf
        sudo cp -p /etc/resolv.conf.pre-lingopro.bak /etc/resolv.conf
      fi
    fi
  else
    echo "⚠️ resolvectl query cloudflare.com thất bại; giữ nguyên /etc/resolv.conf hiện tại." >&2
  fi
else
  echo "ℹ️ systemd-resolved chưa được cài; bỏ qua local DNS cache."
fi

# 5. Giải phóng ~36MB RAM nếu tailscaled đang cài nhưng đã Logged out
if command -v tailscale >/dev/null 2>&1; then
  if tailscale status 2>&1 | grep -q '^Logged out\.'; then
    echo "🧹 Phát hiện tailscaled đã Logged out; tắt tailscaled.service để tiết kiệm RAM..."
    sudo systemctl disable --now tailscaled.service || true
  fi
fi

# 6. Reload & restart app service + in tóm tắt xác minh
sudo systemctl daemon-reload
sudo systemctl restart lingopro.service

echo ""
echo "=== [Optimize-Server] Verification Summary ==="
echo "Congestion control: $(sysctl -n net.ipv4.tcp_congestion_control 2>/dev/null || echo unknown) / $(sysctl -n net.core.default_qdisc 2>/dev/null || echo unknown)"
systemctl show lingopro.service -p ActiveState,SubState,MainPID,MemoryHigh,MemoryMax --no-pager || true
sudo journalctl --disk-usage 2>/dev/null || true
systemctl is-active lingopro-timesync.timer 2>/dev/null || true
echo "DNS cache (systemd-resolved): $(systemctl is-active systemd-resolved 2>/dev/null || echo inactive) -> $(readlink -f /etc/resolv.conf 2>/dev/null || echo unknown)"
sudo ufw status 2>/dev/null | head -n 10 || true
echo "✅ [Optimize-Server] Hoàn tất!"
