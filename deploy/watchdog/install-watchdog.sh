#!/usr/bin/env bash
# Cài đặt & cập nhật LingoPro Self-Healing Watchdog cho user hiện tại (không cần root).
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd -P)"
INSTALL_DIR="$HOME/lingopro-watchdog"
STATE_DIR="$HOME/.local/state/lingopro-watchdog"
CONF_DIR="$HOME/.config/lingopro"
CONF_FILE="$CONF_DIR/watchdog.env"
NODE_BIN="${NODE_BIN:-$(command -v node || echo /usr/bin/node)}"

mkdir -p "$INSTALL_DIR" "$STATE_DIR" "$CONF_DIR"
chmod 700 "$STATE_DIR" "$CONF_DIR"

cp "$SCRIPT_DIR/lingopro-watchdog.mjs" "$INSTALL_DIR/lingopro-watchdog.mjs"
chmod 755 "$INSTALL_DIR/lingopro-watchdog.mjs"

if [[ ! -f "$CONF_FILE" ]]; then
  cat > "$CONF_FILE" <<'EOF'
# Tùy chọn cấu hình cảnh báo Telegram cho LingoPro Watchdog (chmod 600)
# Bỏ dấu # và điền token/chat_id nếu muốn nhận tin nhắn tức thì khi server gặp sự cố:
# ALERT_TELEGRAM_BOT_TOKEN=
# ALERT_TELEGRAM_CHAT_ID=
# WATCHDOG_MEM_MB_THRESHOLD=1800
# WATCHDOG_UPSTREAM_MS_THRESHOLD=1500
# WATCHDOG_DISK_PCT_THRESHOLD=85
# WATCHDOG_MEM_AVAIL_MB_THRESHOLD=500
EOF
  chmod 600 "$CONF_FILE"
fi

CRON_WATCHDOG="*/2 * * * * flock -n /tmp/lingopro-watchdog.lock ${NODE_BIN} ${INSTALL_DIR}/lingopro-watchdog.mjs >> ${STATE_DIR}/cron.log 2>&1"
CRON_LOG_ROTATE="5 3 * * 0 : > ${STATE_DIR}/cron.log"

TMP="$(mktemp)"
trap 'rm -f "$TMP"' EXIT
crontab -l 2>/dev/null | grep -v 'lingopro-watchdog' > "$TMP" || true
printf '%s\n%s\n' "$CRON_WATCHDOG" "$CRON_LOG_ROTATE" >> "$TMP"
crontab "$TMP"

echo "[Watchdog] Installed at $INSTALL_DIR/lingopro-watchdog.mjs"
echo "[Watchdog] Config: $CONF_FILE"
echo "[Watchdog] State:  $STATE_DIR"
echo "[Watchdog] Cron active (every 2 minutes via flock)"
