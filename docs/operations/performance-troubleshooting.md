> Áp dụng khi LingoPro chậm, timeout, lỗi 503/500 hoặc cần rà soát hiệu năng VPS (`lingopro-vps`). Mục đích: quy trình chẩn đoán và xử lý chuẩn để agent sau tái lập được ngay.

# Chẩn đoán & Tối ưu Hiệu năng LingoPro

## Kiến trúc đường đi request

| Tầng | Hạ tầng thực tế | Ghi chú độ trễ bình thường |
|---|---|---|
| Browser (VN) → Edge | Cloudflare (`HKG` / `SIN`) | ~30–60ms TLS |
| Edge → Tunnel | `cloudflared` (`--protocol http2`, nối tới `SIN`) | +250–350ms vòng `VN → HKG → SIN → VN` |
| VPS (`180.93.113.22`) | Ubuntu 24.04, 2 vCPU, 3.8 GiB RAM, `AS7602` (Vũng Tàu/HCMC) | CPU rảnh ~98%, Next.js local `6–13ms` |
| Session store | Upstash Redis REST (`global-ap1`, Singapore) | ~26ms keep-alive (~150ms cold TLS) |
| Database / Auth | Supabase (`jyhdxhqkftirncbstfpe.supabase.co`, AWS `ap-southeast-1`, SG) | ~50–120ms Auth, ~110–350ms REST đơn giản |

## Quy trình chẩn đoán 5 bước (tách rõ tầng nghẽn)

1. **Kiểm tra sức khỏe phần cứng VPS:**
   ```bash
   node /home/ubuntu/lingopro-watchdog/lingopro-watchdog.mjs --status
   free -h && df -h && uptime
   sar -u -f /var/log/sysstat/sa$(date +%d) | tail -n 20
   ```
   Nếu CPU idle >90%, RAM trống >1 GB và `localMs < 150ms` thì **VPS không nghẽn phần cứng**.

2. **Phân tích lịch sử watchdog (24h–4 ngày):**
   ```bash
   tail -n 30 /home/ubuntu/.local/state/lingopro-watchdog/metrics.jsonl
   ```
   Đối chiếu `localMs`, `publicMs`, `redisMs`, `supabaseMs`, `clockDriftSec`, `storeUnavail5m`. Nếu `supabaseMs` thường xuyên đụng `4000ms` trong khi `localMs` <100ms và `redisMs` ~150ms → nghẽn nằm ở **Supabase origin**, không phải VPS.

3. **Đo tách pha `dns / conn / tls / ttfb` và ĐỐI CHIẾU từ máy ngoài VPS:**
   ```bash
   for url in 'http://127.0.0.1:3000/api/health' 'https://lingopro.online/api/health' 'https://jyhdxhqkftirncbstfpe.supabase.co/auth/v1/health'; do
     curl -sS -o /dev/null --max-time 10 -w "$url -> code=%{http_code} dns=%{time_namelookup}s conn=%{time_connect}s tls=%{time_appconnect}s ttfb=%{time_starttransfer}s total=%{time_total}s\n" "$url"
   done
   ```
   Luôn đo lại `https://jyhdxhqkftirncbstfpe.supabase.co/auth/v1/health` (kèm header `apikey`) từ máy ngoài VPS (khác mạng ISP). Nếu **cả hai mạng** đều có `tls ~0.07s` nhưng `ttfb > 2–10s` (timeout) → **bản thân project Supabase đang quá tải** (cạn Disk IO Budget, Compute CPU, hoặc query lock/scan toàn bảng).

4. **Quét log lỗi ứng dụng 7 ngày qua:**
   ```bash
   journalctl -u lingopro.service --since '7 days ago' --no-pager -o cat \
     | grep -E 'TimeoutError|store_unavailable|provider_auth_error|42703|column words\.status|statement timeout' \
     | sort | uniq -c | sort -rn | head -n 20
   ```

5. **Kiểm tra Cloudflare Tunnel & header:**
   ```bash
   curl -sS http://127.0.0.1:20241/metrics | grep -E '^cloudflared_tunnel_(ha_connections|request_errors|total_requests|response_by_code)'
   curl -sS -I https://lingopro.online/ | grep -iE '^(HTTP|cf-ray|cf-cache-status|cache-control)'
   ```

## Các tối ưu chuẩn đã áp dụng

| Thành phần | Thay đổi | Lý do / Kết quả |
|---|---|---|
| `supabase/migrations/20261221_words_status_and_perf_indexes.sql` | Bổ sung cột `public.words.status` (`approved` / `pending` / `rejected`) + partial index `idx_words_classroom_pending` | Dứt điểm lỗi SQL `42703: column words.status does not exist` ở `GET /api/words?status=pending` & `PATCH /api/words/[id]/status` |
| `src/app/api/**/route.ts` (19 read-only `GET` routes) | Bật `{ allowShortCache: true }` (TTL 30s) cho `getAuthUser` / `getWebUser` | Tránh nhân bản vòng gọi Upstash + Supabase `auth.getUser()` + RPC trên mỗi request đọc |
| `src/instrumentation.ts` | Evict `healthyIpCache` ngay khi request bị abort/timeout + khóa `warmupInFlight` (chu kỳ 45s) | Tránh ghim IP upstream đang treo suốt 90s và tránh chồng chéo warmup khi Supabase chậm |
| `deploy/optimize-server.sh` | Bổ sung `systemd-resolved` local DNS cache (có backup & tự rollback `/etc/resolv.conf`) bên cạnh BBR, `lingopro-timesync.timer`, `tuning.conf`, `journald` 200M | Cắt ~45ms DNS mỗi lần lookup, kéo đồng hồ VPS lệch `27s` về `<3s` |

## Lưu ý vận hành VPS & Supabase

- **Chạy OS tuning (cần mật khẩu `sudo` tương tác):**
  ```powershell
  ssh -t -i "$env:USERPROFILE\.ssh\id_ed25519_deploy" ubuntu@180.93.113.22 "sudo bash /home/ubuntu/Vocab-build/deploy/optimize-server.sh"
  ```
- **Lưu ý RAM ban đêm:** Khung `00:00–08:05`, cụm `Xtigervnc + XFCE + Chrome` (`autolearn.mjs`) chiếm `~1.98 GB RSS`. Nếu sau này đưa PostgreSQL/Redis về local ngay trên VPS 4 GB RAM (`deploy/migrate-supabase-to-local.sh`), cần tắt hoặc tách cụm Chrome/VNC.
- **Khi Supabase origin nghẽn:** Kiểm tra Supabase Dashboard → *Reports → Database / Disk IO Budget / Compute CPU / Query Performance* của project `jyhdxhqkftirncbstfpe` (hoặc dùng Supabase MCP nếu đã kết nối).
- **Tối ưu đường vòng Cloudflare Tunnel (tùy chọn):** Cân nhắc chuyển sang `deploy/Caddyfile` (HTTPS trực tiếp tới IP VPS) hoặc bật Cloudflare Cache Rule cho HTML tĩnh để cắt `+300–400ms`.

## Quy trình sửa & deploy chuẩn (cho agent sau)

- Repo production duy nhất: `https://github.com/FengProfessor/Vocab.git` nhánh `main`.
- Nếu thư mục làm việc chính có file bẩn không liên quan, dùng git worktree sạch (ví dụ `D:\Vibe\Vocab\web-app\.worktrees\perf-vocab-supabase`).
- Mọi thay đổi code, migration, docs phải qua `.github/workflows/deploy-server.yml` (push `main` → quality gate → migration → build bundle → `activate-release.sh` → restart `lingopro.service` → health check).

## NEVER

- **NEVER** bật `{ allowShortCache: true }` trên `POST`/`PATCH`/`PUT`/`DELETE`, `/api/auth/session`, `/api/auth/user`, hoặc `/api/auth/data/[...path]/route.ts` (vi phạm `tests/security/phase2c-auth-boundaries.test.mjs` — yêu cầu fail-closed `503` khi outage).
- **NEVER** sửa file migration đã được apply vào `app_migrations.applied` (lệch checksum sẽ chặn deploy); luôn tạo file migration idempotent mới và đăng ký vào `scripts/apply-p0-migrations.mjs`.
- **NEVER** deploy thủ công bằng `git pull` trên VPS hoặc swap `.next` đi vòng `activate-release.sh`.
- **NEVER** kết luận VPS quá tải chỉ vì app chậm — luôn đối chiếu `localMs` vs `supabaseMs` (và test `curl` từ ngoài VPS) trước.
