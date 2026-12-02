# Task log: PIPE-015

## 2026-11-29 11:47 · orchestration · antigravity (gemini-4-hydrogen-medium) · Simplify To-Do digest output for quick scanning
- Read: global/scripts/todo.py, global/scripts/test_todo.py (e64b91d)
- Did: Simplified `_format_digest` in `global/scripts/todo.py` to omit empty sections, shorten `Next:` lines (`_short_next`), replace raw backlog dump with a 1-line count, and use clean emojis/plain-English headers; updated `global/scripts/test_todo.py` → pipe/todo-simple-digest
- Found: `python3 -m pytest global/scripts/test_todo.py -q` passed 5/5 tests.
- Decided (Ivan): Requested easier-to-understand digest output.
- Next: Ask Todo bot in Orca `"show my todos"` to see the cleaner format.
- Status: done
