#!/usr/bin/env bash
set -Eeuo pipefail

if [[ $# -ne 3 || ! "${1:-}" =~ ^[0-9a-f]{40}$ ]]; then
  echo '[Deploy] Usage: run-deploy.sh EXPECTED_SHA BUILD_DIR LIVE_DIR' >&2
  exit 2
fi
if [[ -z "${CRON_SECRET:-}" ]]; then
  echo '[Deploy] CRON_SECRET is required' >&2
  exit 1
fi

# Chặn ký tự có thể phá dotenv; không ghi giá trị credential vào log.
if [[ -n "${BILLING_WEBHOOK_SECRET:-}" ]]; then
  if [[ ! "$BILLING_WEBHOOK_SECRET" =~ ^[A-Za-z0-9_-]+$ ]] ||
     (( ${#BILLING_WEBHOOK_SECRET} < 32 || ${#BILLING_WEBHOOK_SECRET} > 512 )); then
    echo '[Deploy] BILLING_WEBHOOK_SECRET must be 32-512 URL-safe characters' >&2
    exit 1
  fi
  if [[ "$BILLING_WEBHOOK_SECRET" == "$CRON_SECRET" ]]; then
    echo '[Deploy] Billing and cron credentials must be distinct' >&2
    exit 1
  fi
fi
if [[ -n "${UPSTASH_REDIS_REST_URL:-}" || -n "${UPSTASH_REDIS_REST_TOKEN:-}" ]]; then
  if [[ ! "${UPSTASH_REDIS_REST_URL:-}" =~ ^https://[a-zA-Z0-9-]+\.upstash\.io/?$ ]] ||
     [[ ! "${UPSTASH_REDIS_REST_TOKEN:-}" =~ ^[A-Za-z0-9._=+/\-]+$ ]]; then
    echo '[Deploy] Both valid Upstash REST settings are required together' >&2
    exit 1
  fi
fi

expected_sha="$1"
if [[ -z "${AUTH_SESSION_ENCRYPTION_KEY:-}" || -z "${UPSTASH_REDIS_REST_URL:-}" || -z "${UPSTASH_REDIS_REST_TOKEN:-}" ]]; then
  echo '[Deploy] Server-session encryption and Redis configuration are required' >&2
  exit 1
fi
if [[ -n "${AUTH_SESSION_ENCRYPTION_KEY:-}" ]] &&
   [[ ! "$AUTH_SESSION_ENCRYPTION_KEY" =~ ^[0-9a-fA-F]{64}$ ]]; then
  echo '[Deploy] Auth session encryption key must be 32 bytes encoded as hex' >&2
  exit 1
fi
build_dir="$2"
live_dir="$3"

bash "$build_dir/deploy/prepare-source.sh" "$expected_sha" "$build_dir"

staging_app_dir="$build_dir"
if [[ -d "$build_dir/web-app" ]]; then
  staging_app_dir="$build_dir/web-app"
fi
cd "$staging_app_dir"
echo "[Deploy] Staging app directory: $staging_app_dir"

if [[ -f "$live_dir/.env" ]]; then
  cp "$live_dir/.env" .env
fi
if [[ -f "$live_dir/.env.local" ]]; then
  cp "$live_dir/.env.local" .env.local
fi

echo '[Deploy] Updating CRON_SECRET in staging'
touch .env .env.local
sed -i '/^CRON_SECRET=/d' .env
printf 'CRON_SECRET="%s"\n' "$CRON_SECRET" >> .env
sed -i '/^CRON_SECRET=/d' .env.local
printf 'CRON_SECRET="%s"\n' "$CRON_SECRET" >> .env.local

# Stage B: credential riêng; loại alias legacy chỉ trong staging trước activation.
# Biến không truyền từ CI được giữ nguyên từ env live, không xóa cấu hình host.
set_staging_env() {
  local name="$1" value="$2" env_file
  for env_file in .env .env.local; do
    sed -i "/^[[:space:]]*\(export[[:space:]]\+\)\?${name}[[:space:]]*=/d" "$env_file"
    printf '%s="%s"\n' "$name" "$value" >> "$env_file"
  done
}
if [[ -n "${BILLING_WEBHOOK_SECRET:-}" ]]; then
  set_staging_env BILLING_WEBHOOK_SECRET "$BILLING_WEBHOOK_SECRET"
  echo '[Deploy] Dedicated billing webhook credential staged'
fi
sed -i '/^[[:space:]]*\(export[[:space:]]\+\)\?WEBHOOK_SECRET[[:space:]]*=/d' .env .env.local
if [[ -n "${UPSTASH_REDIS_REST_URL:-}" ]]; then
  set_staging_env UPSTASH_REDIS_REST_URL "$UPSTASH_REDIS_REST_URL"
  set_staging_env UPSTASH_REDIS_REST_TOKEN "$UPSTASH_REDIS_REST_TOKEN"
  echo '[Deploy] Distributed limiter configuration staged'
fi
if [[ -n "${AUTH_SESSION_ENCRYPTION_KEY:-}" ]]; then
  set_staging_env AUTH_SESSION_ENCRYPTION_KEY "$AUTH_SESSION_ENCRYPTION_KEY"
  echo '[Deploy] Auth session encryption configuration staged'
fi

live_app_dir="$live_dir"
if [[ -d "$live_dir/web-app" ]]; then
  live_app_dir="$live_dir/web-app"
fi
echo "[Deploy] Live app directory: $live_app_dir"

if [[ -n "${PREBUILT_BUNDLE:-}" ]]; then
  if [[ ! -f "$PREBUILT_BUNDLE" ]]; then
    echo "[Deploy] Prebuilt bundle is missing: $PREBUILT_BUNDLE" >&2
    exit 1
  fi
  echo '[Deploy] Pruning orphaned candidates and stale rollback backups before unpack'
  rm -rf -- "$live_app_dir"/.next-candidate.* 2>/dev/null || true
  mapfile -t pre_prune_rollbacks < <(find "$live_app_dir" -maxdepth 1 -mindepth 1 -type d -name '.next-previous.*' -printf '%T@ %p\n' 2>/dev/null | sort -rn | tail -n +2 | cut -d' ' -f2-)
  for stale_dir in "${pre_prune_rollbacks[@]}"; do
    if [[ -n "$stale_dir" ]]; then
      rm -rf -- "$stale_dir" || true
    fi
  done

  echo '[Deploy] Unpacking CI-built standalone bundle in staging'
  rm -rf node_modules .next
  (ionice -c3 nice -n 19 tar -xzf "$PREBUILT_BUNDLE") 2>/dev/null || tar -xzf "$PREBUILT_BUNDLE"
  rm -f "$PREBUILT_BUNDLE"
  sync || true

  if [[ ! -f .next/standalone/server.js ]]; then
    echo '[Deploy] Build failed: .next/standalone was not generated' >&2
    exit 1
  fi
  if [[ ! -f .next/.release-commit ]] || [[ "$(cat .next/.release-commit)" != "$expected_sha" ]]; then
    echo '[Deploy] Prebuilt bundle commit does not match expected SHA' >&2
    exit 1
  fi
else
  echo '[Deploy] Installing dependencies in staging'
  npm ci

  echo '[Deploy] Building application in staging'
  export NODE_OPTIONS="${NODE_OPTIONS:---max-old-space-size=2560}"
  export RAYON_NUM_THREADS="${RAYON_NUM_THREADS:-2}"
  npm run build

  if [[ ! -d .next/standalone ]]; then
    echo '[Deploy] Build failed: .next/standalone was not generated' >&2
    exit 1
  fi
  printf '%s\n' "$expected_sha" > .next/.release-commit
fi

echo '[Deploy] Copying static assets to the standalone bundle'
if [[ -d .next/static ]]; then
  cp -r .next/static .next/standalone/.next/ 2>/dev/null || true
fi
rm -rf .next/standalone/public .next/standalone/src/data
if [[ -d public ]]; then
  cp -al public .next/standalone/ 2>/dev/null || cp -r public .next/standalone/ 2>/dev/null || true
fi

compute_sha256() {
  local target="$1"
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$target" | awk '{print $1}'
  elif command -v shasum >/dev/null 2>&1; then
    shasum -a 256 "$target" | awk '{print $1}'
  else
    echo '[Deploy] Neither sha256sum nor shasum is available' >&2
    return 1
  fi
}

sync_toeic_media_packs() {
  local manifest_path="$1"
  local media_cache_dir="${TOEIC_MEDIA_CACHE_DIR:-$HOME/Vocab-media/toeic}"
  local packs_dir="$media_cache_dir/.packs"
  mkdir -p "$packs_dir" "$media_cache_dir/audio/toeic" "$media_cache_dir/images/toeic"

  local raw_line pack sha256 url marker tmp_tar actual_sha entry
  while IFS= read -r raw_line || [[ -n "$raw_line" ]]; do
    raw_line="${raw_line%$'\r'}"
    [[ -z "$raw_line" || "$raw_line" == \#* ]] && continue
    IFS=$'\t' read -r pack sha256 url <<< "$raw_line"

    if [[ ! "$pack" =~ ^[a-z0-9-]+$ ]] || [[ ! "$sha256" =~ ^[0-9a-f]{64}$ ]] || [[ -z "$url" ]]; then
      echo "[Deploy] Invalid TOEIC media manifest row for pack: ${pack:-<empty>}" >&2
      return 1
    fi

    if [[ "$url" =~ ^https://github\.com/FengProfessor/Vocab/releases/download/ ]]; then
      :
    elif [[ "${ALLOW_LOCAL_MEDIA_MANIFEST:-0}" == '1' && "$url" =~ ^file:// ]]; then
      :
    else
      echo "[Deploy] Disallowed TOEIC media URL for pack $pack" >&2
      return 1
    fi

    marker="$packs_dir/${pack}.sha256"
    if [[ -f "$marker" && "$(cat "$marker")" == "$sha256" && -d "$media_cache_dir/audio/toeic/$pack" && -d "$media_cache_dir/images/toeic/$pack" ]]; then
      echo "[Deploy] TOEIC media pack cache hit: $pack"
      continue
    fi

    echo "[Deploy] Fetching TOEIC media pack: $pack"
    tmp_tar="$packs_dir/${pack}.tar.tmp"
    rm -f -- "$tmp_tar"
    if [[ "$url" == file://* ]]; then
      local local_src="${url#file://}"
      cp -f -- "$local_src" "$tmp_tar"
    else
      curl -fsSL --retry 3 --retry-delay 2 --connect-timeout 20 --max-time 300 "$url" -o "$tmp_tar"
    fi

    actual_sha="$(compute_sha256 "$tmp_tar")"
    if [[ "$actual_sha" != "$sha256" ]]; then
      echo "[Deploy] SHA-256 mismatch for TOEIC media pack $pack" >&2
      rm -f -- "$tmp_tar"
      return 1
    fi

    while IFS= read -r entry; do
      entry="${entry#./}"
      if [[ -z "$entry" ]]; then
        continue
      fi
      if [[ "$entry" == /* || "$entry" == ..* || "$entry" == */../* || "$entry" == */.. ]]; then
        echo "[Deploy] Tar path traversal rejected for pack $pack: $entry" >&2
        rm -f -- "$tmp_tar"
        return 1
      fi
      if [[ "$entry" != "audio/toeic/${pack}/"* && "$entry" != "images/toeic/${pack}/"* ]]; then
        echo "[Deploy] Unexpected tar entry rejected for pack $pack: $entry" >&2
        rm -f -- "$tmp_tar"
        return 1
      fi
    done < <(tar -tf "$tmp_tar")

    rm -rf -- "$media_cache_dir/audio/toeic/$pack" "$media_cache_dir/images/toeic/$pack"
    tar -xf "$tmp_tar" -C "$media_cache_dir"
    rm -f -- "$tmp_tar"
    printf '%s\n' "$sha256" > "$marker"
  done < "$manifest_path"

  mkdir -p .next/standalone/public/audio/toeic .next/standalone/public/images/toeic
  cp -al "$media_cache_dir/audio/toeic/." .next/standalone/public/audio/toeic/ 2>/dev/null || cp -r "$media_cache_dir/audio/toeic/." .next/standalone/public/audio/toeic/
  cp -al "$media_cache_dir/images/toeic/." .next/standalone/public/images/toeic/ 2>/dev/null || cp -r "$media_cache_dir/images/toeic/." .next/standalone/public/images/toeic/
  echo '[Deploy] TOEIC persistent media packs linked into standalone bundle'
}

if [[ -f "$staging_app_dir/deploy/toeic-media-manifest.tsv" && "${SKIP_TOEIC_MEDIA_SYNC:-0}" != '1' ]]; then
  sync_toeic_media_packs "$staging_app_dir/deploy/toeic-media-manifest.tsv"
fi

if [[ -d src/data ]]; then
  mkdir -p .next/standalone/src
  cp -al src/data .next/standalone/src/ 2>/dev/null || cp -r src/data .next/standalone/src/ 2>/dev/null || true
fi

if ! bash "$build_dir/deploy/activate-release.sh" "$staging_app_dir" "$live_app_dir" "$expected_sha"; then
  echo '[Deploy] Deployment failed; see activation and rollback status above' >&2
  exit 1
fi

echo '[Deploy] Deployment completed after service and HTTP readiness checks'
