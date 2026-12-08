#!/usr/bin/env bash
set -Eeuo pipefail

repo_root="$(cd "$(dirname "$0")/../.." && pwd -P)"
test_root="$(mktemp -d)"
cleanup() {
  if [[ "$test_root" == /tmp/tmp.* ]] && [[ -d "$test_root" ]]; then
    rm -rf -- "$test_root"
  fi
}
trap cleanup EXIT

mkdir -p "$test_root/bin" "$test_root/app" "$test_root/logs" "$test_root/home/.local/bin" "$test_root/deploy"
cp "$repo_root/deploy/cron-trigger.sh" "$repo_root/deploy/install-cron.sh" "$test_root/deploy/"
chmod +x "$test_root/deploy/cron-trigger.sh" "$test_root/deploy/install-cron.sh"

SECRET_VALUE='synthetic-cron-secret-with-\and-"quotes"'
printf 'export CRON_SECRET="%s"\n' "$SECRET_VALUE" > "$test_root/app/.env.local"

cat > "$test_root/bin/curl" <<'MOCK'
#!/usr/bin/env bash
set -euo pipefail
printf 'ARGS:%s\n' "$*" > "$TEST_CURL_ARGS"
cat > "$TEST_CURL_STDIN"
printf '%s' "${TEST_HTTP_CODE:-200}"
MOCK
chmod +x "$test_root/bin/curl"

cat > "$test_root/bin/crontab" <<'MOCK'
#!/usr/bin/env bash
set -euo pipefail
if [[ "${1:-}" == "-l" ]]; then
  if [[ -f "$TEST_CRONTAB_STORE" ]]; then
    cat "$TEST_CRONTAB_STORE"
  fi
  exit 0
fi
cp "$1" "$TEST_CRONTAB_STORE"
MOCK
chmod +x "$test_root/bin/crontab"

export PATH="$test_root/bin:$PATH"
export TEST_CURL_ARGS="$test_root/curl.args"
export TEST_CURL_STDIN="$test_root/curl.stdin"
export TEST_CRONTAB_STORE="$test_root/crontab.store"

# 1. Invalid job must exit 2
set +e
APP_DIR="$test_root/app" CRON_LOG_FILE="$test_root/logs/bad.log" bash "$test_root/deploy/cron-trigger.sh" unknown-job 2>/dev/null
status=$?
set -e
[[ "$status" -eq 2 ]] || { echo "FAIL invalid job expected exit 2, got $status"; exit 1; }

# 2. push-due must pass Authorization header via stdin (--config -), not CLI args, and log HTTP 200
TEST_HTTP_CODE=200 APP_DIR="$test_root/app" CRON_LOG_FILE="$test_root/logs/push.log" \
  bash "$test_root/deploy/cron-trigger.sh" push-due

grep -q -- '--config -' "$TEST_CURL_ARGS" || { echo "FAIL curl did not receive --config -"; exit 1; }
if grep -q 'synthetic-cron-secret' "$TEST_CURL_ARGS"; then
  echo "FAIL CRON_SECRET leaked in curl CLI args"
  exit 1
fi
grep -q 'Authorization: Bearer synthetic-cron-secret-with-' "$TEST_CURL_STDIN" || {
  echo "FAIL Authorization header missing on curl stdin"
  exit 1
}
grep -q 'push-due HTTP 200$' "$test_root/logs/push.log" || {
  echo "FAIL push-due HTTP 200 log line missing"
  exit 1
}

# 3. Non-200 HTTP code must exit non-zero and log status code
set +e
TEST_HTTP_CODE=500 APP_DIR="$test_root/app" CRON_LOG_FILE="$test_root/logs/expired.log" \
  bash "$test_root/deploy/cron-trigger.sh" check-expired
status=$?
set -e
[[ "$status" -ne 0 ]] || { echo "FAIL non-200 HTTP expected non-zero exit"; exit 1; }
grep -q 'check-expired HTTP 500$' "$test_root/logs/expired.log" || {
  echo "FAIL check-expired HTTP 500 log line missing"
  exit 1
}

# 4. install-cron.sh must preserve lingopro-watchdog, contain zero '%' and zero secrets
printf '*/2 * * * * flock -n /tmp/lingopro-watchdog.lock /usr/bin/node /home/ubuntu/lingopro-watchdog/lingopro-watchdog.mjs\n' > "$TEST_CRONTAB_STORE"
HOME="$test_root/home" APP_DIR="$test_root/app" BIN_DIR="$test_root/home/.local/bin" \
  bash "$test_root/deploy/install-cron.sh" >/dev/null

grep -q 'lingopro-watchdog.mjs' "$TEST_CRONTAB_STORE" || { echo "FAIL install-cron wiped watchdog entry"; exit 1; }
grep -q 'lingopro-cron-trigger.sh push-due' "$TEST_CRONTAB_STORE" || { echo "FAIL push-due cron entry missing"; exit 1; }
grep -q 'lingopro-cron-trigger.sh check-expired' "$TEST_CRONTAB_STORE" || { echo "FAIL check-expired cron entry missing"; exit 1; }
if grep -q '%' "$TEST_CRONTAB_STORE"; then
  echo "FAIL installed crontab contains unescaped '%'"
  exit 1
fi
if grep -q 'synthetic-cron-secret' "$TEST_CRONTAB_STORE"; then
  echo "FAIL installed crontab leaked CRON_SECRET"
  exit 1
fi

echo "PASS cron-trigger and install-cron tests"
