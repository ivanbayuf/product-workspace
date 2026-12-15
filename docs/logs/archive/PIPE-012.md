# Task log: PIPE-012

## 2026-11-29 11:18 · orchestration · antigravity (gemini-4-hydrogen-medium) · Shared Orca + Hermes To-Do bot
- Read: AGENTS.md, indexes/tasks.json, .pipeline/plans/backlog.md, global/process/task-logs.md (ae58470)
- Did: Added `indexes/todos.md`, `global/scripts/todo.py` (`add`, `done`, `rm`, `list`, `digest`, `sync`), `global/scripts/test_todo.py`, `global/bots/todo.md`, and the single-file `indexes/todos.md` auto-sync exception in `AGENTS.md` → pipe/todo-bot
- Found: `python3 -m pytest global/scripts/test_todo.py -q` passed 3/3 tests (add/done/rm/list, digest aggregation, and git bare-remote sync/pull); `todo.py digest` previewed cleanly.
- Decided (Ivan): Approved automated `indexes/todos.md` sync to `main` for the To-Do bot only, 09:00 + 20:00 WIB daily Telegram digests, and interactive add/done/rm/list via Hermes and Orca.
- Next: Set up the 09:00 and 20:00 WIB `hermes cron` jobs on the Hermes VPS pointing at `global/bots/todo.md`.
- Status: done
