#!/usr/bin/env bash
set -Eeuo pipefail

JOB="${1:-}"
APP_DIR="${APP_DIR:-$HOME/Vocab}"
BASE_URL="${CRON_BASE_URL:-http://127.0.0.1:3000}"

case "$JOB" in
  push-due)
    LOG_FILE="${CRON_LOG_FILE:-/tmp/lingopro-push.log}"
    TIMEOUT_SEC=90
    ;;
  check-expired)
    LOG_FILE="${CRON_LOG_FILE:-/tmp/lingopro-cron.log}"
    TIMEOUT_SEC=60
    ;;
  *)
    echo "[Cron] Usage: $0 <push-due|check-expired>" >&2
    exit 2
    ;;
esac

mkdir -p "$(dirname "$LOG_FILE")"

ENV_FILE="$APP_DIR/.env.local"
if [[ ! -f "$ENV_FILE" ]]; then
  ENV_FILE="$APP_DIR/.env"
fi

TS="$(date -Is)"

if [[ ! -f "$ENV_FILE" ]]; then
  printf '[%s] %s ERROR missing_env_file\n' "$TS" "$JOB" >> "$LOG_FILE"
  exit 1
fi

CRON_SECRET="$(grep -E '^[[:space:]]*(export[[:space:]]+)?CRON_SECRET=' "$ENV_FILE" | head -n 1 | sed -E 's/^[[:space:]]*(export[[:space:]]+)?CRON_SECRET=//' || true)"
CRON_SECRET="${CRON_SECRET//$'\r'/}"
if [[ ( "$CRON_SECRET" == \"*\" && "$CRON_SECRET" == *\" ) || ( "$CRON_SECRET" == \'*\' && "$CRON_SECRET" == *\' ) ]]; then
  CRON_SECRET="${CRON_SECRET:1:${#CRON_SECRET}-2}"
fi

if [[ -z "$CRON_SECRET" ]]; then
  printf '[%s] %s ERROR missing_cron_secret\n' "$TS" "$JOB" >> "$LOG_FILE"
  exit 1
fi

ESCAPED_SECRET="${CRON_SECRET//\\/\\\\}"
ESCAPED_SECRET="${ESCAPED_SECRET//\"/\\\"}"

HTTP_CODE="$(
  printf 'header = "Authorization: Bearer %s"\n' "$ESCAPED_SECRET" \
    | curl -sS --max-time "$TIMEOUT_SEC" -o /dev/null -w '%{http_code}' --config - "${BASE_URL}/api/cron/${JOB}" \
    || echo "000"
)"
HTTP_CODE="${HTTP_CODE//$'\r'/}"
HTTP_CODE="${HTTP_CODE//$'\n'/}"
if [[ ! "$HTTP_CODE" =~ ^[0-9]{3}$ ]]; then
  HTTP_CODE="000"
fi

printf '[%s] %s HTTP %s\n' "$TS" "$JOB" "$HTTP_CODE" >> "$LOG_FILE"

if [[ "$HTTP_CODE" != "200" ]]; then
  exit 1
fi
