#!/usr/bin/env bash
# ==============================================================================
# Script Tối Ưu Hóa Tiến Trình Node.js Standalone & Systemd (LingoPro Self-Host)
# Operator-only systemd tuning helper — KHÔNG phải script deploy production.
# ==============================================================================
set -euo pipefail

echo "🚀 [Optimize-Server] Đang tối ưu hóa cấu hình dịch vụ lingopro.service..."

SERVICE_FILE="/etc/systemd/system/lingopro.service"
DROPIN_DIR="/etc/systemd/system/lingopro.service.d"
JOURNALD_DIR="/etc/systemd/journald.conf.d"

if [ ! -f "$SERVICE_FILE" ]; then
  echo "⚠️ Tệp dịch vụ $SERVICE_FILE chưa tồn tại. Đang tạo mới dịch vụ chuẩn..."
  sudo bash -c "cat << 'EOF' > $SERVICE_FILE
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
Nice=-5
CPUWeight=200
MemoryHigh=1800M
Environment=NODE_ENV=production
Environment=PORT=3000
LimitNOFILE=65535

[Install]
WantedBy=multi-user.target
EOF"
else
  echo "🔧 Cập nhật tối ưu RAM (--max-old-space-size=1536) và ưu tiên CPU/RAM drop-in..."
  if ! grep -q "max-old-space-size" "$SERVICE_FILE"; then
    sudo sed -i 's|ExecStart=/usr/bin/node /home/ubuntu/Vocab/.next/standalone/server.js|ExecStart=/usr/bin/node --max-old-space-size=1536 /home/ubuntu/Vocab/.next/standalone/server.js|g' "$SERVICE_FILE" || true
  fi
  sudo mkdir -p "$DROPIN_DIR"
  sudo bash -c "cat << 'EOF' > $DROPIN_DIR/tuning.conf
[Service]
Nice=-5
CPUWeight=200
MemoryHigh=1800M
LimitNOFILE=65535
EOF"
fi

echo "🧹 Giới hạn nhật ký journald tối đa 200M và dọn log cũ..."
sudo mkdir -p "$JOURNALD_DIR"
sudo bash -c "cat << 'EOF' > $JOURNALD_DIR/lingopro.conf
[Journal]
SystemMaxUse=200M
MaxRetentionSec=14day
EOF"
sudo systemctl restart systemd-journald || true
sudo journalctl --vacuum-size=200M || true

sudo systemctl daemon-reload
sudo systemctl restart lingopro.service

echo "✅ [Optimize-Server] Đã tối ưu hóa dịch vụ lingopro.service & journald thành công!"
