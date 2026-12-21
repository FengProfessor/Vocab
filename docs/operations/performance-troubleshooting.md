> Áp dụng khi LingoPro chậm, timeout, lỗi 503/500 hoặc cần rà soát hiệu năng VPS (`lingopro-vps`). Mục đích: quy trình chẩn đoán và xử lý chuẩn để agent sau tái lập được ngay.

# Chẩn đoán & Tối ưu Hiệu năng LingoPro

## Kiến trúc đường đi request

| Tầng | Hạ tầng thực tế | Ghi chú độ trễ bình thường |
|---|---|---|
| Browser (VN) → Edge | Cloudflare (`HKG` / `SIN`) | ~30–60ms TLS |
| Edge → Tunnel | `cloudflared` (`--protocol http2`, nối tới `SIN`) | +250–350ms vòng `VN → HKG → SIN → VN` |
| VPS (`180.93.113.22`) | Ubuntu 24.04, 2 vCPU, 3.8 GiB RAM, `AS7602` (Vũng Tàu/HCMC) | CPU rảnh ~98%, Next.js local `6–13ms` |
| Session store | Upstash Redis REST (`global-ap1`, Singapore) | ~26ms keep-alive (~150ms cold TLS) |
| Database / Auth | Supabase (`jyhdxhqkftirncbstfpe.supabase.co`, AWS `ap-southeast-1`, SG, **Free / Nano 500 MB RAM**) | ~50–120ms Auth, ~110–350ms REST đơn giản; dễ cạn Disk IO Budget |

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

## Điều tra trực tiếp bên trong Supabase bằng ClickHouse `query_logs`

Khi Postgres của gói **Supabase Free (`tier_free`, Nano 500 MB RAM)** bị cạn Disk IO Budget hoặc treo cứng, cả `execute_sql`, `get_advisors`, Supavisor (`EAUTHQUERY: connection to database not available`) lẫn REST API (`HTTP 522`) đều timeout hàng giờ liền (có thể 6–13 tiếng). Riêng **ClickHouse `query_logs`** (qua Supabase MCP) vẫn truy cập được để tìm nguyên nhân gốc:

```sql
-- 1. Kiểm tra tần suất statement timeout & checkpoint theo giờ
SELECT toStartOfHour(timestamp) AS hr,
       countIf(event_message ILIKE '%timeout%') AS timeouts,
       countIf(event_message ILIKE '%checkpoint complete%') AS checkpoints
FROM logs WHERE source = 'postgres_logs'
GROUP BY hr ORDER BY hr DESC LIMIT 24;

-- 2. Tìm endpoint REST nào trả 500/504 gây quá tải Postgres
SELECT event_message, count() AS cnt
FROM logs WHERE source = 'postgrest_logs'
  AND (event_message LIKE '% 500 %' OR event_message LIKE '% 504 %')
GROUP BY event_message ORDER BY cnt DESC LIMIT 20;

-- 3. Kiểm tra thời điểm dừng hẳn (HTTP 522 = Cloudflare timeout tới Postgres origin)
SELECT timestamp, event_message FROM logs
WHERE source = 'edge_logs' ORDER BY timestamp DESC LIMIT 15;
```

## Các tối ưu chuẩn đã áp dụng

| Thành phần | Thay đổi | Lý do / Kết quả |
|---|---|---|
| `src/lib/api/translation.ts` | Xóa truy vấn fallback `.from('words').select('example_vi').eq('example', trimmed)` | Dứt điểm full-table scan không index lên `public.words.example` gây bão `57014 statement timeout` (102 lần/23h, 44 lần ngay giờ trước khi DB treo) và đốt Disk IO Budget |
| `src/app/api/teacher/analytics/route.ts` & `src/app/api/teacher/student-detail/route.ts` | Bỏ cột `id` không tồn tại trên bảng composite-PK (`user_toeic_question_history`, `grammar_micro_progress`) | Dứt điểm lỗi SQL `42703` (8 lần/ngày) trên Teacher Dashboard |
| `supabase/migrations/20261221_words_status_and_perf_indexes.sql` | Bổ sung cột `public.words.status` (`approved` / `pending` / `rejected`), partial index `idx_words_classroom_pending` và `idx_user_toeic_history_user_answered` | Dứt điểm lỗi SQL `42703: column words.status does not exist` & tăng tốc sắp xếp lịch sử TOEIC |
| `scripts/apply-p0-migrations.mjs` | Bổ sung `EAUTHQUERY` / `connection to database not available` vào danh sách lỗi pooler transient để tự retry | Giảm deploy fail oan khi Supavisor chập chờn |
| `src/app/api/**/route.ts` (19 read-only `GET` routes) | Bật `{ allowShortCache: true }` (TTL 30s) cho `getAuthUser` / `getWebUser` | Tránh nhân bản vòng gọi Upstash + Supabase `auth.getUser()` + RPC trên mỗi request đọc |
| `src/instrumentation.ts` | Evict `healthyIpCache` ngay khi request bị abort/timeout + khóa `warmupInFlight` (chu kỳ 45s) | Tránh ghim IP upstream đang treo suốt 90s và tránh chồng chéo warmup khi Supabase chậm |
| `deploy/optimize-server.sh` | Bổ sung `systemd-resolved` local DNS cache (có backup & tự rollback `/etc/resolv.conf`) bên cạnh BBR, `lingopro-timesync.timer`, `tuning.conf`, `journald` 200M | Cắt ~45ms DNS mỗi lần lookup, kéo đồng hồ VPS lệch `27–28s` về `<3s` |

## Lưu ý vận hành VPS & Supabase

- **Quy tắc chạy lệnh quyền `root` trên VPS (bắt buộc với agent sau):** SSH đã tắt đăng nhập bằng mật khẩu (`root@180.93.113.22` sẽ bị `Permission denied (publickey)`), và user `ubuntu` chỉ có `NOPASSWD sudo` cho một số lệnh `systemctl` (không dùng `sudo` mật khẩu). Mọi lệnh cần quyền `root` (như `optimize-server.sh`) luôn hướng dẫn operator chạy qua `ubuntu` + `su - root -c` rồi tự nhập mật khẩu `root` do operator quản lý (tuyệt đối không lưu mật khẩu vào repo/file):
  ```powershell
  ssh -t -i "$env:USERPROFILE\.ssh\id_ed25519_deploy" ubuntu@180.93.113.22 "su - root -c 'bash /home/ubuntu/Vocab-build/deploy/optimize-server.sh'"
  ```
- **Lưu ý RAM ban đêm:** Khung `00:00–08:05`, cụm `Xtigervnc + XFCE + Chrome` (`autolearn.mjs`) chiếm `~1.98 GB RSS`. Nếu sau này đưa PostgreSQL/Redis về local ngay trên VPS 4 GB RAM (`deploy/migrate-supabase-to-local.sh`), cần tắt hoặc tách cụm Chrome/VNC.
- **Khi Supabase origin nghẽn:** Kiểm tra Supabase Dashboard → *Reports → Database / Disk IO Budget / Compute CPU / Query Performance* của project `jyhdxhqkftirncbstfpe` (hoặc dùng Supabase MCP nếu đã kết nối).
- **Tối ưu đường vòng Cloudflare Tunnel (tùy chọn):** Cân nhắc chuyển sang `deploy/Caddyfile` (HTTPS trực tiếp tới IP VPS) hoặc bật Cloudflare Cache Rule cho HTML tĩnh để cắt `+300–400ms`.

## Quy trình sửa & deploy chuẩn (cho agent sau)

- Repo production duy nhất: `https://github.com/FengProfessor/Vocab.git` nhánh `main`.
- Nếu thư mục làm việc chính có file bẩn không liên quan, dùng git worktree sạch (ví dụ `D:\Vibe\Vocab\web-app\.worktrees\perf-vocab-supabase`).
- Mọi thay đổi code, migration, docs phải qua `.github/workflows/deploy-server.yml` (push `main` → quality gate → migration → build bundle → `activate-release.sh` → restart `lingopro.service` → health check).

## NEVER

- **NEVER** truy vấn trực tiếp cột văn bản tự do không có index trên hot path (đặc biệt là `public.words.example` trong `src/lib/api/translation.ts`); chỉ dùng bảng cache có index như `public.translations`.
- **NEVER** chọn cột `id` trên các bảng composite PK (`user_toeic_question_history(user_id, question_id)`, `grammar_micro_progress(user_id, stage)`).
- **NEVER** hướng dẫn chạy `ssh root@180.93.113.22` hoặc `sudo bash ...` dưới user `ubuntu` (sẽ lỗi auth); luôn dùng `ssh -t -i "$env:USERPROFILE\.ssh\id_ed25519_deploy" ubuntu@180.93.113.22 "su - root -c '...'"` và KHÔNG bao giờ lưu mật khẩu vào repo.
- **NEVER** bật `{ allowShortCache: true }` trên `POST`/`PATCH`/`PUT`/`DELETE`, `/api/auth/session`, `/api/auth/user`, hoặc `/api/auth/data/[...path]/route.ts` (vi phạm `tests/security/phase2c-auth-boundaries.test.mjs` — yêu cầu fail-closed `503` khi outage).
- **NEVER** sửa file migration đã được apply vào `app_migrations.applied` (lệch checksum sẽ chặn deploy); luôn tạo file migration idempotent mới và đăng ký vào `scripts/apply-p0-migrations.mjs`.
- **NEVER** deploy thủ công bằng `git pull` trên VPS hoặc swap `.next` đi vòng `activate-release.sh`.
- **NEVER** kết luận VPS quá tải chỉ vì app chậm — luôn đối chiếu `localMs` vs `supabaseMs` (và test `curl` từ ngoài VPS) trước.
