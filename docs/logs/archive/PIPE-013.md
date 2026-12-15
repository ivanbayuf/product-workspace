# Task log: PIPE-013

## 2026-11-29 11:38 · orchestration · antigravity (gemini-4-hydrogen-medium) · Fix todo.py repo_root when invoked outside repo
- Read: global/scripts/todo.py, global/scripts/test_todo.py (b141b20)
- Did: Updated `repo_root()` in `global/scripts/todo.py` to resolve `Path(__file__).resolve().parents[2]` when `indexes/` exists there instead of falling back to `Path.cwd()` (which caused Orca bot runs from `~/.orca/bots/todo/` to show an empty digest); added regression test in `global/scripts/test_todo.py` → pipe/todo-root-fix
- Found: `python3 -m pytest global/scripts/test_todo.py -q` passed 4/4 tests; running `cd /tmp && python3 <repo>/global/scripts/todo.py digest` now outputs `#1`, active tasks, and 9 backlog items.
- Decided (Ivan): Reported empty digest from Orca Todo bot; fixed root cause immediately.
- Next: Ask Todo bot in Orca `"show my todos"` again to confirm it now reads `~/code/product-workspace/indexes/todos.md`.
- Status: done
