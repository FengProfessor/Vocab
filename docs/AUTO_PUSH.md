# Auto-Push Setup (Local Windows — LingoPro / Vocab)

This repository (including linked worktrees such as `.worktrees/perf-vocab-supabase`) uses an event-driven Git `post-commit` hook and commit watcher on Windows:

- **Hook:** `.git/hooks/post-commit` (local, not tracked by Git) + **Commit Watcher:** `D:\Vibe\auto-push\watch-commits.ps1` (monitors `.git/logs/HEAD` and `.git/worktrees/*/logs/HEAD` every 3s outside the sandbox so commits made by Gemini Desktop also trigger auto-push automatically).
- **Script:** `D:\Vibe\auto-push\auto-push.ps1` (runs hidden in background).
- **Behavior:**
  1. Does **not** auto-commit (explicit file staging only).
  2. Pushes committed `HEAD` automatically to the tracked remote branch (`origin/main` from `.worktrees/perf-vocab-supabase`) within ~8–15 seconds of `git commit`.
  3. Production code pushes on `main` automatically trigger `.github/workflows/deploy-server.yml` (`quality` -> `migrate` -> `deploy` to Ubuntu Server via verified SSH `git archive` + standalone bundle).

## Guidelines for AI Assistants
- Do **not** ask the user to manually copy/paste `git push` PowerShell commands or click any push shortcut after `git commit`.
- After `git commit` finishes, **do not end your turn immediately**: wait **15 seconds** (up to **45 seconds** max) and verify that the new commit SHA has landed on `origin` (or inspect `D:\Vibe\auto-push\logs\` if connected).
- When a code commit triggers GitHub Actions (`deploy-server.yml`, `db-backup.yml`, `daily-maintenance.yml`, or `ops-health-monitor.yml`), monitor the triggered workflow run to `SUCCESS` and verify `[LIVE]` HTTPS endpoints (`https://lingopro.online/api/health`) before reporting `[LIVE]`.
- For pure documentation commits (`docs/*.md`) that do not affect runtime code, append `[skip ci]` to the commit message to avoid an unnecessary 12-minute VPS rebuild.
- Only ask the user to intervene if the commit has not appeared on `origin` after 45 seconds or auto-push reports `[LOI]`.
