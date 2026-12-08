#!/usr/bin/env bash
# Cài crontab an toàn cho user hiện tại (không cần root, không chứa secret hoặc ký tự %).
set -Eeuo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd -P)"
APP_DIR="${APP_DIR:-$HOME/Vocab}"
BIN_DIR="${BIN_DIR:-$HOME/.local/bin}"
TRIGGER_BIN="$BIN_DIR/lingopro-cron-trigger.sh"

ENV_FILE="$APP_DIR/.env.local"
if [[ ! -f "$ENV_FILE" ]]; then
  ENV_FILE="$APP_DIR/.env"
fi

if [[ ! -f "$ENV_FILE" ]]; then
  echo "[cron] Missing $ENV_FILE" >&2
  exit 1
fi

CRON_SECRET="$(grep -E '^[[:space:]]*(export[[:space:]]+)?CRON_SECRET=' "$ENV_FILE" | head -n 1 | sed -E 's/^[[:space:]]*(export[[:space:]]+)?CRON_SECRET=//' || true)"
CRON_SECRET="${CRON_SECRET//$'\r'/}"
if [[ ( "$CRON_SECRET" == \"*\" && "$CRON_SECRET" == *\" ) || ( "$CRON_SECRET" == \'*\' && "$CRON_SECRET" == *\' ) ]]; then
  CRON_SECRET="${CRON_SECRET:1:${#CRON_SECRET}-2}"
fi

if [[ -z "$CRON_SECRET" ]]; then
  echo "[cron] CRON_SECRET trống trong $ENV_FILE — bỏ qua cron" >&2
  exit 1
fi

mkdir -p "$BIN_DIR"
cp "$SCRIPT_DIR/cron-trigger.sh" "$TRIGGER_BIN"
chmod 700 "$TRIGGER_BIN"

TZ_OFFSET="$(date +%z 2>/dev/null || echo '+0000')"
if [[ "$TZ_OFFSET" == "+0700" ]]; then
  EXPIRED_SCHEDULE="5 2 * * *"
else
  EXPIRED_SCHEDULE="5 19 * * *"
fi

CRON_PUSH="*/15 * * * * flock -n /tmp/lingopro-push.lock ${TRIGGER_BIN} push-due"
CRON_EXPIRED="${EXPIRED_SCHEDULE} flock -n /tmp/lingopro-expired.lock ${TRIGGER_BIN} check-expired"
CRON_ROTATE="0 3 * * 0 : > /tmp/lingopro-push.log && : > /tmp/lingopro-cron.log"

for line in "$CRON_PUSH" "$CRON_EXPIRED" "$CRON_ROTATE"; do
  if [[ "$line" == *%* ]]; then
    echo "[cron] Internal error: crontab line contains unescaped '%': $line" >&2
    exit 1
  fi
done

TMP="$(mktemp)"
trap 'rm -f "$TMP"' EXIT

# Chỉ xóa các dòng cron API trigger cũ; giữ nguyên hoàn toàn các dòng khác như lingopro-watchdog.
crontab -l 2>/dev/null \
  | grep -Ev '(lingopro-cron-trigger|/api/cron/(push-due|check-expired)|lingopro-push\.log|lingopro-cron\.log)' \
  > "$TMP" || true

printf '%s\n%s\n%s\n' "$CRON_PUSH" "$CRON_EXPIRED" "$CRON_ROTATE" >> "$TMP"
crontab "$TMP"

touch /tmp/lingopro-push.log /tmp/lingopro-cron.log
chmod 600 /tmp/lingopro-push.log /tmp/lingopro-cron.log || true

echo "[cron] Installed trigger helper: $TRIGGER_BIN"
echo "[cron] Active schedule: push-due (*/15 * * * *), check-expired (${EXPIRED_SCHEDULE}, host offset ${TZ_OFFSET})"
