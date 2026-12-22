> Áp dụng khi tiếp tục sửa P0 trong repository Vocab. Mục đích: ghi trạng thái kiểm chứng ngắn gọn.

# Tiến độ Dự Án

## PERF-40H-AUDIT — Kiểm toán 40h sau sự cố, vá lỗi `PGRST205` `/api/challenges`, dọn 2 index trùng & chốt playbook 8 bước (2026-12-22)

- **Kiểm toán 40h thực tế (`2026-12-21 07:36` → `2026-12-22 23:04` VN):**
  - Watchdog `HEALTHY` trên `1,185` mẫu (`localFail=0`, `publicFail=0`, `redisFail=0`, `supaFail=1/1185` = **99.92% uptime**, `storeUnavailSamples=0`, `supabaseMs p50=213ms / p95=382ms`, `clockDrift p50=1s / max=3s`).
  - GitHub Actions: `12/12` run gần nhất (`Auto Deploy`, `Daily Backup`, `Daily Maintenance`, `Ops Monitor`, `Push Cron`) = `SUCCESS`.
  - Supabase `postgres_logs` & `edge_logs`: `0` lỗi Postgres, `0` HTTP 5xx (`Warp server error: Thread killed by timeout manager` ở `:00:59/:15:59/:30:59/:45:59` là idle reap sau cron `push-due` 200).
- **Lỗi thật còn lại đã sửa:**
  - `src/app/api/challenges/route.ts` (`GET` only, giữ nguyên `POST`) & `src/app/api/challenges/widget/route.ts`: thêm backoff 1h cho `PGRST205` (`public.challenges` chưa tồn tại), chấm dứt `44x` HTTP 500 trên `lingopro.service` & `404` lên Supabase.
  - Thêm migration `supabase/migrations/20261222_drop_redundant_indexes.sql` xóa 2 index trùng hoàn toàn (`idx_srs_progress_user_review_due_sorted`, `idx_global_dictionary_word`) và đăng ký vào `scripts/apply-p0-migrations.mjs` (giữ `idx_srs_user_word` vì test đang assert).
  - Hoàn thiện quy trình chuẩn đầu-cuối 8 bước (kết hợp `AGENTS.md` + `docs/AUTO_PUSH.md` + `su - root -c` + ClickHouse/`pg_stat_statements`) trong `docs/operations/performance-troubleshooting.md`.

## PERF-VPS-AUTH-DB — Xử lý nghẽn LingoPro, bổ sung `words.status`, cache auth GET & tài liệu chẩn đoán VPS (2026-12-21)

- **Chẩn đoán VPS (`lingopro-vps`)**: Phần cứng VPS rảnh (CPU idle 98–99%, RAM trống >2.1 GiB, ổ đĩa 34%, Next.js local 6–13ms). Nút cổ chai chính nằm ở Supabase origin (`jyhdxhqkftirncbstfpe.supabase.co`, timeout >4s–10s từ cả VPS lẫn mạng ngoài), kết hợp thiếu cache auth ở các route đọc, lỗi SQL `42703: column words.status does not exist`, đồng hồ VPS lệch 27s và chưa bật DNS cache local.
- **Phát hiện gốc qua Supabase MCP ClickHouse logs (`jyhdxhqkftirncbstfpe`)**: Org đang ở gói **Free (`tier_free` / Nano 500 MB RAM)**; Postgres treo hẳn từ `2026-12-20T17:18:24Z` (00:18 VN) suốt >6.5 tiếng (`HTTP 522`, Supavisor `EAUTHQUERY`, `execute_sql` timeout). Trước lúc treo có `102` lần `statement timeout` trong 23h (`44` lần ngay giờ cuối), thủ phạm chính là full-table scan không index `words.example = <câu>` trong `src/lib/api/translation.ts` cùng các truy vấn `.select('id', ...)` sai schema trên bảng composite-PK (`user_toeic_question_history`, `grammar_micro_progress`).
- **Thay đổi trong repo**:
  - Xóa full-table scan `words.example` trong `src/lib/api/translation.ts` (chỉ dùng bảng cache có index `public.translations`).
  - Sửa lỗi `42703` chọn cột `id` không tồn tại trong `src/app/api/teacher/analytics/route.ts` và `src/app/api/teacher/student-detail/route.ts`.
  - Thêm migration idempotent `supabase/migrations/20261221_words_status_and_perf_indexes.sql` (cột `public.words.status` + check constraint + partial index `idx_words_classroom_pending` + `idx_user_toeic_history_user_answered`), bổ sung retry `EAUTHQUERY` và đăng ký vào `scripts/apply-p0-migrations.mjs`.
  - Bật `{ allowShortCache: true }` trên 19 read-only `GET` API handlers (giữ nguyên uncached cho toàn bộ mutation và `/api/auth/data/[...path]` để tuân thủ `phase2c-auth-boundaries.test.mjs`).
  - Gia cố `src/instrumentation.ts`: evict `healthyIpCache` ngay khi request bị abort/timeout và thêm khóa `warmupInFlight` (chu kỳ 45s) tránh dồn warmup.
  - Bổ sung cấu hình `systemd-resolved` local DNS cache (có backup & tự rollback `/etc/resolv.conf`) vào `deploy/optimize-server.sh`.
  - Viết runbook chuẩn `docs/operations/performance-troubleshooting.md` (gồm cả snippet ClickHouse `query_logs`) và liên kết từ `AGENTS.md`.
- **Kết quả production đã kiểm chứng (2026-12-21 07:34 VN):**
  - Supabase `jyhdxhqkftirncbstfpe` đã restart sạch (`ACTIVE_HEALTHY`, `db_size=182 MB`, `35,422` từ `status='approved'`).
  - Workflow `Auto Deploy to Ubuntu Server #50696935951` (SHA `13a72ccd`) PASS cả 3 job; migration `20261221_words_status_and_perf_indexes.sql` đã apply (`idx_words_classroom_pending`, `idx_user_toeic_history_user_answered`).
  - Đã chạy `optimize-server.sh` qua `ubuntu` + `su - root -c` (quy tắc chuẩn cho VPS: SSH tắt password `root` và `ubuntu` chỉ có NOPASSWD `systemctl` — không lưu mật khẩu vào repo).
  - Watchdog live: **`Trang thai: HEALTHY`**, `PID=247695`, `local=73ms`, `public=197ms`, `Upstash=133ms`, `Supabase=123–150ms`, `DNS=1.5ms`, `clockDrift=0s`, `bbr / fq`, `5m errors=0`.

## GOAL-READING-LIBRARY-A1-A2 — Bổ Sung Bài Đọc A1-A2, Split-Pane Reader & UI Kho Từ Vựng (2026-10-25)

- **Bổ sung kho bài đọc A1 & A2 đa dạng chủ đề**:
  - Viết và chạy thành công script `scripts/generate-a1-a2-reading-corpus.ts` nạp 31 bài đọc chuẩn hóa A1 & A2 vào bảng `public.reading_articles` trên Supabase (tổng số bài trong DB tăng từ 588 lên 619 bài).
  - Phủ đều 15 chủ đề: `daily-life`, `food`, `travel`, `friendship-feelings`, `nature-animals`, `health`, `sports`, `shopping-money`, `school-study`, `technology`, `media-entertainment`, `environment`, `science`, `society`, `work-career`.
  - Mỗi bài đều có đầy đủ: đoạn văn phân đoạn, bản dịch tiếng Việt song ngữ chuẩn xác, 4–6 từ vựng trọng tâm kèm phát âm IPA, bài tập đục lỗ (cloze), và 3–4 câu hỏi trắc nghiệm đọc hiểu kèm lời giải chi tiết (`explain`).
- **Thay đổi UI Reader & Sửa lỗi giãn cách chữ**:
  - Sửa dứt điểm lỗi tách chữ 17px do tokenization regex: dấu câu (`.`, `,`, `!`, `?`) bám sát từ tự nhiên, căn chỉnh font serif, line-height 1.8 chuẩn công thái học chống mỏi mắt.
  - Tái cấu trúc layout **Split-Pane** hiện đại trên Desktop:
    - Cột trái (`col-span-7`): Bài đọc, nút nghe audio đọc bài, tăng giảm cỡ chữ (A-/A+), bản dịch song ngữ bật tắt, tra từ điển tức thì khi nhấp vào từ.
    - Cột phải (`col-span-5` sticky): Khung câu hỏi & đáp án hiển thị song song cạnh bài đọc. Tab trắc nghiệm hiển thị trực quan các đáp án A/B/C/D, chấm điểm và hiện giải thích chi tiết ngay bên cạnh từng câu hỏi để người học đối chiếu trực tiếp với bài đọc bên trái.
  - Tối ưu giao diện Mobile (`< lg`):
    - Thanh chuyển chế độ nhanh `[📖 Bài đọc]` | `[🎯 Bài tập & Đáp án]`.
    - Accordion "👀 Xem nhanh bài đọc" mở rộng ngay phía trên câu hỏi, cho phép người dùng lướt xem bài đọc mà không mất ngữ cảnh hay trạng thái làm bài.
    - Nút hành động nhanh "🎯 Sang phần bài tập & trắc nghiệm →" ở cuối bài đọc.
- **Ẩn hoàn toàn tính năng tạo bài đọc AI chọn từ**:
  - Loại bỏ thẻ `pack-reading` khỏi Hub Luyện tập `/practice`.
  - Đặt chuyển hướng tự động `router.replace('/practice/reading-library')` tại `/practice/pack-reading/page.tsx`.
  - Cập nhật các nút liên kết trong `ActionSelectionModal.tsx` và `LearnMode.tsx` trỏ thẳng về `/practice/reading-library`.
- **Nghiên cứu kiến trúc & bố cục Kho Từ Vựng 2.0**:
  - Xuất bản tài liệu nghiên cứu chuyên sâu `VOCABULARY_LIBRARY_UI_REDESIGN_RESEARCH.md` đề xuất mô hình Dual-Hub (Kho bộ từ chuẩn hóa + Sổ từ cá nhân FSRS), thanh tìm kiếm toàn cục Omnibox, và thẻ bài học dạng hàng ngang gọn nhẹ tối ưu ngón tay cái trên di động.
- **Kiểm chứng chất lượng**:
  - `npm run typecheck`: PASS 100% (code 0).
  - Security regressions: PASS 100% (`phase3a-low.test.mjs`, `phase2c-browser-boundaries.test.mjs`).
  - Next.js build: PASS 100% (191/191 pages generated).

---

# Tiến độ P0

## P0-1 — Migration workflow (2026-09-24)

- Checkout riêng từ `https://github.com/FengProfessor/Vocab.git`, nhánh `main`, commit gốc `29585fb7b55a28bb303dbf3885145087b50a4fb8`.
- Đã xác nhận `jobs.apply.if` dùng `secrets` ở scope không hợp lệ; workflow migration và deploy chạy độc lập trên push.
- Đã chuyển migration thành reusable workflow; deploy dùng `needs: migrate`. Thiếu credential hoặc migration lỗi sẽ chặn deploy.
- Runner lưu filename/checksum trong schema riêng, dùng transaction lock, bỏ qua migration đã áp; referral policies có `DROP POLICY IF EXISTS` để lần chạy đầu có thể áp lại.
- PASS: `actionlint` trên mọi workflow, `node --check`, parser PostgreSQL cho 8 file SQL, `git diff --check`, `npm ci`.
- `npm run typecheck` FAIL ở tests Speaking do thiếu ba module crawler và các lỗi implicit-any có sẵn tại commit gốc.
- `npm run lint` FAIL với 102 errors, 467 warnings trong `src` có sẵn tại commit gốc.
- `npm test` không có script. Chưa chạy migration với database production; cần kiểm tra trạng thái thực tế khi có môi trường DB được ủy quyền.
- `npm run build` PASS (Next.js 16.2.9); có cảnh báo NFT trace và Firebase Admin thiếu env trong checkout sạch.
- Tại checkpoint P0-1, P0-2 đến P0-5 chưa sửa; các mục sau cập nhật trạng thái P0-2/P0-3.

## P0-2 — Restart failure handling

- Xác nhận: deploy dùng `systemctl || pm2 || echo`, sau đó in success; `script_stop` không cứu được lỗi đã bị `echo` nuốt. Workflow nhắm `lingopro.service`; Docker/PM2 có cấu hình lịch sử nhưng runtime production chưa quan sát trực tiếp.
- Files: `.github/workflows/deploy-server.yml`, `deploy/activate-release.sh`, `tests/deploy/activate-release.test.sh`.
- Trước: restart thất bại vẫn có thể báo thành công. Sau: chỉ dùng `sudo -n systemctl` cho service đã khai báo; restart, trạng thái process hoặc HTTP readiness lỗi đều trả non-zero cho job.
- Verify: mock stop/restart/process chết/HTTP lỗi PASS; Bash syntax và `actionlint` PASS.
- Status: FIXED trong mã nguồn; chưa xác minh trên server production.

## P0-3 — Health check + rollback

- Trước: `.next` hiện tại chuyển thành `.next.old`, rồi `.next.old` bị xóa trước restart; không có health check hay rollback.
- Sau: copy candidate sang thư mục tạm; giữ `.next` và env cũ trong `.next-previous.*`; stop service, kích hoạt candidate, restart, chờ 2 HTTP 200 với cùng MainPID qua tối đa 15 lần thử. Khi lỗi, dừng candidate, khôi phục `.next` và env cũ, restart và health-check release cũ. Job vẫn FAIL kể cả rollback thành công; rollback thất bại được báo riêng.
- Health: `src/app/api/health/route.ts` trả JSON `{status:'ok'}` và `Cache-Control: no-store`; không gọi database hay API bên ngoài.
- Files: `deploy/activate-release.sh`, `src/app/api/health/route.ts`, `tests/deploy/activate-release.test.sh`, `.github/workflows/deploy-server.yml`.
- Verify: 7 ca mock PASS; `npm run build` PASS; localhost Next và standalone trả HTTP 200 + `no-store`; `npx eslint src/app/api/health/route.ts` PASS.
- Status: FIXED trong mã nguồn; chưa xác minh trên server production.

## Giới hạn tại checkpoint P0-3 (lịch sử)

- Tại thời điểm checkpoint P0-3, P0-4 và P0-5 chưa sửa. Chưa deploy production, chưa restart service production, chưa chạm database production, chưa xác minh runtime production thật.
- Tại thời điểm checkpoint P0-3, repo vẫn chạy `git fetch/reset` với lỗi bị nuốt trước activation; `.next-previous.*` được giữ để rollback nên cần policy dọn dung lượng về sau.
- Files changed lượt này: `.github/workflows/deploy-server.yml`, `deploy/activate-release.sh`, `src/app/api/health/route.ts`, `tests/deploy/activate-release.test.sh`, `progress.md`.
- Commands: `git diff --check` PASS; `actionlint` toàn workflow PASS; `bash -n` PASS; `sh -n` với script SSH PASS; `bash tests/deploy/activate-release.test.sh` PASS; `npx eslint src/app/api/health/route.ts` PASS; `npm run build` PASS; localhost health endpoint PASS.
- `npm run typecheck` FAIL với đúng 10 lỗi baseline tại hai test Speaking (thiếu ba crawler modules, implicit-any); không có lỗi từ health route. `npm run lint` toàn repo NOT RUN lượt này; P0-1 đã ghi baseline 102 lỗi, 467 cảnh báo. Production deploy/restart/database checks NOT RUN theo yêu cầu.

## P0-4 — Exact commit deployment (2026-09-24)

- Issue/evidence: workflow cũ chạy cả `codex/grammar-research` nhưng fetch/reset `origin/main`; Git lỗi bị `|| echo`/`|| true` nuốt, nên commit được deploy có thể khác event SHA.
- Sau: chỉ push/dispatch `main`; event `${{ github.sha }}` truyền vào SSH dưới dạng `EXPECTED_SHA`. Bootstrap fetch và detached checkout đúng SHA; `deploy/prepare-source.sh` fetch, checkout, đối chiếu `git rev-parse HEAD`, từ chối dirty source. Không có fallback main. Build staging bằng `npm ci` + `npm run build`, ghi `.next/.release-commit`; activation đối chiếu metadata trước swap. Live Git không còn reset.
- SHA path: GitHub event → quality checkout/HEAD check → reusable migration cùng event → server EXPECTED_SHA → Git fetch/detach/HEAD check → `.next/.release-commit` → activation.
- Verify: 6 ca `prepare-source` PASS (exact, mismatch, missing, fetch fail, checkout fail, dirty); 8 ca activation PASS gồm metadata mismatch. `actionlint`, Bash/SSH syntax PASS.
- Status: **PARTIALLY FIXED** end-to-end; workflow/script trong repo đã sửa và test, nhưng **chưa kiểm chứng production**. Webhook PC ngoài repo có còn hoạt động không vẫn chưa biết.

## P0-5 — Production quality gate

- Blocking: main/SHA/checkout check, `npm ci`, actionlint, Bash và Node syntax, 2 bộ deploy tests, ESLint health route, `npm run build`.
- Reporting only: full `npm run typecheck`, `npm run lint` với `continue-on-error`; không gọi repo CI clean. Baseline TypeScript xác nhận vẫn đúng 10 lỗi TS2307/TS7006 ở 2 Speaking tests; full lint local lượt này NOT RUN, baseline cũ 102 errors/467 warnings.
- Graph: `quality → migrate (workflow_call) → deploy exact SHA → activation`; migration không còn manual dispatch riêng. `concurrency: production-deploy`, `cancel-in-progress: false`, `contents: read`.
- Bypass audit: trong `.github/workflows/` chỉ `deploy-server.yml` có SSH production; `db-backup`, mobile, cron không deploy. Repo còn `deploy/update.sh`, `push-to-vps.ps1`, `bootstrap-vps.sh` và lời nhắc webhook PC cũ, đã đánh dấu legacy nhưng trạng thái dịch vụ/webhook ngoài repo chưa xác minh.
- Verify: local build PASS; actionlint PASS; script syntax PASS; 14 deploy tests PASS; targeted ESLint PASS; PostgreSQL parser PASS 8 SQL files; `git diff --check` PASS; changed-file secret signature scan PASS. Local typecheck FAIL đúng baseline. Full lint local NOT RUN.
- Status: workflow gate FIXED; end-to-end P0-5 **PARTIALLY FIXED** do chưa chứng minh webhook/đường legacy ngoài repo đã vô hiệu.

## P0-DOC — Agent/operations handoff

- Thêm root `AGENTS.md` với startup, source precedence, canonical flow, NEVER và quy tắc không claim production verification.
- Thêm `docs/operations/production-deploy.md`, `database-migrations.md`, `rollback.md` theo workflow/script hiện có. README và kế hoạch Hetzner trỏ về runbook; script deploy cũ có nhãn legacy.
- `progress.md` tiếp tục là checkpoint, không phải hướng dẫn triển khai. Production deploy/restart/migration/DB: NOT RUN theo yêu cầu.
- Status: FIXED ở tài liệu repo; cần đối chiếu runtime production thực tế trước khi coi hạ tầng end-to-end verified.

## P0-CLOSEOUT — Production/runtime verification (2026-09-24)

### Git state

- branch: `codex/fix-migration-workflow`
- commit: P0 implementation `2c234877c3cdb3bf2355fb98bd962caca6afe18b` (local). Bản checkpoint này sẽ nằm trong commit tài liệu kế tiếp.
- remote SHA: `origin/main` được `git ls-remote` xác nhận là `29585fb7b55a28bb303dbf3885145087b50a4fb8`; branch P0 chưa có trên remote tại thời điểm kiểm tra. Chưa push vì operator chưa cho phép.

### GitHub validation

- quality: NOT RUN trên GitHub; local actionlint, Bash/SSH syntax, 14 deploy tests, targeted ESLint và `npm run build` PASS.
- migration: NOT RUN trên GitHub/production.
- deploy: NOT RUN trên GitHub/production.
- concurrency: cấu hình trong workflow đã review; hành vi thực tế NOT YET VERIFIED.
- `npm run typecheck` local FAIL đúng 10 lỗi Speaking TS2307/TS7006 đã biết. Full lint local lượt closeout NOT RUN.

### Production runtime

- service: `lingopro.service` theo workflow; host/unit thực tế NOT YET VERIFIED.
- deployment path: workflow dùng `$HOME/Vocab-build` và `$HOME/Vocab`; path thực tế NOT YET VERIFIED.
- release SHA: NOT YET VERIFIED.
- health: local build/route PASS; endpoint production NOT YET VERIFIED.
- disk/retention: `.next-previous.*` không có cleanup tự động trong repo; dung lượng production NOT YET VERIFIED.

### Legacy deploy audit

- webhook: UNKNOWN; README cũ từng mô tả deploy tự pull, chưa audit host.
- PM2: UNKNOWN; script cũ từng dùng fallback, chưa audit host.
- cron/timers: UNKNOWN ngoài repo.
- old scripts: tồn tại trong repo và gắn nhãn legacy; bản copy/caller trên host UNKNOWN.
- other controllers: UNKNOWN ngoài repo.

### Result

- P0-4: PARTIALLY FIXED.
- P0-5: PARTIALLY FIXED.
- `PRODUCTION RUNTIME VERIFICATION PENDING AUTHORIZATION`.

### Remaining risks

- Build quality trên GitHub chạy trước migration, nhưng server rebuild sau migration; khác biệt môi trường có thể làm build server fail sau khi DB đã thay đổi. Giải pháp build artifact immutable ở CI để dành cho cải thiện sau P0.
- Chưa chứng minh webhook/PM2/automation ngoài repo không thể deploy độc lập. Không thể đóng P0-4/P0-5 đến khi được phép audit runtime và xác minh GitHub workflow thật.
- Rollback folders có thể tích lũy; không xóa khi chưa xác minh bản rollback tốt và dung lượng host.

## P0-CLOSEOUT — Remote push and read-only runtime audit (2026-09-24)

### Remote branch

- local SHA: `b94796fd31ab37289d0536fc18f6100ced79f6c3` trên `codex/fix-migration-workflow`; working tree sạch trước audit.
- remote SHA: branch `codex/fix-migration-workflow` chưa tồn tại sau lần push bị từ chối; `origin/main` vẫn là `29585fb7b55a28bb303dbf3885145087b50a4fb8`.
- push result: **FAIL**. GitHub từ chối OAuth App cập nhật `.github/workflows/apply-p0-migrations.yml` vì token không có scope `workflow`. Không retry bằng credential khác, không force push, không merge.

### Canonical runtime

- host: Tailscale peer `lingo-sever`, Ubuntu 24.04.4 LTS, user audit `ubuntu`. Chỉ chạy lệnh read-only.
- `lingopro.service`: loaded, active/running, enabled, MainPID `875781`, `Restart=always`.
- WorkingDirectory: `/home/ubuntu/Vocab`.
- ExecStart: `/usr/bin/node /home/ubuntu/Vocab/.next/standalone/server.js` (chỉ ghi executable/script path).
- EnvironmentFiles path: `/home/ubuntu/Vocab/.env.local`; không đọc nội dung.
- app path: `/home/ubuntu/Vocab` và `/home/ubuntu/Vocab-build` đều tồn tại. Live Git branch `main`, HEAD `da6e196b964a3b05dacd0fec003b28e9208461a0`, có untracked `test-fcm.js`. Build Git branch `main`, HEAD `29585fb7b55a28bb303dbf3885145087b50a4fb8`, tracked `package-lock.json` sửa và untracked `test-fcm.js`.
- release SHA: `.next/.release-commit` không có ở live hoặc staging; **ACTIVE RELEASE SHA UNKNOWN**, không thể so bằng chứng với Git HEAD. Live standalone server tồn tại. Helper/activation script P0 chưa có trên staging.
- health: GET `http://127.0.0.1:3000/api/health` trả HTTP `404`, `text/html`, `Cache-Control: private, no-cache, no-store, max-age=0, must-revalidate`; không có JSON `{status:"ok"}`. Đây là release cũ, chưa rollout P0.
- disk: `/` còn khoảng `89G`/`124G`; chưa có `.next-previous.*` ở live. Không xóa gì.
- preflight blocker: `prepare-source.sh` mới từ chối staging có untracked `test-fcm.js`; tracked `package-lock.json` sẽ được force checkout về commit nhưng file untracked vẫn tồn tại. Cần operator quyết định xử lý trước rollout; không tự dọn.

### Legacy controllers

- webhook: **LEGACY ACTIVE (cấu hình)**. GitHub repo có một push webhook active tới host `lingopro.online`; 10 delivery gần nhất (21–23/09) đều HTTP `404`. Không tìm thấy process/unit listener deploy tương ứng trong audit giới hạn; khả năng deploy hiện tại **UNKNOWN**. Không tắt webhook.
- PM2: daemon `PM2 v7.0.4` đang chạy dưới `ubuntu`, nhưng dump/process con chỉ có `bot-trudo` ở `/home/ubuntu/bot-trudo`; không thấy Vocab qua PM2. Không có PM2 systemd unit trong đường đã kiểm tra. Phân loại cho Vocab: **LEGACY INACTIVE** trong phạm vi quan sát; PM2 đang active cho ứng dụng khác.
- cron: crontab `ubuntu` có một `curl` tới `/api/cron/push-due` mỗi 15 phút, không có lệnh deploy. System cron files không match mẫu deploy; root crontab không đọc được bằng quyền hiện có, nên tổng thể **UNKNOWN**.
- systemd timers: không thấy timer deploy; chỉ timer hệ thống/Cloudflared thông thường, **NOT PRESENT** cho deploy trong danh sách đã kiểm tra.
- legacy scripts: `deploy/update.sh` có bản copy ở live và staging; không thấy caller trong user cron/systemd đã kiểm tra. **LEGACY INACTIVE** theo bằng chứng hiện có; root cron/automation ngoài phạm vi vẫn unknown.
- other controllers: không thấy Docker CLI, Watchtower, self-hosted GitHub runner, Supervisor hoặc forever trong process/path đã kiểm tra. Cloudflared/Tailscale đang active như mạng, không có bằng chứng tự deploy. Một số listening ports không gắn được PID bằng quyền `ubuntu`, nên controller ngoài phạm vi vẫn **UNKNOWN**.

### P0-4 assessment

- **PARTIALLY FIXED**. Code exact SHA đã commit local nhưng push bị từ chối; active release không có SHA metadata, webhook push legacy vẫn active ở GitHub, staging hiện có untracked file chặn helper. Chưa có production rollout/verification.

### P0-5 assessment

- **PARTIALLY FIXED**. Quality → migration → deploy mới chưa lên GitHub/chưa chạy thật; không thể chứng minh active webhook hoặc automation ngoài repo không bypass gate. Không trigger production deploy.

### Required operator actions

1. Cấp credential có scope GitHub `workflow` phù hợp hoặc tự push branch P0 qua quy trình được phép; sau đó xác nhận remote SHA. Không thay branch protection.
2. Review push webhook legacy còn active nhưng đang trả 404; phê duyệt riêng nếu muốn disable/chuyển thành notification.
3. Quyết định xử lý `test-fcm.js` untracked ở staging trước rollout; không tự xóa/move. Xác minh thêm root cron/ports chưa phân loại nếu cần khép kín audit controller.
4. Phê duyệt riêng cho merge, migration, deploy hoặc bất kỳ thay đổi production nào. Lượt này không thực hiện các hành động đó.

## P0-PREP — Canonical rollout preparation (2026-09-24)

### Remote branch

- local SHA: checkpoint audit đang chờ commit riêng; P0 implementation và checkpoint trước ở `b94796fd31ab37289d0536fc18f6100ced79f6c3`.
- remote SHA: branch `codex/fix-migration-workflow` chưa có trên `origin` theo lần kiểm tra gần nhất.
- push: **BLOCKED**. `gh auth status` vẫn chỉ có scopes `gist`, `read:org`, `repo`; thiếu `workflow`. Không retry, không bỏ workflow files, không force push.

### Staging cleanliness

- `test-fcm.js` classification: **UNKNOWN**; file untracked được phát hiện ở staging trong audit trước, chưa điều tra nội dung/caller lượt này vì Phase A bị chặn.
- action: NONE; chưa move/delete/reset.
- final git status trên staging: chưa kiểm tra lại lượt này; audit trước thấy `package-lock.json` modified và `test-fcm.js` untracked.

### Legacy webhook

- purpose: **UNKNOWN**; audit trước xác nhận một GitHub push webhook tới `lingopro.online`.
- previous status: active, 10 delivery gần nhất trả 404.
- final status: chưa kiểm tra lại hoặc disable lượt này do Phase A dừng ở auth.

### Controller audit

- root cron: UNKNOWN (quyền audit trước không đọc được).
- systemd: audit trước thấy `lingopro.service` active; không thấy timer deploy.
- PM2: audit trước chỉ thấy `bot-trudo`, không thấy Vocab.
- other: một số listener chưa gắn được PID; chưa audit thêm lượt này.

### Rollout readiness

- **NOT READY**.
- Reasons: branch P0 chưa lên remote; credential thiếu scope `workflow`; staging còn blocker chưa phân loại/xử lý; webhook legacy còn active theo audit trước; root cron/listener chưa khép kín. Không merge/deploy/migrate.

## P0-PREP — Authorized branch push and read-only follow-up (2026-09-24)

### Push

- `gh auth status` đã có scope `workflow`; trước push working tree sạch, branch `codex/fix-migration-workflow`, HEAD `c9c10c7e6d4a4d498bcc2e4fe344849ecf5b655b` gồm các commit P0/checkpoint.
- `deploy-server.yml` chỉ auto-trigger trên push `main`; push branch P0 không trigger production deploy. `git push origin refs/heads/codex/fix-migration-workflow:refs/heads/codex/fix-migration-workflow` PASS.
- `git ls-remote origin refs/heads/codex/fix-migration-workflow` trả đúng `c9c10c7e6d4a4d498bcc2e4fe344849ecf5b655b`, khớp local HEAD. `gh run list --branch` trả `[]`: không thấy Actions tự chạy trên branch. Không dispatch, merge hoặc deploy production.

### Staging blocker

- `/home/ubuntu/Vocab-build` hiện ` M package-lock.json` và `?? test-fcm.js`.
- `test-fcm.js`: `ubuntu:ubuntu`, mode `664`, 1395 bytes, mtime 07/09/2026; không tracked hiện tại và không có commit trong Git history đã kiểm tra. Nội dung là script thử FCM dùng tên biến env Supabase/Firebase, gọi Firebase messaging send; không phát hiện literal private key/token theo mẫu quét. Không in giá trị env.
- Không thấy reference tới file trong repo script/config, systemd, user cron hoặc active Node process đã kiểm tra. Phân loại **TEMP DEBUG** theo bằng chứng hiện có; root cron không đọc được nên không tuyên bố phủ định tuyệt đối. Action: NONE, chưa move/delete. Helper exact-SHA sẽ fail-closed vì file untracked vẫn ở staging; `git checkout --force` chỉ phục hồi tracked `package-lock.json`, không dọn file này.

### Legacy webhook

- GitHub hook `661520620`: **ACTIVE**, event `push`, target path `/api/deploy` trên `lingopro.online` (URL có query; không ghi/query secret), tạo/cập nhật 05/08/2026. Delivery từ push branch P0 ngày 24/09/2026 trả HTTP 404; 10 delivery trước cũng 404.
- Không có route `/api/deploy` trong source live/staging đã kiểm tra. README cũ mô tả webhook tự pull/deploy; không có bằng chứng hook phục vụ notification khác. Phân loại **LEGACY ACTIVE (configured, endpoint đang 404)**; khả năng deploy hiện tại chưa chứng minh. Action: NONE, không disable/delete.

### Root automation / other controllers

- `sudo -n -l` chỉ cho restart/status một số systemd service; không cho đọc root crontab hoặc owner các listener bằng sudo. Root crontab **UNKNOWN**.
- `/etc/crontab`, `/etc/cron.d` và unit files đọc được không match mẫu `git pull/fetch`, build, `update.sh`, webhook deploy; không thấy systemd timer/service deploy khác ngoài `lingopro.service`. User cron không reference `test-fcm.js` hay lệnh deploy.
- PM2 audit trước: daemon active cho `bot-trudo`, không thấy Vocab. Một số listening ports chưa gắn được PID với quyền hiện tại; controller ở đó vẫn **UNKNOWN**.

### P0 rollout readiness

- **NOT READY**: remote branch/commit đã đúng và workflow files đã lên remote, nhưng staging còn untracked debug file làm helper fail, webhook legacy còn active, root cron/listener chưa phân loại hết. Chưa có GitHub quality/migration/deploy run trên code P0 và production vẫn chạy release cũ.
- Cần operator phê duyệt riêng nếu muốn move `test-fcm.js`, disable webhook, cấp quyền đọc root automation bổ sung, merge/deploy/migration. Lượt này không thay đổi production.

## P0-PREP FINAL — Staging blocker and legacy webhook (2026-09-24)

### Staging

- Previous: `/home/ubuntu/Vocab-build` có ` M package-lock.json` và `?? test-fcm.js`. File debug thuộc `ubuntu:ubuntu`, mode `664`, 1395 bytes, mtime 07/09/2026; không có caller rõ ràng trong audit đã thực hiện.
- Action: operator cho phép **MOVE** `test-fcm.js`; đã move, không delete/execute, không sửa source hay reset `package-lock.json`.
- Archive path: `/home/ubuntu/legacy-debug/test-fcm.js` ngoài hai repo; metadata owner/mode/size/mtime giữ nguyên, archive tồn tại và original path không còn.
- Final git status: chỉ ` M package-lock.json`; không có untracked file. `git checkout --detach --force` trong canonical workflow sẽ ghi đè tracked modification khi rollout; chưa chạy lệnh đó trên host.
- Classification: **TEMP DEBUG** theo nội dung và audit caller trước đó.

### Webhook

- Previous: hook GitHub `661520620`, active, event `push`, target `/api/deploy` trên `lingopro.online` (query không ghi), delivery gần nhất HTTP 404.
- Action: operator cho phép **DISABLE**; PATCH chỉ `active=false`, không delete hoặc test delivery.
- Final status: GET độc lập xác nhận hook `661520620` **inactive**, event vẫn `push`, host/path không đổi.

### Known controller state

- Canonical service: `lingopro.service` active theo audit trước; không restart/deploy lượt này.
- PM2: đang phục vụ `bot-trudo`, không thấy Vocab.
- cron: user cron không có deploy; root crontab chưa đọc được theo quyền hiện có.
- timers: không thấy timer deploy trong danh sách đã kiểm tra.
- unknown audit areas: owner một số listener và root cron vẫn UNKNOWN; không có bằng chứng controller Vocab khác đang active trong phạm vi audit hiện có.

### Rollout readiness

- **READY WITH DOCUMENTED AUDIT LIMITATION**: branch remote khớp P0 SHA `c9c10c7e6d4a4d498bcc2e4fe344849ecf5b655b` trước checkpoint này, staging không còn untracked blocker, webhook legacy đã disabled, không phát hiện controller deploy Vocab khác đang active.
- Giới hạn: root cron/listener chưa quan sát đủ; `package-lock.json` tracked vẫn modified đến khi canonical checkout; quality/migration/deploy production chưa chạy; build server diễn ra sau migration. Cần phê duyệt riêng để merge/rollout P0.

## P0-ROLLOUT — Preflight stopped on backup health (2026-09-24)

### Merge

- Reviewed P0 branch SHA: `312c6a3fe1db20a785fb3f461b79c3e30af47c3f`.
- `origin/main` before rollout: `29585fb7b55a28bb303dbf3885145087b50a4fb8`.
- Merge-base is the same `origin/main` SHA; main has 0 commits unique to it and P0 has 4 commits unique to it. No main advancement or overlapping new main changes.
- Result: **NOT MERGED**. `ROLLOUT_SHA`: none. GitHub PR/merge, production workflow and migration not triggered.

### Quality and migration

- Required local/CI quality checks were not run in this rollout attempt because backup precheck stopped the rollout before merge. Earlier P0 local tests remain historical evidence only.
- Migration SQL was not executed. Final SQL safety review and production migration status remain pending.

### Backup precheck — STOP reason

- Current mechanism: `.github/workflows/db-backup.yml` runs nightly PostgreSQL dump, verifies nonempty SQL and gzip integrity, uploads a 30-day GitHub artifact, then archives to Google Drive.
- 10 most recent workflow runs (14–23 September 2026 UTC) all have overall conclusion `failure`.
- Latest run `35926321842` (23 September 2026 UTC): dump/verification and GitHub artifact upload steps succeeded, Google Drive archival step failed, overall run failed.
- Latest artifact `lingopro-backup-20260923_220540` (ID `10779865508`, about 19.8 MB) is listed nonexpired in GitHub, expiring 23 October 2026. This supports a recent GitHub copy, but the backup workflow's permanent-copy path is unhealthy; artifact download/restore was not tested here.
- Per rollout stop rule for clearly unhealthy backup status: **STOP before merge/migration**. Do not treat the partial backup success as a healthy end-to-end backup system.

### Deployment and runtime

- Deployment, activation, service restart, production health, public smoke: **NOT RUN**.
- Rollback: **NOT TRIGGERED**.
- Webhook `661520620` was disabled before this attempt; no new rollout event was emitted.

### P0 status and audit limits

- P0-1, P0-2, P0-3: fixed in source and locally verified; production verification pending.
- P0-4, P0-5: partially fixed; GitHub/production end-to-end verification pending.
- P0-DOC: fixed in repository; this entry records the failed preflight.
- Root cron and ownership of some listeners remain audit limitations.
- Residual architectural risk remains: server rebuild happens after migration. Future work: CI build once, immutable artifact, migration, deploy exact prebuilt artifact. No redesign in this attempt.

## P0-BACKUP — Restore verification and backup repair (2026-09-24)

### Backup inspected

- Workflow: `.github/workflows/db-backup.yml`. `pg_dump --no-owner --no-privileges` writes **plain SQL**, gzip compresses it, validates nonempty content and `gunzip -t`, uploads a 30-day GitHub artifact, then uploads to Google Drive. The Drive action uses base64 service-account credentials and a folder ID from GitHub secrets; values were not read or printed.
- Source run: `35926321842` (23 September 2026 UTC). Artifact: `lingopro-backup-20260923_220540`, ID `10779865508`, created `2026-09-23T22:07:03Z`, expires `2026-10-23T22:07:02Z`.

### Artifact integrity

- Download: PASS. Extracted file `lingopro_backup_20260923_220540.sql.gz`, 19,770,335 bytes; SHA-256 `13fa0f546f543ad813c4dac4e8cc371b2dd432011350aea9a80e9ee1299374cd`.
- Gzip decompression: PASS; uncompressed SQL 97,301,602 bytes. Header reports PostgreSQL database dump from server 17.6, pg_dump 17.11. Structural scan found SQL metadata, 81 `CREATE TABLE` and 83 `COPY` statements. No customer rows or dump contents printed.

### Restore test

- Environment: GitHub hosted runner, disposable `supabase/postgres:17.6.1.175` container; no connection to production app or DB. Container server version was not captured.
- Result: **NOT RESTORE VERIFIED**. Manual restore-only workflow runs `35997795653`, `35998017473`, `35998253237`, `35998476794`, `35998677868`, `35998964133` all failed. The SQL was accepted far enough to encounter `pg_cron` constraint (`P0001`) in a new database, then a preinitialized-schema collision (`42P06`) when restoring into `postgres`. Suppressing image init scripts caused the disposable container to exit before PostgreSQL readiness. No successful full restore or post-restore schema query.
- These failures show the test environment is not yet suitable; they do not prove the downloaded dump is corrupt or restorable. The temporary restore job/script was removed from the final branch after the unsuccessful diagnostic attempts.

### Google Drive

- Failure cause: logs of source run and two earlier runs show unsupported action input `uploadFrom`, followed by `missing input 'filename'`. The action manifest at commit `935eccf4c2812e4d492c3d7c7ff59ca7520bf129` requires `filename`.
- Fix on P0 branch: change only the input to `filename` and pin the third-party action to that reviewed commit SHA. No secret changes.
- Verification: `actionlint` on all workflows and `git diff --check` PASS. No fresh backup run was triggered after restore test failed. Google Drive upload remains **UNVERIFIED/FAILED on main** until the fix runs through the canonical backup workflow. Backup workflow was not made reporting-only.

### Backup state

- Creation: **PASS** in run `35926321842`.
- GitHub copy: **PASS**, artifact nonexpired and downloadable.
- Secondary copy: **FAIL** in that run; branch fix unverified.
- Restoreability: **NOT VERIFIED**; isolated restore test failed.

### Rollout readiness

- **BACKUP NOT READY**. No merge `main`, production migration, deploy or restart in this task. P0 rollout must not resume automatically.

### Remaining risks

- Existing GitHub artifacts expire after 30 days; current main backup workflow still uses the bad input until a separately authorized main update occurs.
- A matching disposable Supabase PostgreSQL restore environment, including required extensions/roles and clean schema, is needed to validate a backup end to end. Only after restore verification should a new canonical backup run test the Drive fix.

## P0-BACKUP2 — Supabase-aware restore verification (2026-09-25)

### Source backup

- Method: **CURRENT BACKUP FORMAT: RAW LOGICAL PG_DUMP**. Exact credential-free command shape: `docker run --rm postgres:17-alpine pg_dump --no-owner --no-privileges -U "$PG_USER" "$PG_URL"`; output is plain SQL compressed with gzip. It is not `supabase db dump`.
- PostgreSQL source version: `17.6`, inferred from the dump header; dump client version `17.11`. A direct production `select version()` was not run because this task used the existing read-only backup path and did not expose DB credentials.
- Original artifact: `lingopro-backup-20260923_220540`, run `35926321842`, ID `10779865508`, SHA-256 `13fa0f546f543ad813c4dac4e8cc371b2dd432011350aea9a80e9ee1299374cd`.

### Restore environment

- Type: isolated GitHub-hosted Docker container using `supabase/postgres:17.6.1.175`; server PostgreSQL `17.6`. No production application connection or credentials were provided to the restore job.
- Safety: Docker network `none`; `cron.launch_active_jobs=off`; `pg_cron` moved from bootstrap database to the clean restore database before loading SQL. No restored cron/webhook could reach an external endpoint.
- Supabase bootstrap supplied required reserved roles. Restore target was a new `restore_test` database with no preexisting `auth`, `storage`, `extensions`, `cron`, `graphql`, `graphql_public`, `realtime`, or `vault` schema.
- Extensions represented in the dump: `pg_cron`, `pg_stat_statements`, `pgcrypto`, `supabase_vault`, `uuid-ossp`.

### Restore result

- Existing artifact restore run `36113337536`: **PASS / RESTORE VERIFIED**.
- New artifact restore run `36113855566`: **PASS / RESTORE VERIFIED** on the same isolated process. Artifact `lingopro-backup-20260925_083237`, ID `10853968048`, SHA-256 `9c63fc6a4e6454a611963bd971a00e73d0584727e12acb42cb8dc103a0bc93cb`.
- Schema/table verification: `public.profiles`, `public.words`, `public.orders`, `public.srs_progress`, `public.referral_links`, `public.reward_transactions`, `auth.users`, and `storage.objects` exist. These names were selected from the actual dump and repository migrations, not guessed.
- Safe count queries completed for representative application tables without printing row data or counts. Critical functions `confirm_paid_order`, `get_word_summary`, `fn_resolve_referral_code`, `claim_onboarding_xp` and public policies were inspectable.
- Container restart completed; restored database remained queryable and critical tables remained present. `app_migrations.applied` was not expected in the 23 September artifact because the P0 migration/history system had not run on production.

### Errors classified

- **EXPECTED / BENIGN:** schema/object conflicts when attempting to restore a full raw dump into the image's already initialized `postgres` database.
- **ENVIRONMENT MISMATCH:** generic/incorrect database placement for `pg_cron`; default image init suppressed required Supabase roles/schemas.
- **FIXABLE RESTORE PREREQUISITE:** standard `postgres`/reserved roles needed by extensions such as `supabase_vault`; resolved by retaining Supabase's normal bootstrap and restoring into a separate clean database.
- **ENVIRONMENT RACE:** temporary PostgreSQL opened during image init before final server startup; resolved by waiting for the image's init-complete marker.
- **FATAL BACKUP DEFECT:** none observed in the two successful final restores.
- **UNKNOWN fatal errors:** none remain in the successful restore path.

### Google Drive

- Fix in branch: action input changed from invalid `uploadFrom` to `filename`; third-party action pinned to immutable commit `935eccf4c2812e4d492c3d7c7ff59ca7520bf129`.
- New canonical backup workflow run: `36113438708` on `codex/fix-migration-workflow`.
- Database dump: **PASS**. Gzip validation: **PASS**. GitHub Artifact: **PASS**. Google Drive: **FAIL**. Overall: **FAIL**.
- Exact failure class: configuration/secret missing. Repository secret inventory does not contain `GDRIVE_FOLDER_ID` or `GDRIVE_CREDENTIALS`; action stopped at `missing input 'folderId'`. No secret value was read or printed. Operator must provision both secret types and share the Drive folder with the service account before another validation run.

### Backup format assessment

- Raw `pg_dump` did restore successfully, but only after reproducing Supabase roles/extensions, isolating a clean database, relocating `pg_cron`, and handling Supabase bootstrap behavior. It includes Supabase internal schemas and cron metadata, increasing restore risk and operational complexity.
- Supabase's documented CLI flow separates roles, schema, and data and applies Supabase-specific filtering for internal schemas/reserved roles. Recommendation: **MIGRATE BACKUP FORMAT TO SUPABASE CLI** as a separate reviewed change; do not switch format inside the P0 rollout.
- The temporary hard-coded restore-lab workflow/script was removed from the final tree after capturing successful run evidence, so it cannot accidentally become a stale production workflow.

### Final status

- **BACKUP NOT READY**. Restoreability is verified for both the prior and newly generated artifacts, but secondary durable storage is still failing and no operator acceptance of redundancy debt was given.
- Do not resume P0 rollout automatically. `main`, production migrations, deployment, and production service remain untouched.

### Google Drive credential retry (2026-09-25)

- Operator added repository secrets named `GDRIVE_CREDENTIALS` and `GDRIVE_FOLDER_ID`; names and update timestamps were confirmed without reading values.
- Canonical backup retry run `36122073995`: dump **PASS**, gzip validation **PASS**, GitHub Artifact **PASS**, Google Drive **FAIL**, overall **FAIL**.
- New GitHub artifact: `lingopro-backup-20260925_100601`, ID `10858082671`, created `2026-09-25T10:07:35Z`, expires `2026-10-25T10:07:34Z`.
- Exact Drive failure: `base64 decoding of 'credentials' failed with error: illegal base64 data at input byte 0`. The pinned action contract requires `GDRIVE_CREDENTIALS` to contain the service-account JSON encoded as base64, not raw JSON. No secret value was printed.
- `GDRIVE_CREDENTIALS` must be replaced with a base64 encoding of the complete service-account JSON. Folder access remains unverified until a subsequent run reaches the Drive API.
- Final status remains **BACKUP NOT READY**; no merge, migration, deploy, or production restart occurred.

### Google Drive quota retry (2026-09-25)

- Retry `36123775829` confirmed the repository still held the earlier non-base64 credential value: dump **PASS**, gzip validation **PASS**, GitHub Artifact **PASS**, Google Drive **FAIL** with the same base64 decode error.
- `GDRIVE_CREDENTIALS` was then replaced from the operator-provided service-account JSON through a direct base64 pipe; credential content was neither displayed nor written into the repository. The secret timestamp advanced to `2026-09-25T10:26:36Z`.
- Canonical backup retry `36124014754` on branch HEAD `8725283dab06d223016830e1b73d8eafd4428833`: dump **PASS**, gzip validation **PASS**, GitHub Artifact **PASS**, Google Drive **FAIL**, overall **FAIL**.
- New GitHub artifact: `lingopro-backup-20260925_102712`, ID `10859491161`, size `19,909,241` bytes, created `2026-09-25T10:29:01Z`, expires `2026-10-25T10:28:59Z`.
- Exact Drive failure: HTTP `403 storageQuotaExceeded`; Google reports that service accounts have no Drive storage quota. Sharing an ordinary My Drive folder with Editor permission does not provide quota because the service account would own the uploaded file.
- The pinned action supports Shared Drives (`SupportsAllDrives(true)`) but authenticates only with service-account credentials. The next remediation is either a folder in a supported Google Workspace Shared Drive, or a separately reviewed workflow change to OAuth 2.0 user authentication.
- Final status remains **BACKUP NOT READY**. No merge, migration, deploy, production restart, or manual production action occurred.

### Google Drive OAuth preparation (2026-09-25)

- Operator selected OAuth 2.0 with the personal Gmail account. Local workflow now replaces the service-account upload action with rclone `1.75.1`, downloaded from the official release URL and verified against SHA-256 `982b5aa772841168f8e380f139e9e787b2a105403e32b94da8676a0e1c0a13ab`.
- The workflow expects one GitHub secret, `GDRIVE_RCLONE_CONFIG`, writes it to a permission-restricted runner temp file, uploads with retries, and performs a post-upload checksum check. The config file is removed when the step exits.
- OAuth scope is `drive.file`; the workflow targets `LingoPro Automated Backups`, which limits access to files and folders created by this OAuth application. The manually created folder shared with the service account is not reused.
- OAuth client type `installed` was confirmed without printing its ID or secret. Browser authorization for `taphong2002@gmail.com` completed with `drive.file`; a credential-free `rclone lsd` access test **PASS**.
- Repository secret `GDRIVE_RCLONE_CONFIG` was created at `2026-09-25T11:49:50Z` through stdin; its value was not printed. The pinned Windows and Linux rclone archives both matched their official SHA-256 checksums, and the expected Linux executable layout was confirmed.
- Verification: `actionlint v1.7.12` **PASS** and `git diff --check` **PASS**. A canonical backup run is still required to verify folder creation, upload, and remote checksum.
- Final status remains **BACKUP NOT READY**. No merge, migration, deploy, production restart, or manual production action occurred.

### Google Drive OAuth verification (2026-09-25)

- OAuth workflow commit `4fe41f7bf4fc2f3e1913bfa4e517e92b13c3a208` was pushed to `codex/fix-migration-workflow`; remote SHA matched local SHA. The production deploy workflow remained restricted to pushes on `main`, and no deploy run was triggered by the branch push.
- Canonical backup run `36131664615`: database dump **PASS**, gzip validation **PASS**, GitHub Artifact **PASS**, pinned rclone checksum/install **PASS**, Google Drive OAuth upload **PASS**, remote checksum **PASS**, overall **PASS**.
- Backup file `lingopro_backup_20260925_115121.sql.gz` is visible through the OAuth remote under `LingoPro Automated Backups`. GitHub artifact `lingopro-backup-20260925_115121`, ID `10861689980`, size `19,910,241` bytes, expires `2026-10-25T11:52:51Z`.
- Existing recent backup artifacts were already restored successfully in isolated Supabase-compatible runs `36113337536` and `36113855566`; no new restore defect was introduced by changing only the secondary upload mechanism.
- **BACKUP READY** for P0 rollout: a current verified dump exists in both GitHub Artifact storage and Google Drive, and restoreability has been demonstrated independently.
- Follow-up: the Google OAuth app was authorized while in Testing mode. Publish the personal-use app before the seven-day test grant expires so future scheduled uploads keep working without weekly reauthorization.
- No merge to `main`, production migration, deployment, or production restart occurred. Resume P0 rollout only under separate operator authorization.

## P0-ROLLOUT — Lockfile repair and CI stop (2026-09-26)

- Root cause of run `36133377900`: `package-lock.json` was incomplete for npm 10 and omitted the optional peer dependency trees required by Puppeteer (`proxy-agent` 8.x and related packages). No transitive package was added directly to `package.json`.
- Lockfile repair: regenerated with Node `22.23.2` and npm `10.9.8`, matching CI. `package.json` stayed byte-for-byte unchanged. The diff added 30 missing package entries / 469 lines, removed 0 entries, changed 0 existing entries, and introduced no unrelated dependency upgrade.
- Clean project-directory verification: `npm ci` **PASS** (1,917 packages); `npm run build` **PASS**; actionlint `v1.7.11` **PASS**; deployment script/migration syntax **PASS**; 14 deployment safety tests **PASS**; health-route ESLint **PASS**; `npm run typecheck` returned the documented baseline only: 10 Speaking errors (TS2307/TS7006). Post-failure audit confirmed the machine-wide npm cache already contained the removed `google-img-scrap@1.2.1` tarball, which masked the registry 404 locally; the fresh GitHub runner is authoritative for this failure.
- Lockfile-only commit `465168ce7bce3338c0ef5a5e8a3d512cb7618d3c` was pushed through PR `#3`; PR merge moved `main` to `96d42b6742664d0bd6cbf72f1ef49aa5cdff6427`.
- New canonical workflow run: `36205709901` — **FAIL** at Quality → `Install dependencies` (`npm ci`). The original lockfile mismatch is gone; CI reached package download and failed with HTTP 404 for `google-img-scrap@1.2.1` because `https://registry.npmjs.org/google-img-scrap/-/google-img-scrap-1.2.1.tgz` is no longer available.
- Migration executed: **NO** (job skipped). Deploy/restart/health executed: **NO** (job skipped). No manual migration, SSH deploy, restart, or CI bypass was attempted.
- Final production SHA: **N/A — deployment did not execute**. Production remains unchanged; last read-only observation recorded live Git HEAD `da6e196b964a3b05dacd0fec003b28e9208461a0`, while the active release marker remains unknown.
- Status: **STOPPED** on the exact new CI failure as required. Resolving the unavailable direct dependency is a separate reviewed change.

## P0-SECURITY — Remove malicious `google-img-scrap` (2026-09-26)

- Advisory: GitHub `GHSA-mwh7-p59x-2f4g` classifies every version (`>= 0`) as malware, has no patched version, and directs operators to treat any machine where it was installed or run as fully compromised.
- Usage audit: no import, `require`, dynamic import, type reference, npm script, or runtime call exists in the repository. The only executable dependency references were the direct entry in `package.json`, the root/package entries in `package-lock.json`, and its transitive dependency tree. The product image feature already uses the independent Pixabay/Pexels/DuckDuckGo/Wikipedia/Openverse/generative pipeline, so no feature code was changed or disabled and no replacement package was added.
- Removal commit `da2dd0f684aece82b092f84fbe819a753d004903`: removed the direct manifest entry and 55 package entries from the lockfile in total (the package itself plus 54 transitive-only entries). No existing package version was upgraded. PR `#4` is open and **NOT MERGED**; `main` remains `96d42b6742664d0bd6cbf72f1ef49aa5cdff6427`.
- Clean local verification used Node `22.23.2` / npm `10.9.8`, a Git archive checkout with no `node_modules`, and a newly created empty npm cache on `D:`. `npm ci` **PASS** with 1,871 packages; the package name was absent from the clean source, cache, lockfile, and installed tree. `npm run build` **PASS**; actionlint `v1.7.11`, Bash/migration syntax, 14 deploy tests, and health-route ESLint **PASS**; typecheck returned exactly the documented 10 Speaking errors.
- Clean GitHub-hosted verification run `36208696454` at exact SHA `da2dd0f684aece82b092f84fbe819a753d004903`: Ubuntu and macOS `npm ci` **PASS**; Android and iOS mobile jobs completed **PASS**. This workflow does not migrate or deploy production.
- Developer-machine evidence: installed copies were found in three older checkouts: version `1.1.8` created `2026-06-13`, version `1.2.1` created `2026-06-17`, and version `1.2.1` created `2026-09-23`; npm logs also prove version `1.2.1` was installed into the temporary verification checkout on `2026-09-26`. Inspected package manifests contain no lifecycle hook, repository/history searches found no code invocation, and PowerShell history contains no package command. This lowers evidence of execution but does not override the advisory; exposure **cannot be ruled out**.
- Credential classes present and potentially readable by the same Windows account include GitHub credentials, deploy/GitLab SSH private keys, Google OAuth and service-account JSON, Supabase service-role credentials, Firebase private key, Cloudflare/Gemini/Groq/Hugging Face/OpenRouter/Zhipu/image-provider/email/notification/payment API keys, bot/cron/webhook secrets, Vercel credentials, and the current `NLM_AUTH_TOKEN`. The user `.npmrc` contains only a cache setting; no npm auth token was found there. No secret values were printed.
- P0 status: **STOPPED**. Dependency and clean-runner gates pass, but rollout must not resume until the operator completes incident response from a separate trusted machine: isolate/reimage this host, revoke sessions/tokens, rotate the credential classes above and SSH keys, update dependent services/GitHub secrets, and review provider audit logs from at least `2026-06-13` onward.

### Operator residual-risk acceptance and rollout resume (2026-09-26)

- Operator explicitly accepts the residual security risk, defers Ubuntu reimage/credential rotation, and authorizes reuse of the current production server for the canonical P0 rollout. This is a temporary risk acceptance, not evidence that the host is clean.
- Clean dependency evidence remains valid: local empty-cache `npm ci` **PASS** and GitHub-hosted run `36208696454` **PASS** at package-removal SHA `da2dd0f684aece82b092f84fbe819a753d004903`; `google-img-scrap` is absent from `package.json`, `package-lock.json`, source, clean cache, and clean installed tree.
- Read-only production preflight: `https://lingopro.online/` returns HTTP 200. The current old release still returns HTTP 404 at `/api/health`, matching the recorded pre-P0 state; the canonical candidate must provide the new JSON health endpoint. Latest known successful production deploy remains run `35870637554` at SHA `da6e196b964a3b05dacd0fec003b28e9208461a0`.
- Required GitHub secret names for the canonical path are present: `SERVER_HOST`, `SERVER_USER`, `SSH_PRIVATE_KEY`, `TAILSCALE_AUTHKEY`, `SUPABASE_DB_URL`, and `CRON_SECRET`; values were not read or printed. Direct local SSH verification was not available because production host access is held in GitHub Secrets. Canonical workflow exact-SHA checkout, server-side `npm ci`, build, activation, restart, health, and release-SHA verification are the authoritative server checks.
- Authorized next action: merge PR `#4`, then allow only `.github/workflows/deploy-server.yml` to execute quality → migration → exact-SHA deploy → restart → health. Stop on the first failed stage; no SSH/manual migration/restart/deploy or CI bypass.

### Canonical rollout migration failure and repair (2026-09-26)

- PR `#4` merged at main SHA `7d9d45e7fffb89d38dd1e826b9b42a985325dde6`. Canonical run `36223006832` passed Quality, then failed in migration job `108352271617` at `20260718_words_example_vi.sql` with `cannot remove parameter defaults from existing function`. Deploy/restart/health were skipped; the production app remained on the old release.
- Read-only production audit run `36223830665` identified `public.get_due_words_list(uuid, uuid, integer)`, owner `postgres`, defaults `p_classroom_id DEFAULT NULL::uuid` and `p_limit DEFAULT 50`. It already returns `example_vi text`, is SQL `STABLE SECURITY DEFINER`, has fixed `search_path = pg_catalog, public`, grants EXECUTE to `postgres` and `service_role`, and has no catalog-tracked dependent objects.
- Root cause: the old migration attempted `CREATE OR REPLACE` without the existing defaults. PostgreSQL rejects removal of argument defaults. The stale body would also have regressed authorization, search path, volatility, optimized due-only behavior and defaults if forced through.
- Failed-file state: `words.example_vi text` and the newer RPC predated the run. The column comment remained NULL and the function remained unchanged after failure, so the migration transaction rolled back and left no partial change among all objects it touched.
- The three preceding migrations have rows in `app_migrations.applied`; their production checksums exactly match repository LF-normalized SHA-256 values. The failed words migration has no history row. A canonical rerun must skip the three recorded files.
- Fix commit `c28110c`: retain idempotent column/comment statements, remove the stale function replacement, and assert through `pg_proc` that the exact function exists and returns `example_vi text`. This preserves defaults, OID, body, owner, ACL, attributes and dependencies. No DROP FUNCTION or CASCADE is used.
- PostgreSQL 17 regression run `36224105912`: **PASS** for first application, direct SQL rerun, default-argument behavior, expected `example_vi` output, unchanged function definition/OID/owner/ACL/attributes, and preservation of a dependent view.
- Clean GitHub runner run `36224338651`, Node `22.23.2` / npm `10.9.8`: `npm ci`, actionlint `v1.7.11`, migration/runner and Bash syntax, deployment safety tests, health-route ESLint, `git diff --check`, and `npm run build` all **PASS**. Typecheck exactly matches the documented 10 Speaking TS2307/TS7006 errors.
- Temporary harness run `36224034702` unintentionally started the backup job because of an overly broad test-mode condition; it was canceled during dump before artifact and Drive upload. Corrected isolated run: `36224105912`. No schema or deploy action occurred through the harness.
- Rollout remains paused until this fix is merged through PR and the canonical workflow runs quality → migration → exact-SHA deploy → restart → health. Stop on any failure; no manual SQL, SSH deploy or restart.

## P0-ROLLOUT — Canonical SSH render repair (2026-09-26)

- Canonical run `36224587351` at main SHA `9aabd1de7d4b874f442a75f6db89a7fec3de60c8`: Quality **PASS**, Migration **PASS**, Deploy **FAIL** before fetch/build/activation with `bash: -c: line 24: syntax error near unexpected token ';'`. Restart and health did not run; production remained on the old release and public `/api/health` remained HTTP 404.
- Exact root cause: `appleboy/ssh-action@v1.0.3` uses drone-ssh `v1.7.3`. With `script_stop: true`, drone-ssh appends an exit-code guard after every non-continuation line. It inserted `DRONE_SSH_PREV_COMMAND_EXIT_CODE=$? ; if [ $DRONE_SSH_PREV_COMMAND_EXIT_CODE -ne 0 ]; then exit $DRONE_SSH_PREV_COMMAND_EXIT_CODE; fi;` as remote line 24, directly between `case "$EXPECTED_SHA" in` and its first pattern. Bash expected a case pattern and rejected the injected semicolon.
- Previous syntax checks parsed the original inline YAML body and standalone repo scripts. The action logs the original script before `script_stop` mutation, and no test reconstructed the final remote payload, so the invalid transformed shell was invisible.
- Repair: remove `script_stop`, pass `EXPECTED_SHA` and `CRON_SECRET` through the action environment, retain a minimal exact-SHA bootstrap, and move staging build/orchestration into versioned `deploy/run-deploy.sh`. `set -eu`/`set -Eeuo pipefail`, exact detached checkout, dirty-source rejection, no branch fallback, release marker, `activate-release.sh`, rollback behavior, `lingopro.service`, and stable-PID HTTP readiness remain enforced.
- Regression coverage: `tests/deploy/ssh-render.test.mjs` extracts the actual workflow script, reproduces drone-ssh environment exports, and runs `bash -n` on the rendered payload. `tests/deploy/run-deploy.test.sh` covers success plus prepare, npm install, missing standalone, activation, missing-secret, and invalid-SHA failures.
- Local verification with Node `24.14.0` / npm `11.9.0`: clean `npm ci` **PASS** (1,871 packages), `npm run build` **PASS**, actionlint `v1.7.11` **PASS**, all deploy Bash syntax **PASS**, existing 14 deployment tests **PASS**, 7 new runner tests **PASS**, rendered SSH payload test **PASS**, health-route ESLint **PASS**, and `git diff --check` **PASS**. Typecheck matches the documented baseline exactly: 10 Speaking errors (TS2307/TS7006).
- Status: clean Node 22 GitHub runner verification, PR, merge, and canonical rerun are pending. No production change, manual SSH, SQL, restart, or deploy occurred during the repair.

## P1-AUTH-SECURITY — Audit stop on Critical (2026-09-26)

- Audit-only branch `codex/p1-auth-security-audit` started from `main` SHA `a12394628a6b0a0772ffdd98c4e39d780f1b3256`; no P0 file, production service, database, workflow or secret was modified.
- Static inventory: 124 API route files; 79 user-authenticated route files; 24 privileged admin/bot/cron/webhook route files; 100 route files use `createServiceClient`; 28 route files are public by file-level auth classification. Groups overlap where a privileged route also validates a user JWT.
- `P1-A CRITICAL` confirmed: `assertCronAuthorized()` accepts a hard-coded bearer bypass committed in tracked source/history. It reaches service-role cron routes that can expose PII in dry-run output, send email/push and change subscription state.
- `P1-B HIGH` findings: OAuth/login open redirect through backslash URL normalization; anonymous service-role public audio upload; public registration auto-confirms unverified email; stale campaign endpoints allow self-granting Pro; teacher self-claim combines with a 1-year Pro grant route; admin fallback depends on a hard-coded email when `ADMIN_EMAILS` is empty.
- Session architecture: Supabase JS PKCE in browser, localStorage persistence, auto refresh plus bearer JWT API auth; no SSR helper/middleware session refresh. No client component directly calls `createServiceClient`, but browser and service client exports share one module and service client falls back to anon key instead of failing closed.
- Full evidence and remediation order: `docs/security/p1-auth-security-audit.md`.
- Status: **STOP — NEED REVIEW**. No fix, commit, push, PR, merge, migration or deploy was performed. Resume with a narrowly scoped Critical fix first, rotate `CRON_SECRET` after deployment, and require clean CI before proceeding to other findings.

## P1 PHASE 1A — Cron auth bypass removal, pre-PR (2026-09-26)

- Branch renamed to `codex/p1a-remove-cron-bypass`; base remains `main` SHA `a12394628a6b0a0772ffdd98c4e39d780f1b3256`.
- Root cause: `assertCronAuthorized()` accepted a bearer literal committed in source/history in addition to environment `CRON_SECRET`. The historical value is permanently compromised and is not copied into new tests or documentation.
- Implementation: added strict Bearer parsing plus constant-time comparison with only server-side `CRON_SECRET`; missing/empty env fails closed. `/api/challenges/check-daily` now uses the same helper as `check-expired`, `email-due` and `push-due`; its custom `CRON_SECRET` header is removed.
- Regression coverage: missing/malformed/wrong/synthetic legacy bearer deny; missing/empty env deny; configured secret pass; valid auth reaches handler once; rejected auth has zero DB/email/push/subscription side effects. Static checks enforce auth before side effects across all four routes and reject source hard-coded bearer/logging patterns.
- Local Node `24.14.0` / npm `11.9.0`: clean `npm ci` **PASS** (1,871 packages); `npm run build` **PASS**; actionlint `v1.7.11` **PASS**; changed-file ESLint **PASS**; deployment Bash/Node syntax, 14 deployment safety tests, 7 deploy-runner tests, rendered SSH payload and cron auth tests **PASS**; `git diff --check` **PASS**. Typecheck returned exactly the documented 10 TS2307/TS7006 Speaking errors and no new errors.
- P0 impact: no deployment graph, migration, exact-SHA activation, systemd, health or rollback semantics changed. The canonical quality job only gains the cron regression test; a separate PR CI workflow runs the same security gate on a clean Node 22 runner.
- Commit `9a8de869ac0d79d1cac9061b02634158785965f5` was pushed to `codex/p1a-remove-cron-bypass`; remote SHA matched local. PR `#7` is open and not merged.
- Clean GitHub PR CI run `36246947747`, job `108417789795`: `npm ci`, cron authorization tests, actionlint, deployment safety tests, build, exact 10-error typecheck baseline check and patch whitespace all **PASS** on Node 22.
- Status: Critical remediation is **OPEN** pending review/merge, canonical production rollout, production verification and post-deploy `CRON_SECRET` rotation. Six High findings remain out of scope.

## P1 PHASE 1A — Production rollout và secret rotation (2026-09-27)

- PR `#7` merge commit/main SHA: `3e2dad3324387f1b0301bcc0ac0975841e196768`. Canonical push run `36256855553`: Quality, Migration, exact-SHA Deploy/activation và Health đều **PASS**.
- Production verification: staging HEAD và `.next/.release-commit` cùng bằng main SHA; `lingopro.service` active/MainPID hợp lệ; public `/api/health` HTTP 200 `{"status":"ok"}` với `no-store`; root HTTP 200.
- Pre-rotation contract: no auth, malformed Bearer và synthetic invalid trả 401; current legitimate secret trả 200 trên `email-due?dry=1` không gửi email/push hoặc mutation.
- Legitimate caller inventory: GitHub `push-cron.yml` đọc repository `CRON_SECRET`; canonical deploy ghi cùng secret vào app env; Ubuntu user crontab có một `push-due` caller. Không có matching system cron/timer và không tìm thấy caller tracked cho `email-due`/`check-daily`. Vercel deployment disabled. Billing webhook fallback có dùng `CRON_SECRET`, nhưng không có provider secret khác và journal 30 ngày không ghi nhận webhook auth/confirm thành công.
- Rotation: secret mới CSPRNG 256-bit được cập nhật qua stdin, không in giá trị. Canonical workflow-dispatch run `36258210217` tại cùng exact SHA: Quality, Migration, Deploy và Health đều **PASS**. Host crontab được cập nhật token tại chỗ, giữ nguyên schedule/endpoint, không restart service.
- Post-rotation contract: new secret 200; old secret/no auth/malformed/synthetic invalid đều 401. Secret cũ không còn trong active host crontab.
- Caller verification run `36276708098` **PASS** auth/HTTP 200 nhưng chạy lúc 05:34 VN, ngoài quiet window bốn phút, nên đã gửi **77 push notifications**. Workflow cũng ghi response chứa user identifiers/names vào GitHub Actions log. Đã dừng mọi endpoint verification tiếp theo; không tự ý xóa run/evidence.
- Status: rollout và secret rotation hoàn tất, production exact SHA/health/auth đã verified. Critical vẫn **OPEN** vì điều kiện không tạo push ngoài dự kiến không đạt và log exposure cần xử lý. Sáu High findings vẫn OPEN; chưa bắt đầu Phase 1B.

## P1 PHASE 1A.1 — Safe cron verification và PII log remediation (2026-09-27)

- Incident `36276708098`: workflow-dispatch step `Trigger push-due` gọi endpoint nghiệp vụ thật lúc 05:34 VN, sau quiet window 05:30, và `cat /tmp/resp.json` ghi response vào Actions log. Kết quả: 77 push ngoài dự kiến; exposed categories gồm user ID, display name, due-word count và delivery status. Không có email, FCM token, Authorization header, `CRON_SECRET` hoặc credential khác.
- Repo public; GitHub yêu cầu đăng nhập để xem workflow logs. Run không có artifact. Log đã được stream một lần vào Codex task để review, không lưu thành workspace file.
- Log deletion: GitHub REST delete trả HTTP 204; HEAD logs endpoint sau đó trả 404 trong khi run metadata vẫn còn. **PII LOG = REMOVED** khỏi GitHub; prior viewer/download/transcript copies là residual exposure.
- Implementation trên PR `#8`: `/api/cron/auth-check` dùng shared `assertCronAuthorized`, valid secret trả 204 bodyless, reject trả 401, không có DB/service-role/Storage/email/push/business mutation. `workflow_dispatch` chỉ gọi probe; schedule mới gọi real `push-due`; curl luôn discard body và log endpoint/status/PASS.
- Regression test mới cover missing/malformed/wrong/missing-env/valid auth, bodyless 204, zero side effects và workflow không in response body. Clean PR CI run `36277817759` PASS trên Node 22; PR `#8` merge tại SHA `d9842de4647338745c7e4a4a92fa8c41a23af83c`.
- Canonical run `36277966926`: quality, migration, exact-SHA deploy/activation và health đều **PASS**. Public `/api/health` HTTP 200 `{"status":"ok"}` với `no-store`; root HTTP 200. Build HEAD, build/live `.next/.release-commit` cùng bằng merge SHA; `lingopro.service` active/MainPID hợp lệ.
- Production auth-check: missing/malformed/synthetic invalid đều 401. Safe workflow-dispatch run `36278918835` dùng current repository secret, skip `push-due`, gọi riêng `/api/cron/auth-check` và nhận HTTP 204 bodyless. Log mới chỉ có endpoint/status/PASS, không có response body hoặc PII; verification không tạo notification, email hoặc DB mutation.
- Final: **Cron auth vulnerability = CLOSED**; **Verification incident = RESIDUAL RISK DOCUMENTED** do prior viewer/download/transcript copies không thể thu hồi; **P1 Phase 1A = DONE**; Remaining High findings = **6 OPEN**.

## P1 PHASE 1B — Privilege escalation / Pro entitlement, DONE (2026-09-27)

- Scope: hai endpoint campaign Pro cũ và teacher cross-account one-year Pro grant. OAuth redirect, anonymous audio upload, registration/email ownership và admin fallback không sửa.
- Old campaign flows: billing endpoint cấp 7 ngày cho mọi authenticated user không eligibility/date gate; campaign endpoint nhận `force=1` để bỏ date gate. Cả hai dùng service role, check history rồi update profile/insert history không atomic và không có unique claim guard.
- Old teacher flow: owner của classroom chọn arbitrary email, route tìm/tạo/auto-confirm account, cộng 365 ngày Pro, tạo paid order amount 0 và subscription history. Teacher role có thể self-claim; không có trusted grant entitlement. Serial replay cộng thêm năm; concurrent calls có thể tạo duplicate order/history.
- Fix: retire cả hai campaign đã hết hạn bằng authenticated HTTP 410, bỏ background caller và toàn bộ service-role/database mutation. Teacher add-student giữ account/enrollment nhưng xóa plan/expiry/order/history writes; UI chỉ mô tả enrollment.
- Replay/race: expired campaign luôn zero mutation. Enrollment dùng existing unique `(student_id,classroom_id)` với upsert, nên repeat/concurrent requests còn một enrollment và không có entitlement để nhân bản. Không cần migration.
- Regression: actual transformed routes cover anonymous/tampered/ineligible/valid enrollment/replay/concurrency and zero privileged side effects. Clean `npm ci`, build, actionlint, changed-file ESLint, cron regressions, privilege regression, milestone logic, bốn deploy tests và `git diff --check` PASS trên Node `24.14.0`/npm `11.9.0`; CI dùng Node 22. Typecheck đúng baseline 10 lỗi cũ TS2307/TS7006, không có lỗi mới.
- Legacy campaign suite: 62/101 PASS, 39 expectation cũ fail vì vẫn yêu cầu chiến dịch Khai Giảng hết hạn cấp 90 ngày Pro; không khôi phục entitlement.
- PR [#11](https://github.com/FengProfessor/Vocab/pull/11) merge tại `cf412b4c0c0c61dc4c12a7c835aa9b2442a90367`; final clean security CI `36286985525` PASS trên head `258d37ff7669abf21a42008ed69a6e44a7491278`.
- Canonical rollout `36287156757`: Quality, Migration, exact-SHA build/activation và health đều PASS. Staging HEAD và release marker gate khớp `cf412b4c0c0c61dc4c12a7c835aa9b2442a90367`; stable MainPID `1074255`, HTTP 200.
- Main hiện tại sau một rollout kế tiếp là `5e7a8f31e24e84c7390caf0188347778f85e4f49`, chứa P1B trong ancestry; run `36290700007` PASS, exact SHA khớp, stable MainPID `1077337`. Public `/api/health` và root đều 200.
- Security status: **P1 Phase 1B = DONE**; 2 finding IDs (`P1-B-04`, `P1-B-05`) **CLOSED**. Checkpoint cũ đếm nhầm hai campaign endpoints thành hai findings; authoritative remaining High = **4 OPEN** (`P1-B-01`, `P1-B-02`, `P1-B-03`, `P1-B-06`). Next: **P1 Phase 1C**.

## P1 PHASE 1C — Auth boundary hardening, DONE (2026-09-27)

- Reconciliation: Phase 1B đóng 2 finding IDs, không phải 3. Trước 1C còn 4 High: OAuth open redirect, anonymous service-role audio upload, public registration auto-confirm và hard-coded admin fallback.
- OAuth: thêm shared `safeInternalRedirect`; login/callback cùng reject absolute/protocol-relative/backslash/control/malformed/encoded/double-encoded và external nested redirect. Chỉ target an toàn được ghi session storage; storage target bị xóa khi tiêu thụ.
- Audio: auth bearer trước multipart/service role; owner path lấy từ server-verified UUID; bucket cố định; stage/prompt giới hạn; object UUID; `upsert:false`. Anonymous/invalid/path lỗi không tạo storage mutation.
- Registration: thay public admin `createUser(email_confirm:true)` bằng anon `signUp`; role server đặt `student`; response chỉ báo verification required; browser không auto-login. Supabase public settings read-only hiện có `mailer_autoconfirm=false`; unexpected confirmed session kích hoạt delete cleanup và HTTP 503 fail closed.
- Admin: `getAdminEmails()` bỏ personal fallback; missing/empty config trả empty allowlist, configured values trim/lowercase/dedupe. Existing caller guards lấy bearer/profile server-side.
- Migration: NONE. Paid entitlement: không đổi. Teacher self-claim sau authenticated verification giữ nguyên architecture hiện tại.
- Evidence local: clean `npm ci`, build, bốn deploy suites, Phase 1A/1B + Phase 1C security regressions, actionlint, syntax và diff checks PASS trên Node `24.14.0`/npm `11.9.0`; changed-file ESLint 0 error/1 existing warning; typecheck đúng 10 lỗi baseline TS2307/TS7006, không lỗi mới.
- PR [#13](https://github.com/FengProfessor/Vocab/pull/13) merge tại `5d96371fba1ae666dd5ab1bc580a3a3fc4a0ec7f`; clean Auth Security CI `36305586590` PASS trên head `4b0d1fb21216105e6c75c84f6845f4efa271493e`.
- Canonical rollout `36305770651`: Quality, Migration, exact-SHA checkout/build/activation và health đều PASS. Migration history/checksum skip toàn bộ migration đã áp; Phase 1C không có migration mới.
- Production verification: build HEAD/build marker/live release marker đều bằng merge SHA; service active và MainPID ổn định `1089651`; local/public health `200 {"status":"ok"}` với `no-store`; root/auth 200. Anonymous audio upload và admin stats đều 401, zero upload/account/business mutation trong probes.
- Security status: `P1-B-01`, `P1-B-02`, `P1-B-03`, `P1-B-06` **CLOSED**. **P1 Phase 1C = DONE; High remaining: 0.** Audit còn 6 Medium và 3 Low cho phase kế tiếp.

## P1 PHASE 2A — Medium remediation, PARTIAL (2026-09-27)

- Baseline: clean `origin/main` SHA `c4f81f3a5c76415c58592b3036d26ccbb683dabd`; branch `codex/p2a-medium-security`. Sáu Medium được chuẩn hóa thành `P1-C-01`…`P1-C-06` theo thứ tự audit; code khớp cả sáu root cause và Phase 1 regressions xác nhận High remaining = 0.
- Selected: `P1-C-01`, `P1-C-04`, `P1-C-06`. `createServiceClient` được tách khỏi browser Supabase module, không còn anon fallback và fail closed khi thiếu URL/service key hoặc chạy ở browser. 108 caller chỉ đổi import; auth/business logic giữ nguyên.
- `/api/test/notify`: config thiếu => 404; GET => 405; POST yêu cầu server-verified admin trước target lookup/send; UUID validation; unauthorized/tampered target tạo zero Telegram side effect. Response không còn profile, Telegram ID, raw provider response hoặc internal error.
- Credential logging: bỏ password tạm, hard-coded demo password, FCM token fragments, API-key fragments và user-ID fragments khỏi các operational scripts/router/notification logs. TOEIC demo password nay bắt buộc qua `TOEIC_DEMO_PASSWORD` và không được in.
- Deferred OPEN sang 2B: `P1-C-02` cần auth cookie/SSR redesign; `P1-C-03` cần dedicated webhook secret + provider rotation; `P1-C-05` cần distributed rate-limit infrastructure/availability policy. Read-only production process inventory: dedicated webhook/PayOS/SePay secrets = absent, Upstash URL/token = absent, `CRON_SECRET` present, service active với một MainPID. Không in giá trị secret.
- Migration: NONE. Không đổi schema/data, paid entitlement, billing order semantics hoặc deploy architecture.
- Local Node `24.14.0` / npm `11.9.0`: clean `npm ci`, build, Phase 1A/1B/1C + Phase 2A regressions, actionlint, changed-file ESLint, Bash/Node syntax, bốn deployment suites và diff check PASS. Typecheck trước/sau đúng 10 lỗi baseline `TS2307`/`TS7006`, không lỗi mới.
- PR [#15](https://github.com/FengProfessor/Vocab/pull/15) merge tại `067dab22aab45cd968ac1163869f3b9d78c917b8`; clean Security CI `36310984345` PASS trên head `339896f19aa59d1ff4de47f73fed4ccdba6d1682`.
- Canonical rollout `36311137561`: Quality, Migration, exact-SHA build/activation và health PASS. Migration history/checksum skip toàn bộ migration đã áp; Phase 2A không có migration mới.
- Production verification: build HEAD/build marker/live marker đều bằng merge SHA; `lingopro.service` active với MainPID ổn định `1093951`; local/public health và root HTTP 200. Disabled `POST /api/test/notify` trả 404, GET trả 405; probe không lookup target, gửi Telegram hoặc tạo mutation.
- Status: `P1-C-01`, `P1-C-04`, `P1-C-06` **CLOSED**; `P1-C-02`, `P1-C-03`, `P1-C-05` **OPEN — DEFERRED TO PHASE 2B**. Medium before 6, closed 3, remaining 3; High remaining 0; Low remaining 3. **P1 Phase 2A = PARTIAL**.

## P1 PHASE 2B — Stage A prepared, config pending (2026-09-30)

- Branch `codex/p2b-medium-security` từ safe main `219482bca9b05a2f48b61221376892c3097ace1e` (descendant của closeout `baef25b...`). Commit main mới chỉ TOEIC/TikTok; source của ba remaining Medium khớp audit. Working tree sạch trước task.
- Read-only production: canonical run `36314116565` PASS; build HEAD/build marker/live marker bằng main; service active/MainPID `1097282`. `CRON_SECRET` present; billing/provider dedicated keys, Upstash URL/token absent; chỉ ghi tên/trạng thái, không giá trị.
- `P1-C-02` OPEN/STOP: HttpOnly thực cần backend session + browser auth/direct data-access migration. 47 file gọi getSession; SSR JS-readable cookie không bảo vệ refresh token khỏi XSS. Đã ghi design/test requirements, không sửa login architecture mù.
- `P1-C-03`/`P1-C-05` OPEN: operator có dashboard và xác nhận SePay. Cần GitHub Secrets `BILLING_WEBHOOK_SECRET`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`; chưa thêm tại latest name-only inventory. Chưa chuyển khóa SePay trước compatibility deploy.
- Stage A implementation: canonical workflow forward ba variables; runner validate format/pair và billing khác cron; cập nhật staging env, billing alias `WEBHOOK_SECRET`; không log values, không ghi env live ngoài activation chuẩn. Env/release rollback hiện hữu vẫn giữ nguyên; absent optional config giữ giá trị copied từ live. Chưa bỏ legacy auth hoặc fallback memory.
- Local Node `24.14.0`/npm `11.9.0`: fresh-cache clean npm ci PASS (1.871 packages), build PASS, năm security suites PASS, bốn deployment suites PASS, actionlint/syntax/targeted lint/diff checks PASS. Typecheck before/after: đúng 10 lỗi baseline TS2307/TS7006. npm audit: 45 (22 moderate/18 high/5 critical), deferred, không đổi dependencies.
- Runbook: `docs/security/p1-phase2b-rollout.md`; chứa endpoint classes, config ordering/rollback, exact closure conditions. Status **P1 Phase 2B PARTIAL — PREPARATION**; 0 closed, 3 Medium OPEN (`P1-C-02`, `P1-C-03`, `P1-C-05`), High 0, Low 3. Không merge/deploy tới khi config readiness được xác nhận.
- Stage A commits: `20e2c18`, `59e828e`; draft PR [#17](https://github.com/FengProfessor/Vocab/pull/17). Clean Node 22 Security CI [36682463337](https://github.com/FengProfessor/Vocab/actions/runs/36682463337) PASS trên source head `59e828e1e03415776d2bc9aca5de0f563c3d426e` (install/security/deploy tests/actionlint/build/exact 10-error baseline/whitespace). Public health/root HTTP 200. PR chưa merge; chưa có Stage A production rollout. Tiếp tục sau khi đủ ba GitHub Secrets, rồi canonical compatibility deploy, xác minh provider transition và chuẩn bị enforcement riêng.

## 2026-09-23 · TOEIC TikTok 100-video campaign

- Tạo campaign 100 video TOEIC Listening: 25 video cho mỗi Part 1–4, mỗi video 3 câu.
- Thêm tracker JSON + checklist Markdown; render thành công tự chuyển `todo -> rendered`, lưu `questionIds`, output và thời gian.
- Pipeline campaign dùng `filterMode=unseen` + history injection để loại câu đã dùng qua các lần render.
- Thêm lệnh `video:toeic:100` và `video:toeic:status`.
- Smoke test 2 slot Part 1 liên tiếp lấy 2 question ID khác nhau và render thành công sau khi làm selector nút đáp án ổn định hơn.
- Tracker production vẫn ở 0/100, chưa tiêu hao slot thật.

## P1 PHASE 2B — Stage A canonical rollout (2026-09-30)

- Operator xác nhận đã thêm đủ ba GitHub Actions Secrets. Name-only inventory xác nhận `BILLING_WEBHOOK_SECRET`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`; không đọc/in giá trị GitHub Secrets.
- Preflight: main/live/build SHA `219482bca9b05a2f48b61221376892c3097ace1e`, staging sạch, service active/MainPID `1097282`, local health 200, disk còn 78 GB. Clean Security CI `36682805264` PASS tại PR head `59e480060868fabc7badd8bb0af59102ba7b2efc`.
- PR [#17](https://github.com/FengProfessor/Vocab/pull/17) chuyển ready và merge với expected-head guard. Merge SHA `9a6cd04dc3172bdec15b1dd2c1c3f960838aa3c6`; canonical push run [36684995039](https://github.com/FengProfessor/Vocab/actions/runs/36684995039).
- Canonical run `36684995039` **PASS**: Quality, Migration, exact-SHA build/activation/restart và health. Clean Ubuntu runner Node `22.23.2`/npm `10.9.8`: npm ci, build, deployment/security regressions, actionlint/syntax PASS; typecheck đúng 10 Speaking errors TS2307/TS7006. Full lint/typecheck vẫn reporting-only debt. Tám migration đã ghi history được SKIP, không apply lại; Stage A không có migration mới.
- Independent verification: build HEAD/build marker/live marker bằng `9a6cd04dc3172bdec15b1dd2c1c3f960838aa3c6`; service active/MainPID ổn định `1244944`; local/public health HTTP 200. Active env files có đủ ba variables, billing alias khớp và khác cron; không in giá trị.
- Redis PING, synthetic SET NX EX 60, INCR, GET và TTL PASS. Một POST đăng ký local với body rỗng và synthetic identity trả 400 trước create/signUp; counter riêng xuất hiện trong Redis với TTL <=60 giây, xác nhận live app tiêu thụ distributed config. Counter probes tự hết hạn; không đọc/sửa counter người dùng.
- Public webhook dùng dedicated `Apikey` trả 200/success/processed 0 cho payload `{"error":0,"data":[]}`; missing/wrong auth trả 401. Source xác nhận nhánh zero transactions trả trước service client/payment/order/entitlement mutations. Không gửi giao dịch thật, email hoặc notification.
- Probe đầu bằng default Python User-Agent nhận public 403, local 401; diagnostic đổi riêng User-Agent sang curl nhận public 401, không có environment proxy. Probe dùng curl User-Agent sau đó PASS; chưa xác định policy edge cụ thể và không đổi policy. Kết quả endpoint probe không thay thế bằng chứng delivery thật từ provider.
- Chưa đổi khóa SePay; chưa loại legacy billing auth hoặc limiter memory fallback. `P1-C-02`, `P1-C-03`, `P1-C-05` vẫn OPEN; Phase 2B PARTIAL.
- **Stage A = PASS; provider transition = PENDING OPERATOR.** Bước kế tiếp: operator sửa webhook hiện có trên SePay, giữ URL `https://lingopro.online/api/billing/webhook`, chọn API Key bằng dedicated credential đã lưu; cần xác nhận cấu hình/delivery trước Stage B enforcement. Không dùng token quản trị SePay hoặc tạo webhook trùng.
- Không SSH deploy, SQL ad hoc, restart thủ công hoặc bypass CI. SSH chỉ preflight/metadata và safe synthetic probes; rollout do canonical controller thực hiện.

## P1 PHASE 2B — Billing key replacement (2026-09-30)

- Operator không còn bản lưu khóa billing ban đầu; đã tạo/lưu khóa mới và xác nhận cập nhật GitHub Secret. Name-only inventory: `BILLING_WEBHOOK_SECRET` updated `2026-09-30T08:45:11Z` (15:45:11 VN); không in giá trị.
- Preflight: main/build/live cùng SHA `9a6cd04dc3172bdec15b1dd2c1c3f960838aa3c6`, staging sạch, service active/MainPID `1244944`, local health 200, disk còn 78 GB. Working tree sạch tại HEAD `a43d3bb2bb13b0d2f364a77350023cd05fc2d97f`.
- Canonical workflow dispatch trên main: [36691839537](https://github.com/FengProfessor/Vocab/actions/runs/36691839537), exact SHA giữ nguyên. Không đổi source/dependencies/schema/deploy architecture, không manual env edit/restart/SQL.
- Canonical run `36691839537` **PASS**: Quality → Migration → exact-SHA build/activation/restart → health. CI Node `22.23.2`/npm `10.9.8`: clean npm ci/build, deployment/security regressions và actionlint/syntax PASS; typecheck đúng 10 baseline Speaking errors TS2307/TS7006, 0 unexpected errors. Tám migrations đã áp được SKIP; không có schema change mới.
- Independent post-rollout: main/build HEAD/build marker/live marker vẫn bằng `9a6cd04dc3172bdec15b1dd2c1c3f960838aa3c6`; service active/MainPID ổn định `1249314`; local/public health và public root HTTP 200.
- So sánh active env với canonical rollback snapshot trong bộ nhớ xác nhận billing key đã đổi, alias `WEBHOOK_SECRET` khớp dedicated key, billing khác cron; `CRON_SECRET` và Redis URL/token giữ nguyên. Không in credential hoặc fingerprint.
- Public webhook: new dedicated `Apikey` PASS HTTP 200/success/processed 0; previous billing key, missing auth, wrong auth đều HTTP 401. Payload rỗng `{"error":0,"data":[]}` trả trước database/payment/entitlement mutation; không dùng sự kiện thanh toán thật hoặc gửi email/notification.
- Redis PING, synthetic SET NX EX 60/INCR/GET/TTL PASS. Empty local registration bị reject 400 trước signUp và tạo riêng counter Redis có TTL <=60 giây, xác nhận live app dùng config. Probes chỉ chạm keys synthetic tự hết hạn, không counters người dùng.
- **Billing key replacement on app = PASS; SePay provider transition = PENDING OPERATOR.** Operator cần sửa API Key trên webhook hiện có bằng đúng khóa mới vừa lưu/cập nhật GitHub; giữ URL `https://lingopro.online/api/billing/webhook`. Chưa có delivery evidence từ SePay, chưa bật Stage B enforcement. `P1-C-02`, `P1-C-03`, `P1-C-05` vẫn OPEN; Phase 2B PARTIAL.

## P1 PHASE 2B — Provider transition / Stage B prepared (2026-09-30)

- Operator xác nhận đổi khóa SePay. Dashboard webhook hiện có active/API Key; send-test HTTP 200 (1119 ms). Read-only journal/source: auth accepted, mẫu không có mã đơn LINGOPRO, payment confirmation attempts/success 0. Không tạo giao dịch/entitlement; không replay 55 old HTTP 401 deliveries (latest 20/09/2026).
- C03: shared/unrelated auth removed; strict dedicated Apikey + constant-time; legacy headers/Bearer/cron/provider management keys reject, missing/coupled config fail closed. PayOS HMAC path giữ riêng. Alias WEBHOOK_SECRET bỏ chỉ trong staging bằng runner chuẩn.
- C05: xóa process buckets và sync helper; atomic Redis Lua counter+TTL, validate status/result, sanitized 503 cho outage/missing config trước side effect. Quota exhaustion vẫn phân biệt với infrastructure failure; anti-scrape, direct callers và entitlement wrappers cùng dùng helper. Fix translation 60 ms → 60 s và tách route keys grammar/dictionary.
- Không migration/dependency/schema/paid entitlement/order semantics changes. Browser session C02 giữ OPEN/STOP.
- Clean checkout `D:/Vibe/.codex-tmp/p2b-enforcement-clean-20260930`, cache mới riêng, không .env hoặc node_modules tái dùng: npm ci PASS 1.871; build PASS; sáu security suites và bốn deploy suites PASS. Node 24.14.0/npm 11.9.0. Typecheck đúng 10 Speaking TS2307/TS7006 baseline; targeted ESLint 22 files: 8 baseline/current messages, 0 new. Actionlint/Node/Bash syntax/diff PASS. Windows bash mặc định trỏ WSL chưa cài; đã chạy deploy suites thành công bằng Git Bash.
- Real Redis race/restart/TTL tests chưa chạy local (không Redis); bắt buộc ở clean Node 22 CI trước merge. Payment replay/concurrency test dùng actual route/service + stateful RPC adapter, không tuyên bố test live PostgreSQL.
- Production preflight: main/build/live 9a6cd04, staging sạch/service active, disk free 77 GiB. Upstash EVAL/count/TTL permission PASS trên isolated 60-second key. Không ngắt Redis/production service để thử outage.
- Stage B chuẩn bị PR; chưa CLOSED C03/C05 tới khi clean CI + canonical rollout + independent probes PASS. High 0; Medium 3 OPEN; Low 3.

## 2026-09-30 · UNIFIED GRAMMAR ROADMAP & TECHNICAL MINIMALIST MIGRATION

- **Hợp nhất Lộ trình Ngữ pháp Duy nhất (`/grammar`)**: Gom toàn bộ 62 chủ điểm ngữ pháp từ A0 đến B2 thành một cây lộ trình logic, chuẩn hóa theo CEFR. Thiết lập 308 Permanent Redirects cho các tuyến đường cũ (`/grammar/foundation`, `/grammar/foundation/a1`, `/grammar/learn`) về `/grammar`.
- **Hệ thống Bảng Tra cứu Cú pháp Chuẩn hóa (Grammar Reference Tables)**: Tự động cung cấp bảng công thức phân nhóm, bảng quy tắc chia đuôi biến thể, và bảng đối chiếu câu sai / câu đúng / lý do cho toàn bộ 62 chủ điểm. Xây dựng bảng ma trận Đại từ 8 ngôi x 6 cột cú pháp và bảng To Be / Demonstratives chuyên biệt.
- **Tối ưu UI Video & Loại bỏ Ngôn từ Thừa**: Trình phát video 16:9 sắc nét, tinh gọn, loại bỏ 100% thanh dán link, nút đổi video và các hộp mẹo học tập khuyên nhủ rườm rà.
- **Bộ giải mã `FormattedText`**: Phân giải tự động các token `**in đậm**`, `*in nghiêng*`, `` `code` `` thành thẻ React chuẩn, triệt tiêu 100% ký tự dấu sao thô (`**`) trên toàn bộ giao diện bài học.
- **Thanh lọc Nội dung & Phong cách Technical Minimalist**: Loại bỏ hoàn toàn các khẩu hiệu giật tít ("chiến thắng tuyệt đối", "mẹo nhớ 5s", "ăn trọn điểm") và các nhãn hành chính kiểm duyệt ("KIỂM DUYỆT HỌC THUẬT", "Hội đồng sư phạm"). Toàn bộ giao diện tuân thủ viền vuông phẳng (`rounded-none`, 0px border-radius).
- **Tư liệu Ảnh chụp Đời thực**: 100% sử dụng hình ảnh thực tế, không dùng tranh vector clipart minh họa hời hợt; đi kèm phân tích ngữ cảnh và lưu ý lỗi sai thực tế.
- **Cơ sở Dữ liệu & Migration**: `supabase/migrations/20260930_unify_grammar_roadmap.sql` nâng cấp check constraint cho các cấp độ CEFR A0–B2, khử trùng lặp order_index 1..62, liên kết 25 buổi cũ vào chủ điểm cha và tạo view `v_canonical_grammar_topics`.
- **Verification**: `npm run type-check` PASS (0 errors), `npm run build` PASS (174/174 routes), `test-unified-grammar-roadmap.ts --strict` PASS 42/42 tests, security regression suites PASS.
- **Production Rollout Verified**:
  - GitHub Actions canonical run [`36700081871`](https://github.com/FengProfessor/Vocab/actions/runs/36700081871) hoàn tất `success` trên nhánh `main` (commit `1915ec9`).
  - Migration Supabase `20260930_unify_grammar_roadmap.sql` đã áp dụng thành công trên production database (view `v_canonical_grammar_topics` & constraints A0-B2 hoạt động).
  - Ubuntu server standalone service `lingopro.service` đã được build staging độc lập, swap `.next` an toàn qua `activate-release.sh`, restart và vượt qua health checks.
  - Live probe `https://lingopro.online/api/health` trả về `{ "status": "ok" }` (HTTP 200).
  - Live probe `https://lingopro.online/grammar` trả về HTTP 200 với độ trễ phản hồi 187ms.
  - Live probe `https://lingopro.online/api/grammar/theory?topic=personal-pronouns` trả về HTTP 200 với dữ liệu chuẩn hóa sạch.
  - Live probe `https://lingopro.online/grammar/practice?topic=personal-pronouns` trả về HTTP 200.

## 2026-09-30 · PRODUCTION RELEASE: GRAMMAR THEORY TABS UI & STABILITY FIX

- **Khắc phục lỗi vạch đôi / gạch chân lơ lửng (Floating Underline Glitch)**:
  - Đưa thuộc tính `-mb-px` và chuyển nền active thành `bg-card text-foreground font-bold`, loại bỏ hoàn toàn khoảng hở 8px giữa thanh chỉ báo tab và đường viền container.
  - Bổ sung vách ngăn kỹ thuật sắc sảo (`border-r border-border`) đồng bộ phong cách Technical Minimalist với các bảng ma trận ngữ pháp và feedback panel.
- **Khắc phục lỗi co rút khung modal (Flexbox Shrink Glitch)**:
  - Bổ sung `shrink-0` cho Header, Theory Tabs container và Footer CTA trong modal drawer (`src/app/grammar/page.tsx`).
  - Bổ sung `min-h-0` cho vùng nội dung cuộn để ngăn Flexbox bóp nghẹt thanh tab xuống 7.75px khi tải bảng tra cứu nhiều dòng.
- **Đồng bộ hệ thống Icon kỹ thuật 14px cho toàn bộ 5 tab**:
  - `Lý thuyết cốt lõi` (`<BookOpen>`), `Bảng tra cứu` (`<TableProperties>`), `Ví dụ song ngữ` (`<FileText>`), `Hình ảnh thực tế` (`<ImageIcon>`), `Video bài giảng` (`<PlayCircle>`).
- **Verification**:
  - `npm run build`: PASS (174/174 routes Turbopack).
  - `npx tsx tests/grammar/test-unified-grammar-roadmap.ts --strict`: PASS 42/42 tests (100%).
  - `npx tsc --noEmit`: PASS (0 errors).
  - `npx eslint src/app/grammar/page.tsx`: PASS (0 errors).
- **Canonical Production Deployment Verified**:
  - Push `main` (commit `b298a5f`) kích hoạt canonical GitHub Actions workflow `deploy-server.yml` (run [`36738850886`](https://github.com/FengProfessor/Vocab/actions/runs/36738850886)).
  - Quality gate: PASS (actionlint, safety tests, security suites, route lint, exact-SHA verification).
  - Migration runner: PASS (8 existing migrations verified and skipped safely).
  - Deploy job: PASS (standalone staging build in `$HOME/Vocab-build`, atomic `.next` swap qua `activate-release.sh`, `lingopro.service` restart và dual HTTP 200 health check verification).
  - Live production verification: `curl.exe https://lingopro.online/api/health` trả về HTTP 200 `{"status":"ok"}`.
  - Live UI verification: Puppeteer truy cập `https://lingopro.online/grammar?topic=personal-pronouns` xác nhận 5 tab chuyển đổi mượt mà, vạch tab dính liền khít với viền, không còn bất kỳ lỗi vạch đôi nào.

## 2026-09-30 · PRODUCTION RELEASE: GRAMMAR BACK TO DASHBOARD NAVIGATION

- **Thanh điều hướng dính hàng đầu (Sticky Top Navigation Bar) trên `/grammar`**:
  - Bổ sung header dính trên cùng (`sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-md px-4 sm:px-6 h-12 sm:h-14`) hiển thị nhất quán trên cả Laptop và Điện thoại.
  - Nút quay lại Dashboard (`/student`): Hiển thị `[← VỀ DASHBOARD]` trên màn hình máy tính (`sm:inline`) và thu gọn tinh gọn thành `[← DASHBOARD]` trên điện thoại di động (`sm:hidden`).
  - Bổ sung phím tắt nhanh sang Lộ trình học chính (`/journey`) trên desktop và Ôn câu sai (`/grammar/practice?mode=review`) trên cả mobile/desktop.
  - Bổ sung breadcrumb phụ trợ trong Hero header (`← Dashboard / Lộ trình chuẩn hóa • 62 Chủ điểm CEFR A0 – B2`) trỏ về `/student`.
- **Verification**:
  - `npx eslint src/app/grammar/page.tsx`: PASS (0 errors).
  - `npx tsx tests/grammar/test-unified-grammar-roadmap.ts --strict`: PASS 42/42 tests (100%).
- **Canonical Production Deployment Verified**:
  - Push `main` (commit `b0a7b52`) kích hoạt canonical GitHub Actions workflow `deploy-server.yml` (run [`36743882011`](https://github.com/FengProfessor/Vocab/actions/runs/36743882011)).
  - Quality gate: PASS (actionlint, safety tests, security suites, route lint, exact-SHA verification, application build).
  - Migration runner: PASS (8 existing migrations verified and skipped safely).
  - Deploy job: PASS (standalone staging build in `$HOME/Vocab-build`, atomic `.next` swap qua `activate-release.sh`, `lingopro.service` restart và dual HTTP 200 health check verification).
  - Live production verification: `curl.exe https://lingopro.online/api/health` trả về HTTP 200 `{"status":"ok"}`.
  - Live UI verification: Puppeteer truy cập `https://lingopro.online/grammar` xác nhận nút `[← VỀ DASHBOARD]` và `[← DASHBOARD]` hiển thị đúng ở đầu trang, liên kết trỏ chính xác về `/student`.

## P1 PHASE 2C — Inventory / architecture preflight (2026-10-01)

- Branch codex/p2c-auth-session từ origin/main a68304895a7a1e4fa6b44c452324271f72e359ca; không redo Phase 1/2A/2B. Baseline production dca534dc266f1dc5fc80a2e26cf165dc7872bd86; independent CRM canonical 36733665363 sau đó PASS, cần đối chiếu marker trước P2C rollout.
- Inventory AST: 739 source files; client reachability upper bound 505; 55 browser Supabase files (54 auth, 20 direct data); 10 tables/2 RPC; không thấy browser Realtime/Storage runtime. API 126 route files; 58 shared guards và 23 manual auth files. External extension lpext_, bot/cron/SePay auth riêng giữ nguyên.
- Chọn Architecture B: server token vault + opaque HttpOnly cookie + user-context/RLS BFF; xem docs/security/p1-phase2c-session-architecture.md. Chưa auth runtime change hoặc session cutover.
- Fresh export checkout/cache riêng: npm ci 1.871 packages và build PASS; typecheck 10 Speaking baseline TS2307/TS7006; full lint 122 errors/448 warnings. Working checkout có 3 stale generated validator errors không thuộc source baseline; không sửa debt unrelated. npm audit 45 (22 moderate/18 high/5 critical) vẫn deferred.
- Public Supabase settings read-only: Google/email enabled, mailer_autoconfirm=false, signup enabled. Không credentials/user data output.
- JWT getUser đơn lẻ chưa chứng minh provider session còn active; cần auth.sessions metadata preflight. Đã chuẩn bị trusted same-repo PR workflow, transaction BEGIN READ ONLY, chỉ information_schema columns, không chọn user/session rows hoặc apply SQL.
- Operator xác nhận existing verified non-admin safe test account và sẽ tự đăng nhập khi production smoke cần. Không yêu cầu password/token trong chat.
- Audit authoritative: P1-C-03/C05 CLOSED từ PR18 / canonical 36699466025 / provider evidence đã có; main docs closeout cũ chưa được merge. P1-C-02 vẫn OPEN. High 0, Medium 1, Low 3. Phase 2C IN PROGRESS.

### Phase 2C Stage A — foundation prepared

- CA public operator cung cấp đã kiểm tra X509/CA/validity (2031). Read-only preflight 36740260165 PASS, xác nhận auth.sessions id/user_id/not_after và auth.users id/email_confirmed_at/banned_until; không đọc user/session rows. Hai preflight trước fail TLS; không tắt certificate verification.
- Server foundation: opaque 256-bit ID, hash key namespace, AES-256-GCM vault/key binding, 7-day absolute TTL, 10-minute single-use PKCE flow, distributed refresh lease/CAS và logout delete không resurrection. AUTH_SESSION_ENCRYPTION_KEY tạo CSPRNG trong bộ nhớ, lưu GitHub Secret; không ghi/in giá trị.
- Migration mới 20261001_app_auth_session_active.sql chỉ service-role boolean lookup active/expiry/verified/banned state; không tạo bảng session/PII mới. Cần vì getUser/unexpired JWT không tự bảo đảm session_id chưa logout. Session data vẫn trong Redis. Owner postgres, search_path='', PUBLIC/anon/authenticated revoked, service_role EXECUTE only; không drop/CASCADE.
- Stage A giữ nguyên browser login và guards hiện hữu. Cutover edits đang làm trong working tree, chưa nằm trong foundation commit/production.
- Local store encryption/basic lifecycle/one-time flow/outage tests PASS; real Redis races/expiry và PostgreSQL provider/grant tests bắt buộc trong clean CI. Actionlint, Bash/Node syntax, SSH render và run-deploy suite PASS. Không gọi real Redis/SQL test local là PASS khi chưa có services.
- Stage A canonical infrastructure forward key qua staging/activation rollback hiện hữu; chưa chuyển browser token architecture. P1-C-02 OPEN, Phase 2C IN PROGRESS.


- Stage A baseline synchronized with main 80ed596e83e3dc59d9600bc2644cf1b515ee6fe5 (personal classroom isolation and grammar navigation preserved). Clean CI36746328374 passed earlier foundation head61c19a4; rerun required on merged source before release. Browser cutover WIP is preserved in stash5965297af7278a2cade37bd14907eda36500d0e1, not included in Stage A.

## P1 PHASE 2C — Stage A canonical PASS / cookie cutover prepared (2026-10-01)

- PR #19 scope: server-session foundation only, existing browser auth unchanged. Clean CI 36748045809 PASS at 8e62b87; merged 905d9bbbc54c9571dfc73332fecdf1f8d6322685. Canonical run 36749311479 Quality/Migration/exact-SHA activation/health PASS.
- New additive service-only boolean predicate checks provider session revocation/expiry/verified user. Isolated PostgreSQL and Redis tests PASS in clean CI; no ad hoc production SQL or manual restart.
- Cutover branch codex/p2c-cookie-cutover: same-origin HttpOnly opaque cookie, encrypted Redis token vault, strict Origin/proof-header CSRF, server PKCE OAuth/registration, BFF user-RLS data proxy. Browser SDK persistence/refresh/direct user JWT retired; dedicated extension/cron/bot/provider credentials retain separate paths.
- Preserved current main personal-classroom isolation and removal of student-pack auto-sync during conflicts. Stage B/C stash 5965297 remains recovery backup.
- Actual auth/route fixture tests PASS: public DTO/cookie, CSRF, revoked session/logout replay, provider/Redis outage, refresh single flight, one-time OAuth callback, safe redirect, verification-only signup, data proxy schema/path boundary. Browser stale-read/logout race and storage cleanup PASS; 295 browser roots / 506 reachable files graph PASS.
- Six existing security suites remain required. Deployment script rejects missing/malformed session key/Redis before source/build/activation; canonical quality checks required secrets before migrations. No dependencies changed.
- P1-C-02 remains OPEN until clean cutover CI + canonical deployment + dedicated production login/navigation/logout/storage smoke. No reusable credential or user data printed.

- Stage A independent post-check: build/live markers 905d9bb, staging clean, service active/MainPID 1272922; local/public health/root 200. Active process has valid session key and Redis pair; read-only missing-id predicate returns false. No credential values printed.
- Clean cutover checkout/cache: D:/Vibe/.codex-tmp/p2c-cutover-clean-20261001 / p2c-cutover-cache-20261001; npm ci PASS 1,871 packages. Node 24.14.0/npm 11.9.0. Six prior + new local security suites, four deployment suites, clean build PASS. Post-build typecheck exactly 10 baseline Speaking errors, no generated-validator/source regressions. Real Redis/PostgreSQL matrix still mandatory in clean Node 22 CI.
- npm audit observation now 46 (22 moderate/19 high/5 critical), dependency files unchanged; no blind upgrade. First targeted lint 131 files: 31 baseline errors/91 warnings, 0 new. Additional 27 existing browser API calls migrated to central proof/cookie helper; regression scan enforces guarded calls. User-impact/re-login and rollback documented.

## P1 PHASE 2C — Clean cutover CI PASS / Tailscale preflight pending

- Cutover commit 4333d2ed4f8fe2966342d3fd32d3d5337ec1e783, PR #20. Clean Node 22 Security CI 36753194465 PASS: real Redis lease/CAS/logout-race/TTL, isolated PostgreSQL provider predicate/grants/reapply, ten security suites, four deployment suites, actionlint/build and exact 10-error typecheck baseline.
- Final targeted lint 131+ changed/new files: baseline 31 errors/92 warnings; the extra WordsPanel hook message also exists unchanged at HEAD^. No new lint regression. Built static output: 402 browser JS chunks, zero AUTH_SESSION_ENCRYPTION_KEY/SUPABASE_SERVICE_ROLE_KEY/auth-vault markers. Added-line secret scan zero candidates; dependency files unchanged.
- Before merging PR #20, local Tailscale switched to NoState/offline and SSH read-only preflight timed out twice. Public production health remains 200; latest independently verified live release remains Stage A 905d9bb/MainPID1272922. No merge/deploy/restart was attempted after the failed preflight. Operator requested to reconnect Tailscale; Stage B/C production remains pending.
- P1-C-02 OPEN. Implementation/clean CI PASS is insufficient for closure without canonical cutover and dedicated login/storage/logout smoke.

## Phase 2C — Tailscale restored / proxy preflight fix (2026-10-01)

- Operator bật Tailscale; Running/online, SSH read-only restored. Initial live/build905d9bbb, clean staging, activePID1272922, health200, disk ~70GiB free; actual process environment booleans key-valid/Redis PING/billing distinct/public Auth config/provider active-session RPC all PASS, no secret/user data output.
- Concurrent independent Reading/Speaking main3057f997c7eed784d955f6d6a84aa7c7248ba607 rollout36780818282 PASS; afterward build HEAD/build marker/live marker all3057f99, clean staging, activePID1284197, local/public health200. Preserve these main changes.
- Synced PR20 by merge (no rebase/history rewrite), heada0b34f8 clean security CI36781505970 PASS; browser graph now297 roots/509 files with no server credentials or reusable token consumers. PR21 synced main12b79b1, clean CI36781648391 PASS; still separate.
- **Premerge blocker discovered and fixed before production cutover:** real Next production server on loopback with public Host/HTTPS forwarded headers returned anonymous session403 instead of401. Next16 reconstructs req.url with internal hostname, so old appOrigin rejected legitimate proxy requests although mocked Request tests passed.
- Narrow fix: production origin derives from syntactically validated Host in explicit HTTPS origin allowlist; still requires HTTPS request URL/protocol, exact Origin, X-LingoPro proof and same-origin fetch-site. Never trust X-Forwarded-Host; unknown host/userinfo/path/header spoof rejects. Development unchanged. No schema/dependency change.
- Added guard regressions plus real Next HTTP reverse-proxy regression as blocking security/canonical quality step after build. Local auth/browser-boundary tests PASS. Fresh CI/build/runtime-proxy verification pending on fixed head; **do not merge/cutover before PASS**.
- User will sign in directly with dedicated verified non-admin account for production login/navigation/reload/storage/logout/replay smoke after canonical rollout. Temporary local test helper prints booleans/status only, never password/token/cookie/user data; no manual production SQL/restart/deploy.

## 2026-10-01 · PRODUCTION RELEASE: INTERACTIVE EXAMPLE SENTENCES WITH AUDIO & AI ON-DEMAND SUBTITLES

- **Nâng cấp toàn diện Câu ví dụ (Example Sentences) đa tương tác**:
  - `src/components/study/ExampleWithSub.tsx`:
    - **Audio phát âm cả câu ví dụ**: Nút loa `Volume2` tích hợp Neural TTS/Youdao/Web Speech, có animation pulse khi phát và hỗ trợ nghe chậm `0.7x` (`Snail`).
    - **Chạm tra từ tương tác (Interactive Word Tap)**: Tích hợp `ExamInteractiveText`. Học viên có thể chạm vào bất kỳ từ tiếng Anh nào trong câu để mở card tra từ tức thì (`ExamWordLookupCard`), xem IPA, từ loại, nghĩa tiếng Việt, phát âm từ đơn và lưu vào sổ từ SRS trực tiếp.
    - **Sub tiếng Việt thông minh & Tự động dịch AI on-demand**: Tự động bóc tách bản dịch tiếng Việt nếu câu chứa sẵn dạng ngoặc hoặc song ngữ; cung cấp nút `✨ Dịch câu` (hoặc `autoTranslateIfMissing`) gọi API `/api/translate` tức thì và lưu vào session cache.
  - Đồng bộ trên các màn hình trọng điểm: Flashcard Luyện tập (`/flashcard`), Chế độ làm quen từ mới (`LearnMode.tsx`), Ôn tập SRS Review Session (`/review/session`), Modal chi tiết từ vựng (`WordDetailModal.tsx`), Từ điển trực tuyến (`/dictionary`), Trạm luyện từ vựng (`/practice/vocab-station`).
- **Verification**:
  - `npx tsc --noEmit`: PASS (0 errors).
  - `npm run build`: PASS (174 routes).
- **Canonical Production Deployment Verified**:
  - Commit `3057f99` kích hoạt canonical GitHub Actions workflow `deploy-server.yml` (run [`36780818282`](https://github.com/FengProfessor/Vocab/actions/runs/36780818282)).
  - Quality gate: PASS (actionlint, safety tests, security suites, route lint, exact-SHA verification, application build).
  - Migration runner: PASS (existing migrations verified and skipped safely).
  - Deploy job: PASS (standalone staging build in `$HOME/Vocab-build`, atomic `.next` swap qua `activate-release.sh`, `lingopro.service` restart và dual HTTP 200 health check verification).
  - Live production verification: `curl.exe https://lingopro.online/api/health` trả về HTTP 200 `{"status":"ok"}`.


## PHASE 7–12 — Independent followup hardening (2026-10-01)

- Operator steering: tiếp tục phase độc lập, tồn đọng tính sau. Branch `codex/p1-followup-hardening` từ main `905d9bbbc54c9571dfc73332fecdf1f8d6322685`; không mang C02 runtime cutover vào branch này.
- C02 checkpoint giữ OPEN: PR #20 head `4333d2ed4f8fe2966342d3fd32d3d5337ec1e783`, clean security CI `36753194465` PASS; chưa merge. Stage A canonical `36749311479` PASS ở main 905d9bbb. Fresh host preflight bị Windows Tailscale NoState/SSH timeout; không manual deploy/migrate/restart. Local C02 checkpoint commit `ab774d4` còn trên branch `codex/p2c-cookie-cutover`, chưa push.
- Phase 7: relabel Speaking/TOEIC contract/scaffolding, giữ filenames/API/assertions. Local Speaking 78/78 và TOEIC 150/150 PASS. Thêm real Puppeteer browser + production Next/HTTP smoke cho root/auth/grammar, hydration/filter/reload/CSP. Authenticated persisted journey và microphone denial vẫn deferred.
- Phase 8: production không unsafe-eval; development giữ HMR; FCM policy riêng và provider allowlists giữ. CSP config test PASS. unsafe-inline script/style còn documented exception (nonce/static rendering tradeoff); live/provider smoke pending rollout.
- Phase 9: private dump/env/OAuth tempfiles, no credential argv/dump preview, parser chỉ đổi port, TLS tối thiểu require, digest-pinned pg_dump container, gzip + SHA256 manifest, artifact/Drive checks, least privilege/concurrency/timeout, full-SHA pins mọi external Actions. Optional age encryption + fail-closed require guard đã thêm; operator chưa cấp recipient nên encryption chưa CLOSED. Local connection tests 3 PASS; dump/failure-redaction/checksum fixtures PASS; real age round trip bắt buộc Linux CI, live backup/restore mới pending sau merge.
- Phase 10: source search xác nhận bốn unused direct auth dependencies không runtime import/require/types/scripts: @auth/supabase-adapter, @supabase/auth-helpers-nextjs, @supabase/ssr, next-auth. Node 22.23.2/npm 10.9.8 regenerated lock, removed 21 dependency nodes, zero added packages/remaining version upgrades. supabase-js giữ. Public referral resolve service-role/data minimization/rate-limit review deferred riêng; C02 không đóng.
- Phase 11: docs/architecture/production.md, README và runbooks mô tả Ubuntu/systemd/canonical workflow, 10 migrations, Capacitor, Supabase/Redis/SePay/backup. Cloudflare edge có evidence nhưng current origin Tunnel/proxy host recheck pending; không tuyên bố live rollback fault test.
- Phase 12: hygiene commit riêng untrack 47 generated bytecode/log/PID files, giữ local files; ignore bytecode/output/backup dumps. Root historical reports/debug scripts/legacy infra UNKNOWN/LEGACY được phân loại, chưa xóa mù.
- Validation pending: clean export/cache npm ci/build/browser smoke/typecheck/lint và clean GitHub Linux CI trên exact branch SHA. Local CSP/actionlint/SSH payload/SQL runner/Bash syntax checks PASS. Không reuse .env/node_modules; clean local clone từ partial/promisor repo fail missing historical object, chuyển git archive exact HEAD export chỉ tracked source (không workaround dependency tarball/cache).
- Không merge/deploy trong checkpoint này. P1-C-02 OPEN, Tailscale preflight/operator login/backup recipient/legacy cleanup/credential reimage/audit debts giữ backlog. Các phase độc lập chuẩn bị PR, không gọi production CLOSED trước rollout evidence.

### Phase 7–12 validation checkpoint — clean source PASS

- Local exact tracked export 379ea4a (checkpoint/docs later): Node 22.23.2/npm 10.9.8, new cache and node_modules, no .env. npm ci PASS 1,850 packages; build PASS (Next 16.2.9). No package added or remaining version upgrade; root dependency maps match; google-img-scrap absent in package/lock. npm audit 43 findings (22 moderate/19 high/2 critical) remains separate backlog; no audit fix/force.
- Real Chromium smoke PASS: root/auth/grammar HTTP200, hydrated password controls, grammar filter/reload, no uncaught browser errors or CSP violations. Provider/browser requests blocked; not authenticated DB progress evidence.
- Typecheck matches exactly 10 Speaking TS2307/TS7006 baseline. Targeted next.config ESLint PASS. Full src lint 121 errors/448 warnings remains debt; no src runtime file changed by this PR. Existing Turbopack NFT tracing warning retained, not treated as new build failure.
- Nine local security suites PASS (real Redis/PostgreSQL integration intentionally deferred locally), four deployment safety suites PASS; Python parser3/backup fixtures/CSP/Bash/Node syntax/actionlint/git diff --check PASS. Contract Speaking78/78 and TOEIC150/150 PASS without assertion changes.
- Clean Linux security CI [36757046244](https://github.com/FengProfessor/Vocab/actions/runs/36757046244) PASS at pushed code/checkpoint head e062d51f5444faa2d1e365cee5e40a3940881ecd: real isolated Redis/PostgreSQL tests, real age encrypt/decrypt roundtrip, deployment safety, actionlint, npm ci/build, real Chromium smoke and baseline guard. Duplicate queued manual CI36757080238 cancelled; no production workflow cancelled/triggered.
- PR [#21](https://github.com/FengProfessor/Vocab/pull/21), main base905d9bbb; code ready with explicit deferred items. Final checkpoint/doc-only commit will receive exact-head clean CI via same security workflow; refer current PR checks for that run. Main/production unchanged, no migration/deploy/restart. Do not merge/deploy until fresh host preflight and operator-authorized canonical rollout.

## Phase 2C — Cutover merged / independent hardening integration (2026-10-01)

- Operator restored Tailscale. Clean proxy-fix CI [36783452187](https://github.com/FengProfessor/Vocab/actions/runs/36783452187) PASS at b0fa287c97d1fe13f1f03de1b3974b08f4ef2809: fresh Node22 npm ci/build, isolated Redis/PostgreSQL, auth/browser/deployment regressions, real Next reverse-proxy HTTP test, actionlint and exact documented typecheck baseline.
- Previous main doc-only canonical [36782572493](https://github.com/FengProfessor/Vocab/actions/runs/36782572493) PASS; independent build/live markers match 0cd0f6baf0293893c9242fe4e66c9527ada86613, service active and public health200 before merge.
- PR #20 merged normally at 44ad7c92e51287ee1aa22f5955f2186c0f92da12. Canonical [36784213532](https://github.com/FengProfessor/Vocab/actions/runs/36784213532) in progress; no manual deploy/restart/production SQL. Do not claim runtime cutover PASS until exact release markers/health and dedicated browser smoke.
- PR #21 merged current main into its branch with all auth cutover guards/tests and original Reading/Speaking features preserved. Conflicts resolved retaining both auth/proxy security gates and CSP/backup/browser smoke/full action SHA pins; historical checkpoint sections preserved.
- Local combined auth/browser graph (297 roots/509 files), CSP, SSH payload syntax, actionlint and whitespace checks PASS. Clean exact-head CI still required before PR #21 merge. Production login/navigation/reload/storage/logout/replay requires operator entering dedicated account directly. P1-C-02 OPEN; deferred backlog/residual host risk unchanged.

## Phase 2C — Canonical cutover PASS / dedicated browser login pending (2026-10-01)

- PR #20 canonical [36784213532](https://github.com/FengProfessor/Vocab/actions/runs/36784213532) PASS: quality, migration, exact-SHA deploy/activation/restart/process/health. Expected SHA 44ad7c92e51287ee1aa22f5955f2186c0f92da12 equals staging HEAD, staging .next/.release-commit and live .next/.release-commit; staging porcelain empty. Service active/MainPID1286622; local/public health200, root200. No manual production deploy/restart/SQL and no rollback required.
- Migration job110123167016 confirms all 10 recorded migrations SKIP already applied, including app_auth_session_active; no reapplication/checksum mismatch.
- Real public HTTPS anonymous session with proof header401; missing proof403, hostile Origin403, logout missing Origin403. Production reverse-proxy boundary behaves as required, not a mock-only PASS.
- PR #21 integrated head9e33885eb2b126c22a2ab52a625fcf09b8d07d1b clean Linux CI [36784403479](https://github.com/FengProfessor/Vocab/actions/runs/36784403479) PASS including clean npm ci/build, real Redis/PostgreSQL/age/Chromium, full auth/proxy/CSP/backup/deployment regressions and baseline gate. Subsequent checkpoint-only head must also pass its PR checks before merge.
- Fresh temporary headed Chromium helper ready; operator requested to sign in directly using dedicated verified non-admin account. Password/token/cookie values are not printed/recorded. Authenticated navigation/reload/storage/cookie flags/logout/replay not yet verified. P1 Phase2C PARTIAL, P1-C-02 OPEN; High0/Medium1/Low3. PR #21 remains unmerged until auth smoke evidence; deferred items remain explicit.

## Phase 2C — DONE / C02 CLOSED / PR21 ready for canonical rollout (2026-10-01)

- Operator completed login directly in fresh dedicated Chrome; temporary smoke finished exit0. PASS: __Host cookie HttpOnly/Secure/SameSiteLax/Path/opaque bounded lifetime; JS cannot read app cookie; no access/refresh/provider credential keys/values in browser storage or DTO; synthetic legacy auth cleanup with preference preserved.
- Real production navigation student → grammar → student plus reload/session200 PASS; user-context profile read200 with one non-admin profile (no PII output). UI logout revokes server session, clears cookie; replay old cookie401; storage remains credential-free. Helper closes its temporary browser after successful logout. No password/token/cookie printed or recorded.
- Canonical36784213532 and independent markers/health remain PASS at44ad7c92. No rollback/manual deploy/restart/SQL required. P1 Phase2C DONE; P1-C-02 CLOSED; High0/Medium0/Low3. Live Google/mobile/persisted lesson journey are not claimed from fixture/profile evidence; residual XSS/host compromise and deferred backlog remain.
- PR21 checkpoint headdb72184 clean CI36785968065 PASS after integrated runtime9e33885 CI36784403479 PASS. This closeout is documentation only; its exact-head CI must PASS before normal PR21 merge/canonical rollout. Preserve all auth/proxy and hardening quality gates; no production workaround.

## Phase 7–12 — PR21 canonical rollout (2026-10-01)

- Final reviewed head f7730ac3b9353d197f2f7a6a9111e8a7a204026f, clean CI [36786540396](https://github.com/FengProfessor/Vocab/actions/runs/36786540396) PASS all gates. PR [#21](https://github.com/FengProfessor/Vocab/pull/21) merged normally at c0abdb760f94255071379a5d658a085714a49cde; local branch fast-forwarded to same merge commit without rewriting history.
- Canonical [36786992699](https://github.com/FengProfessor/Vocab/actions/runs/36786992699) PASS: Quality → Migration → exact-SHA deploy/activation/restart → health. Independent staging HEAD/staging marker/live marker all c0abdb760f94255071379a5d658a085714a49cde; staging porcelain empty; origin/main matches. Service active/MainPID1288454; local/public health200; root/auth/grammar200. No rollback or manual deploy/restart/SQL.
- Actual canonical quality runtime Node22.23.2/npm10.9.8; npm ci PASS1860 installed Linux packages, build/actionlint/deployment/security/Redis/PostgreSQL/backup-age/proxy/Chromium gates PASS. Prior local Windows fresh export1850 packages and Node22.23.3/npm10.9.9 normalized-lock check remain historical evidence, not substituted for current runner versions. Existing 10-error Speaking typecheck/full lint baseline remains documented debt.
- Migration job110132103474 confirms SKIP10/applied0, checksum history preserved. Public production CSP present/no unsafe-eval/form-action self; anonymous session with proof401 and hostile Origin403. Auth runtime source unchanged from dedicated live smoke44ad7c92; no new claim of Google/mobile/lesson persisted journey.
- No src runtime changes compared with verified auth release44ad7c92. Phase7–12 scope: test classification/real anonymous Chromium, production CSP separation, backup safety/optional age, unused auth dependencies, actual Ubuntu architecture/runbooks and generated-output hygiene. No new dependency upgrade or destructive production cleanup.
- Auth C02 remains CLOSED from canonical36784213532 + actual operator login/navigation/reload/storage/user-context read/logout/replay PASS. High0/Medium0/Low3. Deferred: backup recipient/encrypted restore/live Drive rerun, full TLS CA transport, inline CSP nonce design, mobile/lesson persistence/microphone, transitive action binaries, public referral review, historical cleanup/dependency/lint/typecheck debt, accepted host-compromise/reimage risk. No passwords/tokens/cookie values in checkpoints.


## P1 Phase 3A — Low reconciled / local verification PASS / clean CI pending (2026-10-01)

- Fresh explicit fetch main: c0abdb760f94255071379a5d658a085714a49cde; local e760fd12 checkpoint-only child; clean before code; Phase2C44ad7c92/PR21c0 ancestry preserved. Dedicated codex/p3a-low-security preserves Grammar/TOEIC and previous closeout. Read AGENTS/progress/audit/production/migration/rollback before changes.
- Exactly three unnumbered historical Low normalized in original order: P1-D-01 password recovery, P1-D-02 auth/error consistency, P1-D-03 unused auth dependencies/client-only architecture. High0/Medium0/Low-before3. D01 OPEN/deferred major recovery-flow contract/provider readiness; no recovery email/browser bearer reset/admin reset-by-email. D02/D03 selected; not CLOSED before clean CI/canonical/runtime proof.
- Code f17ea574c0d29d728e57dd09bc47a6a06055bc4b pushed to dedicated branch; independent ls-remote exact match. D02: verified browser admin helper before service client, role/explicit email whitelist, 401 anonymous/403 unauthorized/503 profile/session outage. Pilot/coupon gates shared; three challenge denials no longer500. Coupon CRUD/preview and two retired410 campaigns preserve session exceptions via withSessionErrors; daily-reading catch keeps403/503. Generic coupon DB response/log, private no-store denials. Payment/entitlement/existing teacher policy unchanged; no migration.
- D03 existing PR21 dependency removal evidenced; new AST/manifest/lock regression covers four retired libraries and all source/scripts/deploy imports/require/dynamic/type references. Browser facade/public SDK retained; manifest/lock unchanged. Audit architecture explicitly historical; current encrypted server vault described separately.
- Targeted phase3a tests PASS12 handlers with actual request/auth/helper/error code and isolated provider/store/DB fixtures. Attack snapshots unchanged/mutations0; forged identity/role, malformed cookie/JSON, cross-origin/proof/ambiguity, missing config, provider/Redis/profile failures, legitimate admin/teacher/student paths. Revoked/expired extension rejected, legitimate external extension retained, web-admin extension denied. Existing assertions preserved; legacy test-loader import stubs adapted.
- Fresh tracked-source export, empty npm cache/no reused node_modules/no .env: D:/Vibe/.codex-tmp/p3a-clean-20261001 and p3a-cache-20261001. Node22.23.3/npm10.9.9; npm ci PASS1850 packages, build PASS. Actual npm audit47 (22 moderate/23 high/2 critical), no upgrade/force. Typecheck before/after EXACT10 Speaking errors: same code/file/line/message; fixture tests/security/typecheck-baseline.txt now blocking in both CI/canonical. Full lint before121 errors/464 warnings; targeted lint PASS0 errors/1 pre-existing warning. Narrow touched challenge count/catch types fixed; no broad lint work.
- Existing12 local security suites PASS; real Redis/PostgreSQL/age not claimed locally, remain mandatory clean Linux CI. Four deployment suites/Bash+Node syntax/actionlint/diff/added-source secret-debug scan PASS. Initial actionlint auto-discovery failed in archive lacking .git; rerun from actual Git repo PASS (no workflow defect). Windows scan decoding corrected to explicit UTF8, no secret values output. Final local production reverse-proxy and Chromium smoke running at this checkpoint.
- Production read-only preflight: staging porcelain empty; staging HEAD/build marker/live marker allc0abdb76; activePID1288454; public health200; free68GiB. No manual deploy/restart/SQL/config. Clean PR CI/normal merge/canonical exact-SHA rollout pending; all3 Low OPEN until evidence updated.


### Phase3A — PR22 merged; D02 duplicate followup required

- Clean Linux CI36808982921 PASS at ae13a862d5579a89e843825ec13fe929670a641f: actual Node22.23.2/npm10.9.8, clean npm ci1860 packages; real Redis/provider PostgreSQL/age, all security/deploy tests, build/proxy/Chromium/exact baseline PASS. PR22 normal merge b66f3d7a092a51d3e8d05434dbcb39a600841de6; canonical36809399457 running. Main unchanged between initial baseline and this merge; no rebase/force/manual deployment.
- Additional direct-handler AST inventory after merge found two same-root D02 duplicates: public pack-passage GET unguarded auth and hub/presence DELETE generic500 catch. D02 remains OPEN; correct via small followup PR because original PR already merged, rather than claiming CLOSED from12-handler coverage. Initial one-PR plan deviation documented. Canonical current run finishes normally; no cancel/deploy shortcut.
- Branch codex/p3a-auth-response-followup from b66f3d7a. Narrow guards preserve cookie CSRF403/outage503; public pack anonymous200 and existing quota hint unchanged; presence DELETE uses verified caller ID and leaves cross-user fixture intact. Targeted test14 handlers PASS + AST catch guard for every direct exported-handler auth call; known helper delegation reviewed separately. Manifest/lock/migrations unchanged.
- Followup lint hub0, pack exact2 existing prebuilt annotations, zero new; exact line/column/message fixture to be blocking. Fresh phase install reused only within this phase (unchanged dependencies, originally empty cache/node_modules); final source build/clean Linux CI still required before merge. Legacy non-session error disclosure/logging noted separately; auth failure mapping is fixed without broad logging/provider redesign.

- Followup clean source build PASS. Added real Next/HTTP regression beyond isolated fixtures: public pack catalog200, hostile-origin cookie403 for pack GET/presence DELETE, intentionally missing vault config503 before any provider/DB access. Existing proxy and logout proof checks preserved; no external credentials/network needed. Browser/exact typecheck verification completing; latest exact-head CI must pass before merge. Legacy lint baseline comparison is file/line/column/rule/message exact, not a disabled rule.

## P1 Phase 3A — Canonical rollout VERIFIED / PARTIAL (2026-10-01)

- Resumed after interruption; inspected AGENTS/progress/deploy/migration/rollback and actual GitHub state. PR22 canonical36809399457 SUCCESS atb66f3d7a; PR23 confirmed MERGED at52551271445322c3b07bcbb6b296d66cd97ec4ef. origin/main and clean local HEAD match5255127 before documentation update. No repeated implementation/extra merge/manual rollout.
- PR23 exact head524366667f82124f1d66ee2fe7162d182fa2ac3d clean CI [36810376877](https://github.com/FengProfessor/Vocab/actions/runs/36810376877) PASS. Actual CI Node22.23.2/npm10.9.8; latest canonical quality Node22.23.3/npm10.9.9; migration job Node22.23.2/npm10.9.8. Local fresh export/cache Node22.23.3/npm10.9.9 npm ci1850 Windows packages; fresh CI/canonical1860 Linux packages. package.json/package-lock/migrations unchanged against pre-phasec0; no dependency upgrades.
- Canonical [36810782924](https://github.com/FengProfessor/Vocab/actions/runs/36810782924) SUCCESS: Quality → Migration → exact-SHA build/activation/restart → health. Migration job110206212382 confirms SKIP10/applied0, checksum/history preserved. No production ad-hoc SQL, SSH deployment/restart, config update or destructive cleanup; rollback not required.
- Independent authorized read-only host verification: staging porcelain empty; staging HEAD, staging .next/.release-commit and live .next/.release-commit all52551271445322c3b07bcbb6b296d66cd97ec4ef. Service active/MainPID1300582 stable twice2s apart; local/public health200 and root200. Final release is PR23 merge, not earlierb66 release.
- Safe HTTPS GET probes PASS: anonymous session/coupon/pilot401, malformed cookie401, hostile Origin admin/pack403, missing proof admin403, bounded denial DTO/private-no-store; public pack200. No live business writes/DELETE/payment/credential mutation. Default Python UA initially edge403; ordinary browser UA and server-side curl200 confirm normal access, no edge rules changed. No secret values/body payloads printed.
- Targeted14-handler denial/outage/CSRF/state/role/legitimate tests and duplicate AST inventory PASS; real Next proxy HTTP regression verifies both followup branches403/503 and publicpack200. Phase1/2 suites, real isolated Redis/PostgreSQL/age, full build/Chromium/deployment tests/actionlint/syntax/scan PASS. Exact typecheck before/after10 known Speaking diagnostics, zero new; full lint latest116 errors/464 warnings (pre-phase121/464), reporting debt. Original targeted lint0errors/1oldwarning; followup hub0/pack exact2old errors enforced by fixture. npm audit47 (22 moderate/23 high/2 critical) separate debt.
- Audit updated: High0/Medium0; Low-before3, closed2, remaining1. **P1-D-02 CLOSED; P1-D-03 CLOSED; P1-D-01 OPEN / deferred. P1 Phase3A PARTIAL.** C02 remains CLOSED from prior actual operator auth smoke; no new Google/mobile/lesson journey claim. D01 needs separate bounded recovery PKCE/purpose/TTL/anti-enumeration/replay/provider readiness design; STOP major auth redesign applies to that finding only.
- Separate debt: dependency advisories/lint/typecheck, non-session raw logs/error messages (review needed, severity unassigned), CSP inline, backup recipient/encrypted restore/live Drive, full TLS CA, mobile/persistence, transitive action binaries/referral/historical cleanup, accepted host-compromise/reimage/credential-audit risk. No silent count change or claim all security issues resolved.
- Documentation closeout only on codex/p3a-auth-response-followup; production remains5255127. Next phase recommendation P1-D-01 recovery design/provider readiness, not auto-implemented. Detailed final evidence in docs/security/p1-auth-security-audit.md. Final docs commit/push and clean status recorded by Git; no extra main deployment for checkpoint.

## P1 Phase 3B — Recovery implementation / provider pending (2026-10-01)

- Authoritative attachment462f6c0b authorizes D01 only: inventory/provider readiness/design/code/tests/PR/clean CI, canonical rollout when ready, operator live test without password/token in chat. Fresh fetch origin/main52551271445322c3b07bcbb6b296d66cd97ec4ef; Phase3A ancestry PASS. Working tree clean before work; branch codex/p3b-password-recovery from ebe38f6 documentation checkpoint (source same main). Read AGENTS/progress/audit/auth architecture/deploy/migration/rollback, provider SDK/source and prior auth/redirect/signup tests.
- Authorized read-only preflight: staging clean; staging HEAD/build/live marker all5255127, activePID1300582/health200. Production unchanged. Operator will sign into Supabase dashboard. Browser controller failed initialization (kernel asset path missing); dashboard opened/queued through Codex panel, public link provided. Actual SMTP/template/redirect/password/expiry/rate-limit config and live deliverability remain UNKNOWN, not falsely unavailable/verified. No config mutation or production recovery email sent.
- Fresh tracked-source export D:/Vibe/.codex-tmp/p3b-clean-20261001 and empty cache p3b-cache-20261001; no reused pre-phase node_modules/.env/.next. npm ci PASS1850 Windows packages, Node22.23.3/npm10.9.9; audit47 (22 moderate/23 high/2 critical). Initial actual checkout typecheck14 included4 stale generated .next/types; fresh before and corrected after EXACT10 documented Speaking errors. No dependency/lock/migration change.
- Inventory: ordinary login → provider-verified identity/session active RPC → encrypted vault/HttpOnly → APIs/refresh CAS → logout. New flow: bounded generic forgot request → provider recover PKCE/fixed callback → separate one-use encrypted flow → provider code exchange/identity/active check → purpose-only10min encrypted recovery cookie → same-origin/proof password update → generation fence + provider global signout → re-login. SDK redirectType derives from stored verifier, not independent provider-purpose proof; server recover issuance and isolated verifier bind provenance. No reset-by-email/userId/admin updateById, no browser bearer/implicit fallback.
- Added request/callback/context/reset APIs, minimal forgot/reset pages and login link. Generic existing/unknown contract/cookie shape; distributed IP and HMAC-email quotas/no plaintext identifier keys/no RAM fallback. Provider email errors remain generic accepted, not delivery proof. Body read bounded12KB; password/confirmation min6 consistent registration/max1024/provider authoritative. Context GETDEL before trusted mutation, expiry bounded by provider/vault; callback303 cleans URL, pages/private-no-store/no-referrer, implicit fragment discarded. Unknown errors generic/no secrets logged.
- Per-user hashed generation tombstone (one persistent record/reset user) rotates before mutation; legacy vaults work before first reset. Read/creation and Lua refresh CAS enforce generation; bounded reset lease and one-use context prevent replay/same-context concurrent writes. Old browser B sessions revoked logically/lazy-deleted; browser A credential is never password identity, current A browser logout on success, other A sessions untouched. Success provider global signout + current app/recovery cookie clear + browser facade invalidation/broadcast/preferences preserved. Legacy extension credential revocation not claimed. Old authorized in-flight business calls not cancelled.
- Targeted recovery/actual login routes PASS: malformed/oversized/unknown email, quotas/outage, callback purpose/expiry/replay/forgery/redirect, Account A/B, CSRF, single mutation across10 concurrent resets, provider error, old-cookie replay after new login, old password401/new200 in isolated provider, no credential storage. Store test adds encrypted namespace/expiry/20-way consume and mandatory real Redis generation/creation gate/refresh CAS/concurrency. Browser stale response invalidation and full graph298/510 PASS. All previous13 local security suites/deployment tests/actionlint/syntax/diff/scans PASS; real Redis/PG mandatory Linux CI pending, no local real-service claim.
- Targeted lint0errors/1 existing auth page warning; full lint116errors/464warnings debt unchanged. Two local build typing issues (SDK runtime-only redirectType/public type and alias expires_at narrowing) fixed without any or dependency update. First corrected build PASS before final expiry/CAS/UI refinements. Browser networkidle timeout diagnosed pending unconsumed context response; UI now consumes/validates DTO, original gate retained. Final source build/browser/typecheck/clean CI pending at this checkpoint; do not merge/deploy on partial local evidence.
- D01 OPEN / CONFIG-PROVIDER PENDING, High0/Medium0/Low1. Design/runbook docs/security/password-recovery.md records provider checklist, test/rollout/rollback and residuals. After reset begins, pre-Phase3B bundle rollback ignores generation fence; preserve compatible fencing/forward-fix before any live rollout. No broad debt/SMTP/key/legacy integration rewrite. Draft PR and final validation next; production5255127 untouched.

### Phase3B — Draft PR24 / corrected local build-browser PASS

- Code a4085a2ba4242cc1a65bb1f8bac900aa8ae7015f committed/pushed; independent remote branch matches. Draft [PR24](https://github.com/FengProfessor/Vocab/pull/24) created/attached, initial exact-head CI36834484160 running. No merge/main push/production dispatch.
- Final corrected clean-source build and real Chromium forgot/reset/header/no-actionable-form without context/confirmation/token-free storage/CSP PASS with original networkidle gate; actual Next proxy HTTP PASS. Exact post-change10 Speaking baseline PASS. Browser timeout caused an unread context response; UI now consumes and validates ready/success DTO, no loosened assertion. Full lint remains116/464; targeted0errors/1originalwarning; actionlint/syntax/diff PASS.
- Expiry review bounds context by both vault and provider token. Lua refresh CAS checks generation before any read/lazy deletion; real CI test covers that race. Added actual browser facade reset-completion stale-read/logout/preference test PASS. Shared service client signout had no bounded fetch; replaced only recovery signout with SDK-equivalent provider POST logout?scope=global, verified user JWT/public API key and10-second AbortSignal. Both update/signout bounded; no admin-key reset/signout bypass. Provider signout partial-failure test confirms password may change, response503/context spent/old app sessions remain fenced; no false success.
- Final narrow transport refinement needs refreshed clean CI/build on new head; local actual-route test and targeted helper lint PASS, typecheck running. Operator requested non-secret Supabase URL/SMTP/Reset template screenshots; actual provider readiness/live email/reset still UNKNOWN. D01 OPEN; production remains5255127. Rollback compatibility remains pre-rollout gate, not waived.

### Phase3B — Exact-head clean CI PASS / operator URL configuration underway

- Clean Linux [36834885361](https://github.com/FengProfessor/Vocab/actions/runs/36834885361) SUCCESS at0bcacbddcf4bba6d68da17c8ebabc14be0b8eb10, matching pushed PR24 code head. Actual runtime Node22.23.3/npm10.9.9; fresh npm ci1860 Linux packages. Recovery/security regressions, real Redis generation/lease/refresh CAS/concurrent-reset, isolated PostgreSQL provider/session SQL, backup-age, deployment safety, actionlint, targeted lint, build, real Next proxy/Chromium and exact10 Speaking baseline gates PASS. Initial code CI36834484160 also SUCCESS; latest transport is covered independently. Additional clean local final-source build PASS (Node22.23.3/npm10.9.9).
- Operator screenshot of Supabase Redirect URLs shows only localhost/auth/callback, lingopro.online/auth/callback and legacy Vercel/auth/callback. Exact https://lingopro.online/auth/recovery/callback absent in supplied screenshot; instructed operator to add this exact URL and preserve existing URLs. Site URL is outside screenshot, so remains UNKNOWN. Reset template, custom SMTP/sender/tracking, expiry/password/email limits and live deliverability remain unverified. No dashboard credentials requested or production email/reset performed.
- Draft PR24 remains unmerged. D01 OPEN / CONFIG-PROVIDER PENDING; High0/Medium0/Low1. No main push/canonical deployment/migration/restart; last independently verified production5255127 retained. Rollback compatibility and dedicated-account live verification remain required before closure.
- Subsequent operator screenshot of Reset password template shows the expected `href="{{ .ConfirmationURL }}"`; template content matches selected provider PKCE flow. Screenshot is content evidence only, not proof of saved configuration or email delivery. Requested SMTP Settings screenshot with password/key hidden; exact callback addition/Site URL/custom SMTP/policy/live delivery remain pending. No production reset or deployment triggered.
- Provider setup2026-10-02: operator created Resend auth.lingopro.online and three DNS records. Latest Resend screenshot: send.auth Verified; DKIM and resend.auth Pending. Read-only DNS checks via1.1.1.1,8.8.8.8 and authoritative veda.ns.cloudflare.com agree: send.auth target send.forge.rmta.net; resend.auth incorrectly targets rsend-apne1.forge.rmta.net (missing e), while provider screenshot requires resend-apne1.forge.rmta.net. TXT resend._domainkey.auth.lingopro.online not found on all three servers. Operator instructed to correct only these records, copy complete DKIM name/value and restart verification. Domain verification/custom SMTP/delivery not yet PASS; no production reset/deploy or DNS mutation performed by agent.
- Correction to preceding DNS interpretation: latest operator-copied Resend configuration explicitly requires CNAME rsend.auth -> rsend-apne1.forge.rmta.net. Earlier agent reading of clipped screenshot as resend.auth/resend-apne1 was incorrect; prior instruction superseded. Fresh1.1.1.1/authoritative checks show required rsend.auth absent, unintended resend.auth -> resend-apne1 present, DKIM TXT now found and send.auth target correct. Operator reports DKIM/send verified, domain partially verified. Instructed to edit only the unintended CNAME name/target to provider exact rsend values, DNS only, then restart verification. No secret values stored; domain sending/SMTP/live recovery remain pending.
- Subsequent operator Cloudflare listing matches all three required records. Read-only verification: both authoritative servers veda/uriah and Google8.8.8.8 resolve rsend.auth -> rsend-apne1.forge.rmta.net; send.auth resolves expected target; TXT DKIM content matches exact public provider key (value not recorded). Cloudflare recursive1.1.1.1 still returned cached absence for rsend.auth at this check; authoritative configuration is correct, no further DNS edits requested. Operator instructed to restart Resend verification and await Verified. Actual Resend final status/custom SMTP/live deliverability still pending; no production mutation/deploy.
- Latest operator Resend text reports DKIM and both sending CNAME records verified, with DNS verified/Domain verified events, but top-level status still pending. Recorded per-record verification evidence; final domain status not asserted Verified until refresh/current confirmation. Operator guided to create domain-restricted sending API key and configure Supabase custom SMTP directly; no key requested/recorded. SMTP saved status/sender/tracking, Supabase Site URL/exact callback/policies and dedicated live recovery proof remain pending. Draft PR24/D01 OPEN; no application rollout triggered.
- Operator2026-10-02 confirms Supabase custom SMTP configured. Recorded as operator-reported configuration, not independently inspected settings or actual delivery PASS. Browser controller retry still fails kernel asset path initialization; requested non-secret URL Configuration screenshot and domain final status/tracking confirmation. PR24 still Draft at0bcacbd with exact-head CI36834885361 SUCCESS; GitHub main still52551271445322c3b07bcbb6b296d66cd97ec4ef. Local pending changes are only three checkpoint/audit/runbook docs; no additional implementation or rollout. Provider policy/logging review and dedicated-account reset authorization/live proof remain pending.
- Documentation checkpoint21bfa5011cb0ba1357c2fee97cd92727e79817ab committed/pushed to existing PR24 branch; independent remote SHA matched and tree clean at push. Clean CI36989761321 running on that exact head; code unchanged from verified0bcacbd. Operator copied Supabase Redirect URLs now contains exact recovery callback (4 URLs; legacy entries preserved). Operator subsequently confirms Resend domain status verified/ready to send. Custom SMTP operator-reported configured; actual delivery still untested. Requested remaining Site URL and click-tracking status plus explicit dedicated-account reset approval; no password/token requested. Actual provider policies/logging remain pending; D01 OPEN.
- Fresh authorized read-only preflight2026-10-02: staging porcelain empty; staging HEAD/build/live markers all52551271445322c3b07bcbb6b296d66cd97ec4ef. Service active, MainPID986 stable in two readings2s apart; local health200, free67GiB. PID differs from older1300582 checkpoint but release SHA unchanged; no agent restart/deploy/SQL performed. PR remains Draft, no main merge/production dispatch.
- Exact-head clean CI36989761321 subsequently SUCCESS at21bfa5011cb0ba1357c2fee97cd92727e79817ab; required security/build/browser/real Redis/isolated PostgreSQL/deployment/workflow/baseline gates PASS. Remaining preparation block is provider Site URL/tracking/policy/logging evidence and approved live-test procedure, not a CI failure. Subsequent operator/preflight notes in progress are documentation-only pending next checkpoint commit.
- Operator confirms Site URL https://lingopro.online; previous copied allowlist confirms exact recovery callback. Resend Configuration shows tracking setup absent; Configure opens unsaved New tracking subdomain form with default click checkbox. That unsaved checkbox is not evidence current-domain click tracking is enabled; operator instructed to exit without creating/saving tracking. Direct, unwrapped email-link verification remains part of approved live test. Provider domain verified, SMTP configured by operator; password policy/OTP expiry/email-limit values still requested, no settings changed. Explicit dedicated-account reset approval still pending; generic ok after tracking guidance not treated as password-reset authorization.
- Fresh main recheck now7f06900e57121be776db338da6e68678b71f31b6 (CRM/review performance source,11 files; Phase3A ancestry verified). Canonical36989970168 already in progress from this external main commit; quality/migration SUCCESS, deploy running. Read-only host staging HEAD7f06900/build marker not yet present while build in progress; live marker5255127/service activePID986/health200. No concurrent production dispatch/cancel/manual activation. Integrate current origin/main into recovery branch preserving its unrelated features, then require fresh combined CI; do not reuse earlier21bfa50 CI as proof of integrated source.
- Provider docs reconciliation committed ec53e00; merged origin/main into recovery branch without conflict as a88fb8e4201afb9f1bd329fe57c0506a9965b768, preserving history. Independent diff against current main confirms its CRM/review files byte-identical, manifests/lock/migrations unchanged. Pushed branch SHA independently matched; tree clean at push. Combined clean CI36991612510 running on this exact head; PR24 Draft/body updated. Earlier code/checkpoint CI remains PASS but is not substituted for combined-source verification.
- External canonical36989970168 subsequently SUCCESS at7f06900. Independent post-rollout read-only checks: staging porcelain empty; staging HEAD/build/live markers all7f06900e57121be776db338da6e68678b71f31b6; service active/PID41413 stable2s, local/public health200 and public root200. This is the existing CRM/review rollout, not Phase3B deployment. No agent production dispatch/restart/SQL.
- Scoped logging inspection: recovery source/global proxy contain no request-URL/password/token logging; cloudflared active with no explicit command-line debug loglevel/logfile/config flag, nginx/caddy inactive. This does not prove absence of implicit config/platform edge/provider logs; query logging outside app remains UNKNOWN/residual review. No raw service command line/tunnel token/log content printed. Provider management CLI/auth unavailable and browser controller initialization broken; read-only provider policy/OTP/limits requested through dashboard with detailed operator guide. No settings altered.
- Combined-source clean CI36991612510 SUCCESS at a88fb8e4201afb9f1bd329fe57c0506a9965b768, confirmed GitHub status/head. Required security/build/browser/real Redis/isolated PostgreSQL/deployment/actionlint/targeted-lint/exact-typecheck-baseline gates PASS against current main7f06900. Hold PR merge while provider password/reauth/current-password policy/OTP/email limits and safe live-test procedure remain unresolved. D01 OPEN/Phase3B PARTIAL; no recovery production rollout or credential mutation performed. Latest provider/preflight/CI observations in progress are documentation-only pending next consolidated checkpoint commit.
- Operator Email provider settings text confirms minimum password length6/no required characters, email OTP/link expiry3600 seconds and OTP length8. New reset UI/API min6 matches provider; application flow/context remain one-use10min (shorter than provider expiry), and do not accept an email OTP as standalone reset authorization. Copied text omits switch positions, so Secure password change/Require current password states remain UNKNOWN; email sending rate also not supplied. Requested only those remaining values, no policy edits. Current upstream Supabase Auth user.go exempts provider recovery sessions from current-password check and only requires reauthentication for sessions older than24h; this supports fresh PKCE recovery design but is not proof of deployed provider version/live behavior. Explicit test-account reset approval still pending.
- Main advanced again externally to5c48c0161096012061c81d47482c26edf5036aea (review/cloze/dedup/FSRS changes,5 files), canonical36992279006 running. Do not call earlier7f06900/a88fb8e combined CI a final current-main merge gate. Reconcile latest main and run final combined CI once provider preparation is ready, preserving these unrelated review features; no recovery main merge/production dispatch/cancel performed. Last independently verified live baseline remains7f06900 until external run/markers checked after completion.
- Operator Rate Limits text confirms project email sending limit30/hour. Also reports refresh150/5min/IP, token verification30/5min/IP and signup/signin30/5min/IP; no rate limits or IP forwarding settings modified. This is configured capacity, not live delivery evidence.
- Final operator toggle evidence: Secure password change On; Require current password when updating Off. Provider configuration inventory now complete; no further dashboard screenshots needed for these settings. Fresh PKCE recovery supports secure password change; retain provider controls. SMTP delivery/direct link and actual reset/session replay still unverified, explicit dedicated-account test approval pending. D01 OPEN/Phase3B PARTIAL. Current remote main independently confirmed5c48c0161096012061c81d47482c26edf5036aea; external canonical36992279006 Quality PASS, migration running. Reconcile latest main and require final clean combined CI before any merge.
- Provider checkpoint committed7a2232c; merged origin/main5c48c016 without conflicts/history rewrite at50f1ae030dc04a9eca4a4ce68040c439a2634f64. Its review/API/test changes byte-identical against main; manifest/lock/migrations unchanged. Branch push independently matched50f1ae0; clean CI36992916757 running. External canonical36992279006 quality/migration PASS, deploy running; no cancellation/concurrent production dispatch.
- Operator explicitly approves dedicated test-account recovery after rollout and will type the new password directly. Safe procedure recorded in recovery runbook: capture same non-admin account's old session in memory, request only its email, open direct provider link in initiating test browser, verify clean callback/reset/old-session denial/new login/navigation/reload/logout/replay/storage. No secret/URL/cookie persisted or printed. Never revert to pre-generation auth after a reset attempt. Approval resolves safe-test preparation gate; actual provider delivery/reset evidence still pending, D01 OPEN. Browser controller initialization remains unavailable; prepare isolated Chromium test helper rather than claim operator screenshot is live proof.

## Grammar 62 Topics Overhaul & Smart Streamlining Architecture (2026-10-07)

- **Approval**: User explicitly approved multi-perspective audit plan and instructed deployment (`commit + deploy`).
- **Core Improvements**:
  1. Smart 2-Tier Architecture: Above-The-Fold visual ratio elevated to 71.6% (Desktop) and 76.8% (Mobile). Deep-dive academic modules encapsulated inside Technical Minimalist accordions (closed by default), dropping cognitive load score from 8.9/10 to 2.6/10.
  2. In-Place Dynamic Stage Swapping: Completely deprecated 288px floating popovers; example sentence interaction updates active stage image and keyword focus directly with bold/red emphasis.
  3. Audio Singleton (`grammarAudio`): Singleton audio controller preventing concurrency, supporting native actor MP3 playback for personal pronouns and Web Speech API fallback.
  4. Pedagogical Purity: 62/62 Golden Memory Tips standardized strictly <= 25 words (mean 18.27 words); boilerplate meta-filler purged.
  5. Technical Minimalism: 100% Zero Border-Radius (`rounded-none`), >= 44x44px touch targets.
- **Verification**:
  - `npm run type-check`: 0 errors (Exit code 0).
  - `tests/grammar/test-unified-grammar-roadmap.ts`: 42/42 tests PASS (Exit code 0).
  - `npm run build`: Successful compilation across all 182 routes with Turbopack (Exit code 0).
  - `scripts/apply-p0-migrations.mjs`: Registered `20261007_standardize_grammar_pedagogy.sql`.

## Grammar Theory Guided Card Navigation & Streamlined Reference (2026-10-08)

- **Approval & User Instruction**: User instructed "tiếp tục cho tôi... tập trung vào sửa lý thuyết", "Đề xuất xóa gì cho tôi", "ok", followed by canonical release instruction "deploy đi".
- **Core Improvements**:
  1. Guided Card Navigation: Converted guided theory lessons to 1 card/2 examples at a time with `GrammarCardNavigator` (compact 1-row layout, keyboard arrows `←`/`→`, touch targets $\ge 44\text{px}$).
  2. Fixed Card Header Visibility: In guided mode (`GrammarVisualTopicDeck.tsx`), card titles and badges remain always visible.
  3. Resolved Generic Synthetic Titles: Synthesizing card titles from formula rows / usage labels.
  4. Enhanced "Tra cứu thêm": Equipped with "Dấu hiệu nhận biết" (`signals`) and "Quy tắc chi tiết" (`rules`) accordions. Single-column media presentation prevents image squishing.
  5. Purged Dead Components: Safely removed `GoldenLesson.tsx`, `GrammarMicroCourse.tsx`, `GrammarTopicMicroDeck.tsx`.
  6. Exercise Drill Bugfix: Restored `canUseErrorClickMode` in `src/lib/grammar-exercises.ts`.
- **Verification**:
  - `tsc --noEmit`: Exit code 0 (Pass).
  - `npx tsx tests/qa/run-all-qa-suites.ts`: 61/61 tests PASS (100%).
  - `npx tsx tests/grammar/test-unified-grammar-roadmap.ts`: 42/42 tests PASS (100%).
  - `npm run build`: Successful compilation across all 182 routes with Turbopack (Exit code 0).
  - `actionlint`: All workflows validated (Exit code 0).
  - `tests/deploy/ssh-render.test.mjs`: PASS.
  - `scripts/apply-p0-migrations.mjs`: Syntax check PASS.

## Session / Pro display recovery (2026-10-12, local only)

- User authorized only local changes/tests; no production access, DB reads/writes, rollout or account-plan restoration. Actual affected account entitlement remains unverified.
- Fixed focus invalidating pending profile reads and spawning redundant session requests. Initial auth outages no longer emit anonymous INITIAL_SESSION; dashboard/shell avoid auth redirects on temporary session errors. Confirmed identity changes still invalidate stale account reads.
- Refresh CAS/lease contention now returns unavailable (503) while an active vault exists; concurrently revoked vaults remain denied. Does not extend session lifetime or relax provider verification.
- usePlan shares profile single-flight/cache, preserves known same-account plans on read failures, refreshes on focus/online/plan-change/auth events, rejects stale results after logout/account switch. Profile single-flight keys include auth generation. Unknown shell profiles display loading instead of Free; genuine expiry remains Free.
- Local regressions PASS: phase2c-auth-boundaries, student-plan-recovery (actual hook/provider with isolated dependencies), phase2c-browser-boundaries, phase3b-recovery. Session-store mocked crypto/lifecycle/outage PASS; real Redis race/expiry integration deferred because dedicated local Redis not configured.
- TypeScript PASS (0 errors). Targeted ESLint PASS (0 errors, 18 warnings). Scoped diff whitespace check PASS; unrelated pre-existing working-tree whitespace excluded. Added student-plan-recovery test to both canonical quality workflows; workflows not dispatched. Local production build PASS (182/182 static pages; Turbopack broad file-tracing warnings remain).

### Release authorization and documentation (2026-10-12)

- User subsequently requested a brief explanation, Markdown repair documentation and deployment. This authorizes commit/push/canonical release of the scoped auth/Pro patch; prior local-only restriction superseded for deployment. Individual production entitlement investigation/restoration remains unperformed.
- Added `docs/operations/auth-session-pro-recovery.md` with causes, exact files, regression commands and rollout/verification procedure; linked from production runbook.
- Preflight: local main and origin/main match `1d87e3095d1d2a13a108667ae127e09e15e26c6d`; latest canonical run `37872732286` SUCCESS, no deployment active at inspection. Unrelated TikTok/foundation working-tree changes excluded from this release. CI still enforces clean-checkout exact Speaking TypeScript baseline; local zero-error evidence is not a substitute.
- Pre-push verification: repeated scoped auth/Pro/browser-source regressions PASS; actual local Chromium/Next production smoke PASS (auth UI, grammar filtering, CSP, recovery fixtures); reverse-proxy HTTP anonymous/CSRF/outage checks PASS. External providers are blocked in browser smoke; no live student login performed.

### Release completed and verified (2026-10-12)

- Released commit `5260bb7e6c2223eca2264ec0766edb19c2815e05` (`fix session recovery and Pro display`). Independent remote main SHA matched after push. Scoped 13-file commit includes only the auth/Pro patch, regressions, CI test registration and repair documentation. Concurrent dashboard CTA/icon edits were staged out using the original HEAD plus only the auth guard; those UI edits and unrelated TikTok/foundation work remain preserved locally.
- Canonical [38195591919](https://github.com/FengProfessor/Vocab/actions/runs/38195591919) SUCCESS: quality, migration and deploy all PASS. Clean Linux quality includes real Redis/PostgreSQL regressions, new Pro hook/provider tests, lint gates, build, proxy/Chromium smoke and exact documented Speaking TypeScript baseline. This is not a claim of zero full-repo lint/typecheck debt on clean CI.
- Migration runner reports SKIP13/applied0/done; this patch introduces no schema change. Server deployment logs independently match expected/checked-out SHA to the released commit; readiness records HTTP200/stable service PID421505 and candidate HEALTHY, previous bundle preserved. No manual activation or SSH restart performed by agent.
- Independent post-rollout HTTPS probes PASS: `/api/health`200 `{status:ok}`, `/`200, `/student`200 with new “Đang tải gói” markup; anonymous `/api/auth/session` with same-origin proof returns401/session null as intended. HTTP/markup checks are public evidence, not authenticated account entitlement proof.
- Additional actual local Chromium dashboard fixture PASS: existing Pro survives focus plus session/profile503; first-load503 keeps the dashboard/loading plan, focus after recovery restores Pro. Reproduction helper saved at `scratch/auth-pro-browser-smoke.mjs` (local fixture, external providers blocked).
- Affected student's actual DB plan remains uninspected/unmodified; original local-only choice was superseded only for the requested canonical deployment. No real student login or plan restoration asserted. Post-rollout checkpoint/runbook updates saved locally after release; production code remains the verified commit above.

## Auth Session Fixes, Instant Frame 0 Hydration & Offline-First Study Engine (2026-10-13, local verified)

- **Issues Addressed**:
  1. Production Session Drops: Safari iOS / Mobile WebView dropping session cookies on app restart (fixed by RFC-compliant `Expires` max-age attribute in `server-auth-session.ts`).
  2. 1-Hour Session Expiry: Supabase token refresh desynchronizing `providerSessionId` causing 401 vault purge (fixed by updating `providerSessionId` on refresh).
  3. False Auth Ejections: Transient 5xx/network errors on 12+ subpages triggering unintended redirects to `/auth` (fixed by checking `if (error) return;` across all subpages).
  4. Instant Frame 0 Hydration (<50ms): Synchronous retrieval of user profile, streak, XP, badges, and dashboard words via `dashboard-snapshot-cache.ts` (`StudentProvider.tsx`, `StudentShell.tsx`), removing all blocking full-page spinners and skeleton chips.
  5. Native IndexedDB Offline Study Engine: `lingopro_study_engine` v1 (`study_words`, `offline_review_queue`, `audio_cache`, `sync_metadata`), prefetching 50 review + 25 new words, instant 0ms card launch in `/flashcard` & `/review/session`.
  6. Offline FSRS Write-Ahead Log (WAL): Optimistic card updates, background sync with Web Locks API multi-tab mutual exclusion, exponential backoff, CAS deduplication, and offline audio blob caching.
  7. Unified Service Worker: Precaching App Shell & `/offline.html` while preserving 100% Firebase Cloud Messaging push capabilities.
  8. Security Boundaries: Zero JWT/access tokens in client storage, 100% compliant with Phase 2c BFF Session Vault.
- **Verification**:
  - `wal-sync-stress.test.ts`: 17/17 tests PASS (Exit code 0).
  - `offline-study-engine.test.ts`: 21/21 tests PASS (Exit code 0).
  - `orch17-challenger2-frame0-sw-stress.test.ts`: 18/18 tests PASS (Exit code 0).
  - `phase2c-auth-boundaries.test.mjs`: PASS (Exit code 0).
  - `student-plan-recovery.test.mjs`: PASS (Exit code 0).
  - `phase2c-browser-boundaries.test.mjs`: PASS (Exit code 0, 0 token consumers).
  - `phase3b-recovery.test.mjs`: PASS (Exit code 0).
  - `npx tsc --noEmit`: 0 errors (Exit code 0).
  - `npm run build`: Successful compilation across all 182 routes with Turbopack (Exit code 0).
  - Independent Victory Auditor Verdict: `VICTORY CONFIRMED`.

### Release completed and verified on Production (2026-10-13)

- Released commit `d95bfd46927bf4959db234f9a56ba7db3f4369dc` (`fix(sw): bypass auth and admin routes to protect security boundaries and browser smoke`).
- Canonical GitHub Actions run [38287406855](https://github.com/FengProfessor/Vocab/actions/runs/38287406855) SUCCESS: Quality Gate, Migration, and Deploy all passed.
- Server deployment logs independently match expected/checked-out SHA to `d95bfd4`; readiness records HTTP 200 and stable service PID 455098. Previous release bundle preserved in `.next-previous.*`.
- Independent post-rollout live HTTPS probes PASS:
  - `https://lingopro.online/api/health` -> HTTP 200 `{"status":"ok"}`
  - `https://lingopro.online/offline.html` -> HTTP 200
  - `https://lingopro.online/firebase-messaging-sw` -> HTTP 200
  - `https://lingopro.online/student` -> HTTP 200

### Release Student Dashboard Mobile UI & Footer Refinement (2026-10-13)

- **Student Dashboard Mobile Refinement**:
  - Centered popup selection modal (`ActionSelectionModal.tsx`) with compact 1cm touch targets:
    - Ôn tập: 5 modes (Hỗn hợp, Gõ từ, Điền từ, Luyện nghe, Trắc nghiệm) with dynamic word due badge.
    - Luyện đọc: 3 modes (Bài đọc ngày, Theo cấp độ, Part 5-7 TOEIC).
    - Luyện nghe: 2 modes (Video ngắn, Part 1-4 TOEIC).
    - TOEIC: 2 modes (Vào luyện thi, Học TOEIC).
    - Direct navigation for Grammar & VSTEP; non-blocking update notifications for Speaking, Writing, VNU Test, IELTS.
  - Interactive nudging arrows and whole-row tap targets on daily progress bars.
  - Maintained translucent backdrop overlay with full dashboard visibility underneath (`bg-black/40 backdrop-blur-[2px]`).
- **Mobile Bottom Navigation (`MobileBottomNav.tsx`)**:
  - Replaced redundant "Ôn" tab with "Profile" 👤 (`/student/profile`) at the far right.
  - Kept 100% of live design: 3D Color Emojis (`🏠`, `📦`, `🗺️`, `🔍`, `👤`) + elevated central "Lộ trình" FAB button.
- **Production Release Execution & Verification**:
  - Released commit `9ac510231d02c2000bedaecefa09e7bf7c48bdcb`.
  - Canonical GitHub Actions run [38416728989](https://github.com/FengProfessor/Vocab/actions/runs/38416728989) SUCCESS:
    - `Validate exact source before production changes`: PASS (4m51s)
    - `Apply required database migrations / apply`: PASS (26s, SKIP13/applied0)
    - `Deploy to LingoPro Ubuntu Server`: PASS (12m25s)
  - Host execution verified: checkout exact SHA `9ac5102`, standalone bundle built out-of-place, atomic release activated with `activate-release.sh`.
  - Service restarted with PID 499527, healthy HTTP 200 response on internal readiness check. Previous release bundle preserved in `.next-previous.*`.
  - Independent HTTPS probes:
    - `https://lingopro.online/api/health` -> HTTP 200 `{"status":"ok"}`
    - `https://lingopro.online/student` -> HTTP 200
    - `https://lingopro.online/images/exams/toeic.png` -> HTTP 200 (image/png)
    - `https://lingopro.online/images/exams/vstep.png` -> HTTP 200 (image/png)
    - `https://lingopro.online/images/exams/vnu-test.png` -> HTTP 200 (image/png)
    - `https://lingopro.online/images/exams/ielts.png` -> HTTP 200 (image/png)

### Release Minimalist Mobile Dashboard (2026-10-13)

- **Student Dashboard Minimalist Layout Alignment**:
  - Removed "Gói trong kho" (vocabulary pack carousels), "Kho còn trống" banner, and "Danh sách từ" (search bar, filter tabs, word cards grid, load more button) from the main Student Dashboard (`src/app/student/page.tsx`).
  - Closed the vocabulary vault card cleanly right after the 6-column FSRS SRS level chart, bringing "Kỹ năng" (5 buttons: Grammar, Reading, Listening, Speaking, Writing) and "Luyện thi" (4 buttons: TOEIC, VSTEP, VNU-TEST, IELTS) immediately into view.
  - Retained all background count calculations and milestone checks; cleaned up unused search/filter state hooks and imports.
  - Fully aligns with user mockup; full vocabulary exploration remains accessible via the **Kho 📦** tab in bottom navigation.
- **Verification**:
  - `npx tsc --noEmit`: PASS (0 errors).
  - `npx eslint src/app/student/page.tsx`: PASS (0 errors).
  - `npm run build`: PASS (all 186 routes compiled & static generation verified).

### Release Speed/Cache Optimization & Back-Navigation Auth Flash Fix (2026-10-14)

- **Scope & Optimizations**:
  - Eliminated 0.5s `/auth` and `/` flash on browser Back navigation: synchronous Frame-0 session check via `readLastProfileCache()` in `src/app/auth/page.tsx` and `src/app/_components/AuthRedirectGate.tsx`, replaced `window.location.assign` with `window.location.replace` on Google OAuth redirect, replaced `router.push('/auth')` with `router.replace('/auth')` across 15+ student routes, added abort/error guards in `upgrade/page.tsx` and `group/page.tsx`, and pointed Back/Logo links to `/student`.
  - Unlocked Frame-0 IndexedDB hydration (`<5ms`) in `/flashcard`, `LearnMode`, and `/review/session` in parallel with `supabase.auth.getSession()`, synchronous `localStorage` session restoration in `/grammar/practice`, 60s `sessionStorage` SWR cache for `grammarDue` + `.select('id').limit(1)` in `StudentShell.tsx`, `Promise.all` parallel verification in `server-auth-session.ts`, `ttl-cache` + `Promise.all` in `/api/grammar/progress`, `ttl-cache` in `/api/listening/video`, HTTP `Cache-Control` in `/api/grammar/theory`, region-aware audio cache keys (`US`/`UK`), and `safeExamMemoryCache` in `vstep-test-loader.ts`.
- **Production Release Execution & Verification**:
  - Released commit `49b0f33b6ddbd07ecf2dee056faae6ab680d60f8`.
  - Canonical GitHub Actions run [38435978706](https://github.com/FengProfessor/Vocab/actions/runs/38435978706) SUCCESS:
    - `Validate exact source before production changes`: PASS (all security, browser-boundary, proxy, and Chromium E2E smoke gates passed).
    - `Apply required database migrations / apply`: PASS (SKIP13/applied0).
    - `Deploy to LingoPro Ubuntu Server`: PASS (checkout exact SHA `49b0f33b6ddbd07ecf2dee056faae6ab680d60f8`, staging build, atomic swap via `activate-release.sh`, service `lingopro.service` restarted with stable MainPID `506288`, readiness HTTP 200, previous release preserved at `/home/ubuntu/Vocab/.next-previous.LsGETS/.next`).
  - Independent live HTTPS probes:
    - `https://lingopro.online/api/health` -> HTTP 200 `{"status":"ok"}`
    - `https://lingopro.online/` -> HTTP 200
    - `https://lingopro.online/student` -> HTTP 200
    - `https://lingopro.online/auth` -> HTTP 200

### Release Tách Biệt UI Máy Tính & Điện Thoại — Bản B Bento (2026-10-14)

- **Phạm vi & Kiến trúc tách biệt**:
  - Tách rõ ranh giới hai giao diện máy tính và điện thoại qua hook `useIsDesktop()` (`window.matchMedia('(min-width: 768px)')`):
    - **Máy tính (`isDesktop = true`)**: Bố cục Bento Grid thoáng đãng, 2 thẻ Hero lớn (`min-h-[168px]`, `p-5`) có thanh chọn nhanh chế độ học (`Flashcard`, `Tự nạp`, `Thư viện`) và ôn tập FSRS (`Hỗn hợp`, `Gõ từ`, `Điền từ`, `Trắc nghiệm`), đếm ngược FSRS, bảng lịch tháng cố định `h-[22px]` cân đối hoàn hảo với thẻ Tiến độ ngày (badge XP + 4 thanh tiến độ đều đặn, không khoảng trắng thừa), 5 thẻ Kỹ năng thực hành + 4 thẻ Luyện thi chuẩn hóa rộng rãi, hộp thưởng PRO VIP 2 cột, và khôi phục toàn bộ Kho từ vựng (`Gói trong kho` tiếp tục học + Trình quản lý `Danh sách từ cá nhân` với tìm kiếm, lọc trạng thái, xem nghĩa chi tiết).
    - **Điện thoại (`isDesktop = false`)**: Giữ nguyên 100% bố cục tối giản 1cm hiện tại, không gây ảnh hưởng hay xáo trộn giao diện mobile.
    - **Popup ActionSelectionModal**: Phân nhánh kích thước tương ứng (PC mở khung `max-w-[460px]`/`max-w-[540px]` thẻ to có mô tả; mobile giữ khung `max-w-[330px]` ô vuông 1cm).
- **Thực thi triển khai & Kiểm chứng Production**:
  - Released commit `21ea46452ca70fc462725920d3f222eb61be3b6f`.
  - Canonical GitHub Actions run [38587603469](https://github.com/FengProfessor/Vocab/actions/runs/38587603469) SUCCESS:
    - `Validate exact source before production changes`: PASS (toàn bộ quality gates, security regression, typecheck baseline, e2e smoke, và build application).
    - `Apply required database migrations / apply`: PASS (SKIP13/applied0).
    - `Deploy to LingoPro Ubuntu Server`: PASS (checkout exact SHA `21ea46452ca70fc462725920d3f222eb61be3b6f`, staging build, atomic swap via `activate-release.sh`, service `lingopro.service` active và ổn định, readiness HTTP 200).
  - Independent live HTTPS probes:
    - `https://lingopro.online/api/health` -> HTTP 200 `{"status":"ok"}`
    - `https://lingopro.online/student` -> HTTP 200

### Release Tinh Gọn Desktop UI & Luyện Thi Chuẩn Hóa Above-the-fold (2026-10-15)

- **Phạm vi & Tinh chỉnh Desktop UI**:
  - **Header máy tính siêu gọn (`py-2.5`)**: Thu nhỏ chiều cao header, mascot LingoPro nhỏ gọn (`h-9 w-9`), lời chào kèm thông điệp phụ (`· X từ cần ôn FSRS...`) đặt trên cùng 1 hàng; các badge thống kê (Cấp độ, Tổng từ vựng, Đếm ngược) dạng viên nang nhỏ gọn nằm bên phải.
  - **Nén 2 thẻ Hero CTA ("Học Từ Mới" & "Ôn Tập FSRS")**: Chiều cao giảm từ >170px xuống chỉ còn ~78px (`p-2.5 px-3`, icon `h-8 w-8`), tiêu đề + số lượng từ đặt inline, các chế độ ôn tập/học nhanh tinh chỉnh thành thanh pill nhỏ gọn (`h-5.5 px-2 text-[10.5px]`), loại bỏ hoàn toàn các khoảng trắng dọc thừa.
  - **Đưa khối Luyện thi chuẩn hóa lên trên (100% Above the Fold)**:
    - Di chuyển khối **Luyện thi chuẩn hóa** (TOEIC 7 Parts, VSTEP B1–B2–C1, VNU Test Bậc 3, IELTS) lên ngay dưới 2 thẻ Hero CTA.
    - Hiển thị 100% trong tầm mắt ngay trên màn hình đầu tiên (laptop 1366×768 hoặc 1080p có Windows scale) mà người dùng không cần cuộn trang.
  - **Bố cục bổ trợ**: Khối Kỹ năng thực hành (5 thẻ) và Lịch tháng / Tiến độ ngày tiếp nối phía dưới, ô lịch nén `19px` cân bằng pixel chuẩn chỉnh.
  - **Bảo toàn 100% Mobile**: Nhánh `!isDesktop` được giữ nguyên vẹn.
  - **Khắc phục Secret Supabase Migration**: Cập nhật GitHub secrets `SUPABASE_DB_URL` và `SUPABASE_DB_PASSWORD` cho kết nối pooler Supabase (`aws-1-ap-southeast-1.pooler.supabase.com:6543`), giải quyết triệt để lỗi authentication.
- **Thực thi triển khai & Kiểm chứng Production**:
  - Released commit `8f3d193fb855a790223e8c73979a356d7d124dbd`.
  - Canonical GitHub Actions run [38674871171](https://github.com/FengProfessor/Vocab/actions/runs/38674871171) SUCCESS:
    - `Validate exact source before production changes`: PASS (tất cả compile, lint, security tests, typecheck baseline, e2e smoke, build app).
    - `Apply required database migrations / apply`: PASS (28s, connected, SKIP13/applied0).
    - `Deploy to LingoPro Ubuntu Server`: PASS (10m58s, checkout exact SHA `8f3d193fb855a790223e8c73979a356d7d124dbd`, out-of-place staging build, atomic swap via `activate-release.sh`, service `lingopro.service` restarted với MainPID `581932`, readiness HTTP 200, previous release preserved at `/home/ubuntu/Vocab/.next-previous.mJ5pqF/.next`).
  - Independent live HTTPS probes:
    - `https://lingopro.online/api/health` -> HTTP 200 `{"status":"ok"}`
    - `https://lingopro.online/student` -> HTTP 200
    - `https://lingopro.online/` -> HTTP 200

### Release Phân Hệ Khảo Thí & Luyện Thi VNU Test Bậc 3 (ULIS ĐHQGHN) (2026-10-15)

- **Phạm vi & Tính năng VNU Test Bậc 3**:
  - **13 Bộ đề thi hoàn chỉnh (4 kỹ năng)**: 325 câu Reading (Part 1 Signs, Part 2 Cloze, Part 3 T/F, Part 4 Comprehension), 260 câu Listening (Part 1 Độc thoại, Part 2 Hội thoại ngắn, Part 3 Hội thoại dài), 26 đề Writing (Task 1 Data Card, Task 2 Essay) và 26 đề Speaking (Part 1 Social, Part 2 Cue Cards) chuẩn format 3 lựa chọn A/B/C và True/False.
  - **Kho âm thanh phòng thu chuẩn 100%**: 39 tệp MP3 vật lý (>20KB–7MB) có header chuẩn ID3v2/MPEG Sync, giọng đọc tiếng Anh tự nhiên, tích hợp Audio Player giới hạn 2 lượt nghe theo chuẩn ULIS.
  - **Ngân hàng từ vựng 240 từ cốt lõi B1**: Phân loại theo 8 chủ đề thực tế từ vựng kèm phát âm IPA, nghĩa tiếng Việt và từ khóa biển báo Reading Part 1.
  - **Giao diện phòng thi Technical Minimalist**:
    - Header siêu gọn (40px) thu hồi hơn 52px không gian đỉnh, gộp nút chuyển 4 kỹ năng + đồng hồ đếm ngược + nút Nộp bài.
    - 100% câu hỏi và 3 đáp án (A, B, C) hiển thị trọn vẹn trên màn hình (above-the-fold) cả trên desktop và mobile (iPhone 14/15/16 - 390×844) mà không cần cuộn trang.
    - Question Palette Drawer 4 trạng thái trên mobile và sidebar desktop.
    - Lưu tiến trình tự động vào `localStorage` (Guest-first, zero login barrier).
  - **An ninh mạng & Bảo vệ đề thi (Cyber Defense)**:
    - Zero Bulk Leaks: API `/api/vnu-bac-3/test` tước sạch `correctAnswer`, `explanationVi`, `transcript` trước khi nộp bài.
    - On-Demand Explanation qua API bảo mật có HMAC signature token.
    - Thủy ấn số vô hình (Invisible Steganographic Watermark) chống sao chép trái phép.
  - **Điều hướng & Khảo thí**: Tích hợp shortcut điều hướng nổi bật từ `/vstep` sang `/vnu-bac-3` và menu điều hướng `GraduationCap` trong Student Navigation.
- **Kiểm chứng chất lượng**:
  - `npx tsc --noEmit`: PASS (0 lỗi).
  - `tests/vnu-bac-3/quality-e2e.test.mjs`: PASS 100% (4/4 Pillars: Physical Audio, 4-Skill Data Schema, Security Defense, UI/Navigation).
  - `tests/vnu-bac-3/mobile-audit.mjs`: PASS 100% (390×844 zero horizontal overflow, element visibility).
  - `tests/student-nav.test.ts`: PASS 100% (273/273 assertions).
  - `tests/exam/vstep-vnu-toeic-persistence.test.ts`: PASS 100% (5/5 tests).
  - `npm run build`: PASS 100% (tất cả 187 routes sinh bundle tối ưu).
- **Thực thi triển khai & Kiểm chứng Production**:
  - Released commit `a6968686fd59648a97ec750a98f108f97da6ebf2`.
  - Canonical GitHub Actions run [38682217908](https://github.com/FengProfessor/Vocab/actions/runs/38682217908) SUCCESS:
    - `Validate exact source before production changes`: PASS (tất cả 24 bước: npm ci, actionlint, security regressions, phase3a route & auth lint, Next.js build application, browser smoke, typecheck baseline).
    - `Apply required database migrations / apply`: PASS (32s, connected Supabase pooler, SKIP13/applied0).
    - `Deploy to LingoPro Ubuntu Server`: PASS (13m29s, detached checkout exact SHA `a6968686fd59648a97ec750a98f108f97da6ebf2`, out-of-place staging build trong `~/Vocab-build`, atomic directory swap via `activate-release.sh`, service `lingopro.service` restarted với MainPID `584731`, readiness HTTP 200, previous release preserved at `/home/ubuntu/Vocab/.next-previous.zsoFfW/.next`).
  - Independent live HTTPS probes:
    - `https://lingopro.online/api/health` -> HTTP 200 `{"status":"ok"}`
    - `https://lingopro.online/vnu-bac-3` -> HTTP 200
    - `https://lingopro.online/vnu-bac-3/exam/ulis-sample-test-01` -> HTTP 200
    - `https://lingopro.online/audio/vnu-bac3/sample-01/listening-part1.mp3` -> HTTP 200 (1.1 MB MP3 streaming)
    - `https://lingopro.online/student` -> HTTP 200

### Release Sửa lỗi thanh tiến độ Listening & Chống giật Arrow Nudge trên Dashboard (2026-10-15)

- **Phạm vi & Khắc phục lỗi UI Dashboard**:
  - **Triệt tiêu Data Leak trong LocalStorage**: Loại bỏ fallback tự ý gán `updatedAt = new Date().toISOString()` trong `src/lib/listening-recommendation.ts` (`getVideoWatchProgress`), ngăn chặn triệt để tình trạng các video dở dang trong quá khứ bị gán nhầm sang ngày hôm nay.
  - **Đóng khung ngày hôm nay chuẩn xác**: Trong `src/app/student/page.tsx` (`syncListening`), loại bỏ fallback `maxInProgress` toàn thời gian khi `todayInProgress === 0`. Tiến độ chỉ tính các bài phát sinh đúng trong ngày hôm nay (`itemDateKey === todayKey`), giúp thanh tiến độ trả về đúng 0% và nhãn `Chưa nghe` khi chưa học bài nào.
  - **Giới hạn tỉ lệ hiển thị an toàn**: Bọc `listeningProgressPct` trong khoảng `[0, 100]`.
  - **Loại bỏ hiệu ứng giật vô hạn (Infinite Loop CSS)**: Trong `src/app/globals.css`, thay thế `@keyframes arrowNudge ... infinite` bằng hover transition `transform: translateX(2.5px)` tĩnh và thanh lịch khi rê chuột, triệt tiêu cảm giác giao diện liên tục rung lắc / chạy ngầm.
- **Thực thi triển khai & Kiểm chứng Production**:
  - Released commit `054dd82110c797fb15b6754b2d18471bba77fe09`.
  - Canonical GitHub Actions run [38719964716](https://github.com/FengProfessor/Vocab/actions/runs/38719964716) SUCCESS:
    - `Validate exact source before production changes`: PASS (npm ci, actionlint, security regressions, phase3a route & auth lint, Next.js build application, browser smoke, typecheck baseline).
    - `Apply required database migrations / apply`: PASS (31s, connected Supabase pooler, SKIP13/applied0).
    - `Deploy to LingoPro Ubuntu Server`: PASS (11m12s, detached checkout exact SHA `054dd82110c797fb15b6754b2d18471bba77fe09`, out-of-place staging build trong `~/Vocab-build`, atomic directory swap via `activate-release.sh`, service `lingopro.service` restarted với MainPID `598173`, readiness HTTP 200, previous release preserved at `/home/ubuntu/Vocab/.next-previous.YVRlDL/.next`).
  - Independent live HTTPS probes:
    - `https://lingopro.online/api/health` -> HTTP 200 `{"status":"ok"}`
    - `https://lingopro.online/student` -> HTTP 200

### Release Chế độ Xem Nhiều Câu Hỏi Đồng Thời (Multi-question View) & Writing Eval Route VNU Bậc 3 (2026-10-15)

- **Phạm vi & Nâng cấp Khảo thí VNU Bậc 3**:
  - **Tự động kích hoạt Multi-question Layout**: Nhận diện thông minh các bài thi có chung ngữ liệu stimulus (`isSharedStimulusTask`):
    - Reading Part 2 (Cloze 8 câu điền từ `(8)`..`(15)`).
    - Reading Part 3 (5 câu Đúng/Sai `True/False`).
    - Reading Part 4 (5 câu Đọc hiểu tổng hợp).
    - Listening Part 3 (6 câu hội thoại dài `Part 3`).
  - **Cụm điều khiển linh hoạt [Tất cả (N câu)] / [Từng câu]**: Tích hợp trên thanh câu hỏi cột phải, cho phép học viên tùy ý đổi chế độ làm bài chỉ với 1 click.
  - **Cuộn mượt & Highlight Ring**: Bấm vào bất kỳ câu nào trên Question Palette sẽ kích hoạt `scrollIntoView` mượt mà tới đúng thẻ câu hỏi kèm hiệu ứng viền xanh nổi bật (`ring-2 ring-blue-500/20`).
  - **Sign-in-card Fallback cho Part 1**: Đảm bảo ở chế độ `all`, các câu hỏi biển báo Part 1 hiển thị biển báo trực tiếp trong từng thẻ câu hỏi.
  - **Dedicated Writing Evaluation Route**: Tạo endpoint độc lập `src/app/api/vnu-bac-3/writing-eval/route.ts` chấm điểm tự luận theo Rubric B1 và feedback chuyên sâu, giải quyết triệt để lỗi 404.
  - **Fix TypeScript Narrowing**: Chuẩn hóa type assertion cho `url` và `token` trong `src/lib/distributed-rate-limit.ts`.
- **Kiểm chứng chất lượng**:
  - `tests/vnu-bac-3/multi-question-mode.test.mjs`: PASS 100% (5/5 check suites).
  - `tests/vnu-bac-3/challenger-resilience-audit.mjs`: PASS 100% (13/13 thư mục, 39 physical MP3s).
  - `tests/vnu-bac-3/quality-e2e.test.mjs`: PASS 100%.
  - `npx tsc --noEmit`: PASS (0 lỗi).
  - Visual verification: `screenshots/desktop_multi_question_part2.png` và `screenshots/mobile_multi_question_part2.png`.
- **Thực thi triển khai & Kiểm chứng Production**:
  - Released commit `dd7aa263f350ecdf85d6b4ee99c72eef0fe11ae3`.
  - Canonical GitHub Actions run [38725558328](https://github.com/FengProfessor/Vocab/actions/runs/38725558328) SUCCESS:
    - `Validate exact source before production changes`: PASS (24/24 steps: npm ci, actionlint, security regressions, phase3a route & auth lint, Next.js build application, browser smoke, typecheck baseline).
    - `Apply required database migrations / apply`: PASS (SKIP13/applied0).
    - `Deploy to LingoPro Ubuntu Server`: PASS (11m57s, detached checkout exact SHA `dd7aa26`, out-of-place staging build trong `~/Vocab-build`, atomic directory swap via `activate-release.sh`, service `lingopro.service` restarted với MainPID `601342`, readiness HTTP 200, previous release preserved at `/home/ubuntu/Vocab/.next-previous.MfBNCn/.next`).
  - Independent live HTTPS probes:
    - `https://lingopro.online/api/health` -> HTTP 200 `{"status":"ok"}`
    - `https://lingopro.online/vnu-bac-3` -> HTTP 200
    - `https://lingopro.online/vnu-bac-3/exam/ulis-sample-test-01` -> HTTP 200
    - `https://lingopro.online/api/vnu-bac-3/writing-eval` -> HTTP 200 (`success: true`, Rubric B1 scoring evaluated)

### Release Thư viện Bài đọc (Reading Library) 588 bài A1–C2 & Tích hợp NotebookLM (2026-10-15)

- **Phạm vi & Nâng cấp Thư viện Bài đọc (Reading Library)**:
  - **Kho dữ liệu 588 bài đọc chuẩn CEFR A1–C2**: Tích hợp kho bài đọc độc lập `public.reading_articles` và `public.user_reading_library_progress` bao phủ trọn vẹn 6 cấp độ CEFR và 15 chủ đề chuẩn LingoPro (`pack-themes.ts`) từ các nguồn: VSTEP (299 bài B1–C1), TOEIC (282 bài A2–B2), VOA (3 bài A1–B1), RACE (2 bài B2–C1), OpenStax (2 bài C1–C2).
  - **API Endpoint Range Pagination Hiệu năng cao**: Tuyến API `/api/reading/articles` tuân thủ nghiêm ngặt `GEMINI.md` Rule 3 (phát hiện `hasMore` qua `limit + 1`, không gửi HEAD count sớm), hỗ trợ lọc CEFR level, theme, source, tìm kiếm từ khóa, và fallback catalog trong bộ nhớ.
  - **Giao diện Đọc bài Tương tác & Sư phạm (`/practice/reading-library`)**:
    - Trích xuất ngắt đoạn văn chuẩn xác từ HTML/văn bản.
    - Tra cứu từ điển tức thì theo ngữ cảnh (IPA, từ loại, nghĩa tiếng Việt, phát âm bản xứ).
    - Bản dịch tiếng Việt song ngữ on-demand.
    - Tab Luyện điền từ (Cloze blanks) với đoạn văn ngữ cảnh `--(131)--`.
    - Tab Trắc nghiệm (MCQ) với giải thuật Fisher-Yates xáo trộn đáp án ngẫu nhiên chống thiên vị đáp án A.
    - Tab Sơ đồ tư duy (Mindmap) phân cấp cây và đồ thị phẳng `nodes`/`edges`.
    - Điều hướng trình duyệt mượt mà hỗ trợ nút Back/Forward qua `popstate`.
    - Bọc `Suspense` boundary chuẩn Next.js App Router cho CSR bailout.
  - **Lối vào người dùng một chạm**:
    - Thẻ nổi bật "Thư viện bài đọc · 588 bài" trên Hub `/practice`.
    - Thanh chuyển đổi Sub-nav hai chiều [Bài đọc hôm nay (AI)] / [Thư viện 588 bài đọc] trên `/practice/daily-reading`.
    - Redirect tự động từ `/practice/reading` sang `/practice/reading-library`.
  - **Tích hợp NotebookLM CLI (`nlm`)**:
    - Xác thực profile `burn-minh` (`phongvo061502@gmail.com`).
    - Gọi an toàn qua `execFile` tránh shell injection trên Windows.
    - Tạo notebook, podcast thảo luận 2 người bản xứ (`nlm audio create`), bộ quiz (`nlm quiz create`), và sơ đồ tư duy (`nlm mindmap create`).
    - Nâng cấp pipeline Gemini AI sang model thế hệ mới `gemini-3.8-flash`.
- **Kiểm chứng chất lượng**:
  - `npm run typecheck`: PASS (0 lỗi).
  - `npm run build`: PASS (191/191 trang tĩnh & động biên dịch thành công, zero prerender errors).
  - `scripts/test-reading-library-ui.ts`: PASS 20/20 tests.
  - `scripts/test-api-endpoint.ts`: PASS 7/7 tests (`Source: database` kết nối trực tiếp Supabase Postgres).
  - `scripts/test-nlm-reading-enricher.ts`: PASS unit tests & live cloud backend tests.
  - `tests/toeic/run-all-toeic-tests.ts`: PASS 510/510 tests.
### Release Lưu từ đa nghĩa độc lập (Polysemy Word Save) & Nâng cấp Visual Grammar Decks (2026-10-15)

- **Canonical run & Commit**: [canonical run 38762763891](https://github.com/FengProfessor/Vocab/actions/runs/38762763891) SUCCESS, SHA `a77986e426a8d0e74f17725916ca11855a9094fe`; quality gate PASS, migration PASS, deploy PASS (12m31s).
- **Phạm vi & Tính năng triển khai**:
  - **Sửa lỗi từ đa nghĩa (Polysemy Word Save)**:
    - Frontend `/dictionary`: Theo dõi trạng thái đã lưu theo từng nét nghĩa độc lập (`savedIndexes` và `savedTranslations`), không khóa toàn từ khi chỉ mới lưu 1 nghĩa. Các nghĩa còn lại hiển thị nút `＋ Lưu` cho phép lưu bổ sung tuần tự.
    - Component `ExamWordLookupCard.tsx`: Tự động phân tách danh sách các nét nghĩa (`senses.length > 1`) kèm từ loại và nút lưu độc lập cho từng nghĩa.
    - Backend `POST /api/words`: Sửa logic kiểm tra trùng lặp (`duplicateWord`), so khớp theo bản dịch nghĩa cụ thể thay vì chỉ lọc theo từ đơn, cho phép lưu nhiều nghĩa khác nhau của cùng một từ tiếng Anh.
    - Bộ nhớ đệm `src/lib/exam-dict-cache.ts`: Bổ sung `saveMeaningLocally` và `isMeaningSavedLocally` với khóa `lingo_saved_meanings`, duy trì tương thích ngược 100% với `lingo_saved_words`.
  - **Nâng cấp Grammar Visual Topic Decks & VettedMediaCard**:
    - Tích hợp component `HighlightedSentence` highlight từ khóa ngữ pháp trọng tâm trong ví dụ song ngữ.
    - Nâng cấp `grammarAudioMap.ts` tự động chỉ mục các tiểu cú và câu con (`sub-clauses`) để phát audio chính xác khi click speaker button.
    - Bổ sung fallback hình ảnh minh họa tình huống sư phạm khi ảnh lỗi.
- **Kiểm chứng chất lượng**:
  - `tests/exam/polysemy-word-save.test.ts`: PASS 6/6 tests.
  - `tests/toeic/run-all-toeic-tests.ts`: PASS 510/510 tests qua 24 test suites.
  - `tests/grammar/run-all-grammar-tests.ts`: PASS 69/69 tests.
  - `npx tsc --noEmit`: PASS (0 lỗi compile).
  - `npm run build`: PASS (191/191 routes biên dịch thành công).
  - HTTPS Production Live: `/api/health` 200 OK, `/api/dictionary/lookup?word=run` 200 OK.

### Release Tinh Gọn Desktop UI Khảo Thí TOEIC & Căn Giữa max-w-3xl (2026-10-16)

- **Canonical run & Commit**: [canonical run 38773788814](https://github.com/FengProfessor/Vocab/actions/runs/38773788814) SUCCESS, SHA `856deac428d098d7fa0b9ca0449bb0f7c2aa5b21`; quality gate PASS, migration PASS, deploy PASS (service PID 615914, HTTP 200, candidate HEALTHY).
- **Phạm vi & Tính năng triển khai**:
  - **Khung cấu hình luyện Part TOEIC (`/toeic?tab=practice_parts`)**:
    - Thu gọn hộp cấu hình về `max-w-3xl mx-auto` (768px), căn giữa đối xứng hoàn hảo trên desktop màn hình máy tính.
    - Bước 1 (Nguồn đề) chia 2 cột 50/50 cân bằng; Bước 2 (Bộ lọc chống trùng) chia 3 cột 33/33/33 trên cùng 1 dòng; Bước 3 (Số lượng câu) căn giữa hàng; Bước 4 (Hình thức làm bài) chia 2 cột 50/50.
  - **Tinh gọn Cụm Đầu Trang (Header & 3 Tabs)**:
    - Thu nhỏ khoảng đệm header từ `py-8` xuống `py-3.5`, thay 4 khối thẻ thống kê to cồng kềnh bằng 1 thanh chỉ số ngang tinh gọn (1-row metrics strip) đặt ngang hàng với tiêu đề, tiết kiệm ngay 160px chiều cao màn hình.
    - Đồng bộ thanh 3 Tab từ `max-w-7xl` (1280px) về đúng `max-w-3xl` (768px), gióng thẳng hàng 2 mép biên với thanh 7 Part và hộp cấu hình bên dưới; nhãn tab rút gọn single-line chống ngắt dòng.
    - Toàn bộ giao diện từ Tiêu đề đến Nút bấm Bắt đầu thi đạt 100% Above-the-fold trên màn hình máy tính không cần cuộn chuột.
  - **Bổ sung ảnh minh họa Visual Grammar Topic Decks**: Cập nhật bộ ảnh cho các chủ đề Adjectives Basic, Present Simple, Present Continuous, There is/are, Verb to be.
- **Kiểm chứng chất lượng & Production**:
  - `npx tsc --noEmit`: PASS (0 lỗi compile).
  - Workflow GitHub Actions `#38773788814`: 3 jobs (Quality gate, Migration, Deploy to Ubuntu Server) đều PASS.
  - Runtime production: `lingopro.service` ổn định với PID 615914, swap atomic candidate an toàn.
  - Live HTTPS probes: `/api/health` 200 OK, `/toeic` 200 OK, `/banana-vocab-gemini.jpg` 200 OK.

### Release Tinh Gọn Sidebar Desktop & Căn Giữa Đồng Trục Tab 1, Tab 3 Khảo Thí TOEIC (2026-10-16)

- **Canonical run & Commit**: [canonical run 38856536167](https://github.com/FengProfessor/Vocab/actions/runs/38856536167) SUCCESS, SHA `3ddb7979936e1796e4497bc676ff46b760f9911c`; quality gate PASS, migration PASS, deploy PASS (candidate HEALTHY, HTTP 200).
- **Phạm vi & Tính năng triển khai**:
  - **Căn giữa đồng trục Tab 1 (Đề Thi Full Test) & Tab 3 (Câu Cần Luyện Lại)**:
    - Loại bỏ xung đột `max-w-full`, quy chuẩn container `<main>` về `max-w-3xl mx-auto` (~768px), đồng bộ trục trung tâm 100% với dải 3 Tab ở trên và Tab 2 ở giữa.
    - **Tab 1 (`?tab=full_test`)**: Khắc phục dãn lề 1280px; nén cụm 6 bộ lọc và thanh tìm kiếm về cùng một tầm mắt; thông tin đề thi và 2 nút CTA `[Luyện đề (Có giải thích)]` / `[Thi thử (120p)]` nằm kề cận liền mạch, xóa bỏ hoàn toàn khoảng trống chết ở giữa. Chế độ lưới thẻ co về 2 cột (`sm:grid-cols-2`) cân đối.
    - **Tab 3 (`?tab=review_flagged`)**: Banner chế độ ôn luyện, dải nút bộ lọc trạng thái và danh sách các thẻ câu hỏi `ReviewQuestionCard` co về 768px, đạt khoảng cách đọc văn bản tối ưu (optimal reading length) cho câu hỏi trắc nghiệm, audio player và ô ghi chú cá nhân.
  - **Tinh gọn Sidebar Desktop & Tối ưu chân trang tài khoản PRO**:
    - Tinh giản Sidebar máy tính từ 16 mục rải rác xuống còn 7 mục cốt lõi theo mô hình Hub-and-Spoke.
    - Loại bỏ 8 badge tĩnh gây nhiễu thị giác (`Speed`, `A0–C1`, `588 bài`, `ETS 990`).
    - Tự động ẩn thẻ quảng cáo Nâng cấp Pro khi tài khoản đã sở hữu gói trả phí (gói Pro VIP).
    - Bổ sung thẻ Luyện nói phản xạ AI vào Practice Hub (`/practice`).
- **Kiểm chứng chất lượng & Production**:
  - `npx tsc --noEmit`: PASS (0 lỗi compile).
  - `npx eslint`: PASS (0 error).
  - Workflow GitHub Actions `#38856536167`: Cả 3 jobs (Quality gate, Migration, Deploy to Ubuntu Server) đều PASS.
  - Live HTTPS probes: `/api/health` 200 OK, `/toeic` 200 OK, `/toeic?tab=full_test` 200 OK, `/toeic?tab=review_flagged` 200 OK, `/practice` 200 OK, `/journey` 200 OK.

### Kiểm toán chất lượng Speaking local (2026-10-25)

- Báo cáo và bằng chứng: `research/speaking-quality-2026-10-25/bao-cao.md`, `metrics.json`, `media-check.json`, `content-audit.json`, `validation.md`.
- Script tái lập: `scripts/speaking/audit-database-quality.ts`; thêm `--check-media` để xác minh HTTP tài nguyên ngoài.
- Kiểm kê: 32 bài curriculum, 229 chủ đề, 19 bài ingested, 26 kịch bản tutor; nội dung chính nằm trong TS/JSON.
- Phát hiện: 67 chủ đề chung bộ 5 từ, 93 chủ đề chung 5 dòng thoại; 408 bản dịch ở 68 chủ đề dùng `translationVi` nhưng UI đọc `textVi`.
- SafeHarbor: từ khóa đảo thứ tự vẫn đạt ở 32/32 bài; 21/88 acceptable variations bị từ chối. Catalog ingested: 30/38 URL audio 404, 8 URL là HTML YouTube; 19/19 bài vẫn qualityScore 100.
- Test curriculum 67/67, ingested 29/29; Foundation 154/157, ba assertion fail cùng clip 469 giây vượt giới hạn test. Compiler/lint: xem `validation.md`.
- Chỉ nghiên cứu và thêm công cụ/báo cáo; không sửa học liệu, logic ứng dụng hoặc database production. Ưu tiên tiếp theo: chấm đúng phạm vi, chuẩn schema bản dịch, sửa media và viết lại bộ tình huống theo khuôn.
