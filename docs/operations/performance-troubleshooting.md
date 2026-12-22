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

> **Phân biệt cảnh báo thật vs nhiễu:** Dòng `Warp server error: Thread killed by timeout manager` xuất hiện đều ở `:00:59 / :15:59 / :30:59 / :45:59` trong `postgrest_logs` là cơ chế dọn socket idle 59s của PostgREST sau cron `push-due` (vô hại nếu `edge_logs` không có 5xx và cron trả `HTTP 200`).

Kiểm tra nhanh top query chậm & index thừa khi Postgres đang sống (qua `execute_sql`):

```sql
-- Top query tốn tổng thời gian nhất
SELECT round(total_exec_time::numeric, 1) AS total_ms, calls,
       round(mean_exec_time::numeric, 1) AS mean_ms,
       left(regexp_replace(query, '\s+', ' ', 'g'), 140) AS query_snippet
FROM extensions.pg_stat_statements
WHERE calls >= 5 AND query NOT ILIKE '%pg_stat_statements%'
ORDER BY total_exec_time DESC LIMIT 15;

-- Liệt kê index thực tế trên các bảng nóng để phát hiện index trùng
SELECT tablename, indexname, indexdef FROM pg_indexes
WHERE schemaname = 'public'
  AND tablename IN ('srs_progress', 'words', 'global_dictionary', 'user_vocab_pack_words')
ORDER BY tablename, indexname;
```

## Các tối ưu chuẩn đã áp dụng

| Thành phần | Thay đổi | Lý do / Kết quả |
|---|---|---|
| `src/app/api/challenges/route.ts` & `src/app/api/challenges/widget/route.ts` | Thêm backoff 1h khi gặp `PGRST205` (bảng `public.challenges` chưa tồn tại) | Dứt điểm `44x` lỗi HTTP 500 trên `lingopro.service` & spam `404` lên Supabase (giữ nguyên `POST` cho security test) |
| `supabase/migrations/20261222_drop_redundant_indexes.sql` | Xóa 2 index trùng hoàn toàn (`idx_srs_progress_user_review_due_sorted` là tập con của `idx_srs_progress_due_covering`; `idx_global_dictionary_word` trùng `global_dictionary_word_key`) | Giảm chi phí ghi & IO trên Nano/Micro Postgres (giữ nguyên `idx_srs_user_word` vì `tests/review-save-perf.test.ts` đang assert) |
| `src/lib/api/translation.ts` | Xóa truy vấn fallback `.from('words').select('example_vi').eq('example', trimmed)` | Dứt điểm full-table scan không index lên `public.words.example` gây bão `57014 statement timeout` (102 lần/23h, 44 lần ngay giờ trước khi DB treo) và đốt Disk IO Budget |
| `src/app/api/teacher/analytics/route.ts` & `src/app/api/teacher/student-detail/route.ts` | Bỏ cột `id` không tồn tại trên bảng composite-PK (`user_toeic_question_history`, `grammar_micro_progress`) | Dứt điểm lỗi SQL `42703` (8 lần/ngày) trên Teacher Dashboard |
| `supabase/migrations/20261221_words_status_and_perf_indexes.sql` | Bổ sung cột `public.words.status` (`approved` / `pending` / `rejected`), partial index `idx_words_classroom_pending` và `idx_user_toeic_history_user_answered` | Dứt điểm lỗi SQL `42703: column words.status does not exist` & tăng tốc sắp xếp lịch sử TOEIC |
| `scripts/apply-p0-migrations.mjs` | Bổ sung `EAUTHQUERY` / `connection to database not available` vào danh sách lỗi pooler transient để tự retry | Giảm deploy fail oan khi Supavisor chập chờn |
| `src/app/api/**/route.ts` (19 read-only `GET` routes) | Bật `{ allowShortCache: true }` (TTL 30s) cho `getAuthUser` / `getWebUser` | Tránh nhân bản vòng gọi Upstash + Supabase `auth.getUser()` + RPC trên mỗi request đọc |
| `src/instrumentation.ts` | Evict `healthyIpCache` ngay khi request bị abort/timeout + khóa `warmupInFlight` (chu kỳ 45s) | Tránh ghim IP upstream đang treo suốt 90s và tránh chồng chéo warmup khi Supabase chậm |
| `deploy/optimize-server.sh` | Bổ sung `systemd-resolved` local DNS cache (có backup & tự rollback `/etc/resolv.conf`) bên cạnh BBR, `lingopro-timesync.timer`, `tuning.conf`, `journald` 200M | Cắt ~45ms DNS mỗi lần lookup, kéo đồng hồ VPS lệch `27–28s` về `0–3s` |

### Baseline kiểm chứng sau 40 giờ chạy thực tế (`2026-12-21 07:36` → `2026-12-22 23:04` VN)

- `1,185` mẫu watchdog: **`localFail=0`**, **`publicFail=0`**, **`redisFail=0`**, **`supaFail=1/1185` (99.92% uptime)**, **`storeUnavailSamples=0`**.
- Độ trễ: `localMs p50=98ms`, `publicMs p50=320ms / p95=432ms`, `redisMs p50=142ms`, `supabaseMs p50=213ms / p95=382ms`, `clockDrift p50=1s / max=3s`.
- GitHub Actions: `12/12` run gần nhất (`Auto Deploy`, `Daily Backup`, `Daily Maintenance`, `Ops Monitor`, `Push Cron`) = `SUCCESS`.

## Lưu ý vận hành VPS & Supabase

- **Quy tắc chạy lệnh quyền `root` trên VPS (bắt buộc với agent sau):** SSH đã tắt đăng nhập bằng mật khẩu (`root@180.93.113.22` sẽ bị `Permission denied (publickey)`), và user `ubuntu` chỉ có `NOPASSWD sudo` cho một số lệnh `systemctl` (không dùng `sudo` mật khẩu). Mọi lệnh cần quyền `root` (như `optimize-server.sh`) luôn hướng dẫn operator chạy qua `ubuntu` + `su - root -c` rồi tự nhập mật khẩu `root` do operator quản lý (tuyệt đối không lưu mật khẩu vào repo/file):
  ```powershell
  ssh -t -i "$env:USERPROFILE\.ssh\id_ed25519_deploy" ubuntu@180.93.113.22 "su - root -c 'bash /home/ubuntu/Vocab-build/deploy/optimize-server.sh'"
  ```
- **Lưu ý RAM ban đêm:** Khung `00:00–08:05`, cụm `Xtigervnc + XFCE + Chrome` (`autolearn.mjs`) chiếm `~1.98 GB RSS`. Nếu sau này đưa PostgreSQL/Redis về local ngay trên VPS 4 GB RAM (`deploy/migrate-supabase-to-local.sh`), cần tắt hoặc tách cụm Chrome/VNC.
- **Khi Supabase origin nghẽn:** Kiểm tra Supabase Dashboard → *Reports → Database / Disk IO Budget / Compute CPU / Query Performance* của project `jyhdxhqkftirncbstfpe` (hoặc dùng Supabase MCP nếu đã kết nối).
- **Tối ưu đường vòng Cloudflare Tunnel (tùy chọn):** Cân nhắc chuyển sang `deploy/Caddyfile` (HTTPS trực tiếp tới IP VPS) hoặc bật Cloudflare Cache Rule cho HTML tĩnh để cắt `+300–400ms`.

## Quy trình chuẩn đầu-cuối cho Agent (8 bước)

1. **Đọc nguồn sự thật trước khi sửa:** `AGENTS.md` (gồm quy trình 4 vai trò cuốn chiếu), `docs/AUTO_PUSH.md`, `docs/operations/production-deploy.md`, `docs/operations/performance-troubleshooting.md`.
2. **Chẩn đoán đa tầng bằng bằng chứng:** Watchdog (`--status` + `metrics.jsonl`), `journalctl -u lingopro.service`, Supabase ClickHouse `query_logs`, và `pg_stat_statements` + `pg_indexes`.
3. **Phân biệt lỗi thật vs nhiễu:** Loại trừ `Warp server error: Thread killed by timeout manager` ở `:00:59/:15:59/:30:59/:45:59` nếu `edge_logs` không có 5xx và cron `push-due` trả `200`; tập trung sửa các lỗi lặp thật (`PGRST205`, `42703`, `57014`, `TimeoutError`, `store_unavailable`).
4. **Sửa đúng scope trên worktree sạch:** Luôn làm việc trên worktree sạch (ví dụ `D:\Vibe\Vocab\web-app\.worktrees\perf-vocab-supabase`), đồng bộ `origin/main` trước khi sửa, stage tường minh từng file (không dùng `git add -A` nếu có thư mục untracked như `agent/`).
5. **Kiểm chứng local bắt buộc trước khi commit:** `node --check`, `bash -n`, `npx eslint <changed-files>` (0 lỗi), các test liên quan (`tests/security/phase3a-low.test.mjs`, `phase2c-auth-boundaries.test.mjs`, ...), `npm run typecheck` (khớp chính xác `tests/security/typecheck-baseline.txt`), `git diff --check`.
6. **Commit & theo dõi auto-push (`docs/AUTO_PUSH.md`):** Dùng conventional commit message (`[skip ci]` nếu chỉ sửa `docs/*.md`); sau `git commit` chờ **15–45s** để kiểm tra commit đã lên `origin/main` (chỉ push tay khi auto-push chưa đẩy hoặc báo lỗi).
7. **Theo dõi workflow chuẩn:** Giám sát `.github/workflows/deploy-server.yml` tới khi cả 3 job (`quality` → `migrate` → `deploy`) đều `PASS`.
8. **Nghiệm thu `[LIVE]` trên production:** Kiểm tra `https://lingopro.online/api/health`, endpoint vừa sửa, `node /home/ubuntu/lingopro-watchdog/lingopro-watchdog.mjs --status`, `journalctl` 5m errors = 0, và Supabase MCP `execute_sql` nếu có migration. Mọi lệnh quyền `root` trên VPS phải đi qua `ubuntu` + `su - root -c '...'` (không lưu mật khẩu).

## NEVER

- **NEVER** truy vấn trực tiếp cột văn bản tự do không có index trên hot path (đặc biệt là `public.words.example` trong `src/lib/api/translation.ts`); chỉ dùng bảng cache có index như `public.translations`.
- **NEVER** chọn cột `id` trên các bảng composite PK (`user_toeic_question_history(user_id, question_id)`, `grammar_micro_progress(user_id, stage)`).
- **NEVER** hướng dẫn chạy `ssh root@180.93.113.22` hoặc `sudo bash ...` dưới user `ubuntu` (sẽ lỗi auth); luôn dùng `ssh -t -i "$env:USERPROFILE\.ssh\id_ed25519_deploy" ubuntu@180.93.113.22 "su - root -c '...'"` và KHÔNG bao giờ lưu mật khẩu vào repo.
- **NEVER** bật `{ allowShortCache: true }` trên `POST`/`PATCH`/`PUT`/`DELETE`, `/api/auth/session`, `/api/auth/user`, hoặc `/api/auth/data/[...path]/route.ts` (vi phạm `tests/security/phase2c-auth-boundaries.test.mjs` — yêu cầu fail-closed `503` khi outage).
- **NEVER** sửa file migration đã được apply vào `app_migrations.applied` (lệch checksum sẽ chặn deploy); luôn tạo file migration idempotent mới và đăng ký vào `scripts/apply-p0-migrations.mjs`.
- **NEVER** deploy thủ công bằng `git pull` trên VPS hoặc swap `.next` đi vòng `activate-release.sh`.
- **NEVER** kết luận VPS quá tải chỉ vì app chậm — luôn đối chiếu `localMs` vs `supabaseMs` (và test `curl` từ ngoài VPS) trước.
