> Áp dụng khi sửa hạ tầng production của Vocab. Mục đích: một luồng deploy có thể kiểm chứng và bàn giao.

# Quy tắc vận hành production

## Khởi đầu bắt buộc

Trước khi sửa production: đọc `AGENTS.md`, `progress.md`, `docs/operations/production-deploy.md`, `docs/operations/database-migrations.md`, `docs/operations/rollback.md`, `docs/operations/performance-troubleshooting.md`; sau đó xem workflow/script hiện tại và chạy `git status`. Không dựa riêng vào hội thoại cũ.

Thứ tự nguồn sự thật khi có mâu thuẫn: workflow đang chạy → script deploy → `AGENTS.md` → `docs/operations/` → `progress.md` → tài liệu cũ. Khi thấy lệch, sửa tài liệu và mã liên quan trước khi tuyên bố hoàn tất.

## Luồng duy nhất

Push `main` hoặc dispatch trên `main` → quality gate → migration → checkout đúng event SHA và build standalone bundle trên GitHub runner (chỉ nạp `NEXT_PUBLIC_*` công khai từ env đang chạy của host, giải nén và kiểm tra SHA tại `$HOME/Vocab-build` qua `PREBUILT_BUNDLE` để tránh tràn RAM trên host) → đồng bộ/cache media TOEIC nhị phân bất biến từ `deploy/toeic-media-manifest.tsv` vào `$HOME/Vocab-media/toeic` (xác minh SHA-256 + chặn path traversal, hardlink 0 byte thừa vào `.next/standalone/public/{audio,images}/toeic`) → `activate-release.sh` (giữ tối đa 2 `.next-previous.*` gần nhất) → restart `lingopro.service` → process và HTTP health check → thành công. Migration lỗi phải chặn deploy. Production SQL chỉ qua workflow chuẩn, trừ khi được ủy quyền rõ ràng để xử lý sự cố.

Chỉ một controller được phép triển khai production: workflow chuẩn. Truy cập SSH production, trigger deploy, migration, restart hoặc vô hiệu hóa automation trên host cần operator cho phép rõ ràng. Kiểm tra read-only trên host cũng cần quyền truy cập được cấp.

## Lệnh tắt của người dùng

| Lệnh | Ý nghĩa |
|---|---|
| `commit đi` | Commit thay đổi hiện tại; không push. |
| `push đi` | Commit nếu cần rồi push branch hiện tại; không merge `main`. |
| `deploy đi` | Commit, push và release production qua canonical workflow của repo; không deploy thủ công. |
| `lên production` | Giống `deploy đi`. |

Với mọi deploy, tuân thủ workflow chuẩn và các preflight/điểm dừng trong repo. Không SSH deploy thủ công, `git pull`, dùng PM2 hoặc đi vòng CI, migration, health check.

## NEVER

- Không deploy production bằng `git pull`, `origin/main`, Docker/PM2 script cũ, hoặc webhook tự pull không qua quality/migration.
- Không swap `.next` hay restart thủ công để đi vòng `activate-release.sh`.
- Không gọi rollback thành công là deploy thành công. Restart, process hoặc readiness lỗi thì job phải FAIL.
- Không triển khai hay dùng đường production khác trước khi cập nhật workflow GitHub Actions chuẩn, script deploy, `AGENTS.md` và tài liệu operations.
- Không tuyên bố đã kiểm chứng production nếu chưa thực sự chạy trên production.

Các lệnh và điều kiện thực tế: xem `docs/operations/production-deploy.md`, `database-migrations.md`, `rollback.md`, `performance-troubleshooting.md`. `progress.md` chỉ là checkpoint.

---

# Quy trình đa tác tử (4 vai trò cuốn chiếu)

> Áp dụng cho mọi tác vụ sửa lỗi, tối ưu hoặc phát triển tính năng (trên Antigravity, Gemini web/CLI, Codex, Claude hay agent GitHub). Mục tiêu: làm nhanh nhờ song song hóa, đi thẳng vào nguyên nhân gốc, **không lan man và không ảnh hưởng code khác**.

## Khi nào gọi subagent & cách chạy trên mọi nền tảng (kể cả Web)

- **Ưu tiên gọi subagent** khi tác vụ chạm **≥ 3 file**, liên quan đa tầng (FE/BE/DB/Ops), điều tra sự cố production, hoặc có ≥ 2 đầu việc độc lập. Việc vặt 1–2 file rõ ràng thì làm thẳng + chạy test mục tiêu ngay để tránh overhead.
- **Tương thích IDE & Web (tool-agnostic):** Luôn dùng **cơ chế gọi subagent native** của nền tảng đang chạy (Antigravity `invoke_subagent`/`define_subagent`, subagent/agent/task tool của Gemini web/CLI, Codex/Claude Task tool, hoặc `@role` nếu môi trường hỗ trợ). Không phụ thuộc tên tool riêng lẻ.
- **Fan-out điều tra song song:** Khi cần đọc nhiều nguồn độc lập (code, git/CI, DB logs, web live), mở subagent đọc song song ngay lượt đầu thay vì đi tuần tự.
- **Fallback khi nền tảng web không hỗ trợ tạo subagent:** Vẫn chạy đúng **4 vai trò cuốn chiếu theo từng lô nhỏ** trong cùng phiên (Chốt Scope → Sửa lô 1 → Rà cuốn chiếu lô 1 → Test lô 1 → rồi mới sang lô 2), không làm dồn một mạch tới cuối mới kiểm tra.

## 4 vai trò chuẩn

| Vai trò | Quyền | Nhiệm vụ cốt lõi |
|---|---|---|
| **1. Điều phối (`Coordinator`)** | Phiên chính | Xác minh nguyên nhân gốc bằng bằng chứng (log/query/repro), chốt **Scope Lock** (file được sửa & file cấm đụng) và tiêu chí xong trước khi sửa; tách việc, cấp brief tự chứa cho subagent; tích hợp cuối, kiểm tra `git diff --stat` và báo cáo ngắn gọn. |
| **2. Người làm (`Builder`)** | Ghi file (1 writer/file) | Chỉ sửa đúng file trong **Scope Lock** với diff tối thiểu; **cấm** tiện tay refactor, format lại hay sửa code ngoài phạm vi. Xong từng lô nhỏ (1 route/component/migration) thì bàn giao ngay để cuốn chiếu & test chạy nối đuôi. Nếu chạy nhiều `Builder` song song, tập file sở hữu phải hoàn toàn tách biệt. |
| **3. Người cuốn chiếu (`Rolling Reviewer`)** | Chỉ đọc (`read-only`) | Chạy **ngay sau từng lô của `Builder`** (song song khi `Builder` làm lô tiếp) để soi 4 điểm: (a) `git diff --name-only` không vượt Scope Lock; (b) code, schema/migration và tài liệu (`docs/operations/`, `progress.md`) khớp 100%; (c) bảo mật & edge-case (giữ auth boundary, `allowShortCache` chỉ ở `GET` đọc, kiểm tra HTTP status, không nuốt lỗi im lặng); (d) không gây tác dụng phụ lên module/route khác. Trả danh sách `Blocker` / `Fix-now` để vá ngay. |
| **4. Người test (`Verifier`)** | Độc lập + chạy lệnh kiểm chứng | Chạy kiểm chứng mục tiêu ngay sau từng lô và trước khi chốt (tránh vòng lặp push → chờ CI ~10 phút → fail): `npx eslint <changed-files>`, `npm run typecheck` (đối chiếu `tests/security/typecheck-baseline.txt`), `bash -n` / `node --check` với script/ops, test liên quan (`tests/security/*.test.mjs`, `tests/deploy/*.test.sh`), và browser/smoke (`npm run test:e2e:smoke` hoặc kiểm tra desktop + mobile thật khi đụng UI). Chỉ báo `PASS` khi đã chạy thật và có kết quả thực tế. |

## Khuôn brief bắt buộc khi gọi subagent

Subagent không có ngữ cảnh hội thoại cũ; mọi lời gọi subagent phải tự chứa đủ 5 dòng sau:

1. **Vai trò:** `Builder` / `Rolling Reviewer` / `Verifier` / `Researcher`
2. **Mục tiêu:** 1–2 câu nêu đúng vấn đề cần giải quyết và tiêu chí xong.
3. **Scope Lock:** danh sách đường dẫn file cụ thể được phép đọc/sửa (và tài liệu/log liên quan).
4. **Cấm đụng:** mọi file/module ngoài phạm vi (nếu thấy lỗi ngoài scope chỉ ghi chú, không tự sửa).
5. **Verify & Báo cáo:** lệnh cần chạy + yêu cầu trả kết quả ngắn gọn (`PASS/FAIL`, file đã sửa, `Blocker` nếu có).

## Kỷ luật chống lan man (Zero-Drift)

- **Bằng chứng trước, sửa sau:** Không đoán mò qua nhiều commit thử-sai; phải xác định nguyên nhân gốc trước khi viết code.
- **Một lô xong gọn một lô:** Mỗi lô nhỏ phải đi trọn `Builder → Rolling Reviewer → Verifier` rồi mới mở lô kế tiếp.
- **Không sửa lan:** Phát hiện bug/nợ kỹ thuật ngoài yêu cầu thì ghi nhận riêng trong báo cáo cuối để người dùng quyết định.
