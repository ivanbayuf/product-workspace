# Task log: PIPE-014

## 2026-11-29 11:46 · orchestration · antigravity (gemini-4-hydrogen-medium) · Add auto-done reconciliation and natural-language done rules
- Read: global/scripts/todo.py, global/scripts/test_todo.py, global/bots/todo.md (a616472)
- Did: Added `reconcile_completed()` and `latest_log_info()` status checks in `global/scripts/todo.py` (auto-completing personal to-dos whose linked `TASK-ID` is `done` or `Backlog #N` is `CLOSED`, plus `--sync` on `digest`); added natural-language auto-done rules to `global/bots/todo.md`; added unit test in `global/scripts/test_todo.py` → pipe/todo-auto-done
- Found: `python3 -m pytest global/scripts/test_todo.py -q` passed 5/5 tests.
- Decided (Ivan): Requested auto-done when finishing something.
- Next: Test in Orca Todo bot ("I finished ...") and sync Hermes VPS to `origin/main`.
- Status: done
