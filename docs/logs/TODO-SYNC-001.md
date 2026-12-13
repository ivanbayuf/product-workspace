# Task log: TODO-SYNC-001

## 2026-12-13 02:45 · dev · claude (Claude Code) · Sync section in the to-do digest
- Read: main `a2dc59d`; global/scripts/todo.py (cmd_digest, _format_digest, pull_if_clean, sync_todos); global/bots/todo.md; global/scripts/test_todo.py
- Did: Ivan asked (2026-12-13) for Orca's to-do to remind him of successful pulls and pushes, in the same format as Hermes. Both run todo.py, so one new section serves both:
  - `todo.py digest` ends with `🔄 *Sync*`: main vs GitHub (up to date / behind, with "local changes are blocking the pull" / not pushed; "last checked GitHub at …" when the last fetch is over an hour old), today's pulls (count, last time) and today's pushes (branches).
  - Read-only: reads reflogs and FETCH_HEAD; no new pull, push or network call. Hermes's orchestrator cron pulls and the Mac's background pull show up because git records them.
  - Times in `TODO_TZ` (default Asia/Jakarta), so the server shows WIB too.
  - global/bots/todo.md: documented the section.
- Found: tests 22 passed in test_todo.py (4 new), 68 passed across global/scripts.
- Decided: each machine reports its own pulls and pushes; no separate alerts, digest only (Ivan, 2026-12-13).
- Next: Ivan reviews the PR and says merge.
- Status: in review
