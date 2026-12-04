### Files Changed

- [tasklock.py](file:///Users/ivanbayu/code/product-workspace-tasklock-001/global/scripts/tasklock.py): Removed dead `create=False` parameter/branch and unreachable `except IsADirectoryError` in `load(path)`; added `_parse_updated` and `_tracked_is_newer` so `cmd_status` and `_get_or_seed_task` prefer whichever of `indexes/tasks.json` or `tasklocks.json` has a newer `updated` ISO timestamp (falling back to the overlay entry if equal or unparseable); clarified in the module docstring that `<git-common-dir>/tasklocks.json` coordinates file locks on the same host/clone only, cross-machine conflicts rely on Git merge detection and `docs/logs/<TASK-ID>.md`, and `tasklocks.json` status is clone-local while `docs/logs/<TASK-ID>.md` is the synced source for `todo.py`.
- [test_tasklock.py](file:///Users/ivanbayu/code/product-workspace-tasklock-001/global/scripts/test_tasklock.py): Added `test_subdir_invocation_shares_default_store` (verifies nested `a/b` subdir invocations in both main repo and linked worktree resolve the shared `<git-common-dir>/tasklocks.json`) and `test_newer_tracked_task_wins_over_stale_overlay` (verifies newer tracked `updated` timestamps override stale seeded overlay entries in `status` and `_get_or_seed_task`, and unparseable timestamps fall back to the overlay entry).
- [AGENTS.md](file:///Users/ivanbayu/code/product-workspace-tasklock-001/AGENTS.md): Updated the Layout and Rule 5 descriptions to state that `<git-common-dir>/tasklocks.json` coordinates file locks on the same host/clone only, cross-machine conflicts are caught by Git merge detection and `docs/logs/<TASK-ID>.md`, and `tasklocks.json` status is clone-local while `docs/logs/<TASK-ID>.md` is the synced task-status source for `todo.py`.
- [handoffs.md](file:///Users/ivanbayu/code/product-workspace-tasklock-001/global/standards/handoffs.md): Clarified the lock format bullet with the same-host-only lock scope, cross-machine Git/log conflict detection, and local vs synced `todo.py` status distinction.
- [todo.md](file:///Users/ivanbayu/code/product-workspace-tasklock-001/global/bots/todo.md): Clarified under Source of Truth and Hermes visibility that `docs/logs/<TASK-ID>.md` is the synced task-status source for `todo.py` while local `<git-common-dir>/tasklocks.json` status is clone-local only.

### Verification

1. `python3 -m unittest discover -s global/scripts -p "test_*.py" -q` (exit code 0):

> Ran 39 tests in 2.763s
>
> OK

2. `python3 global/scripts/tasklock.py status | head -n 10` (exit code 0):

> Tasks (37):
>   PIPE-001     done         owner=opencode  files=9
>   PIPE-002     done         owner=claude  files=2
>   PIPE-004     done         owner=claude  files=1
>   PIPE-005     done         owner=claude  files=3
>   PIPE-006     done         owner=claude  files=1
>   PIPE-007     done         owner=claude  files=4
>   PIPE-008     done         owner=claude  files=2
>   PIPE-009     done         owner=claude  files=1
>   PIPE-010     done         owner=claude  files=1

3. `bash global/bin/orca-kit-doctor` (exit code 1 due to pre-existing `codex not found`; `Tasklock` passed):

> Tools
>   ✓ git
>   ✓ node
>   ✓ perl
>   ✓ orca-kit-clean
>   ✓ /Applications/Orca.app/Contents/Resources/bin/orca
>   ✓ claude
>   ✗ codex not found
>   ✓ opencode
>   ✓ agy
>   ✓ rtk
>   ✓ graphify
>   ✓ Orca running
> Keys (names only)
>   ✓ OPENCODE_API_KEY set
> OpenCode Go model IDs
>   ✓ deepseek-v4.1-flash
>   ✓ glm-5.3-flash
>   ✓ glm-5.3
>   ✓ gpt-6-luna
>   ✓ deepseek-v4.1-flash
>   ✓ glm-5.3-flash
> Codex profiles
>   ✓ profile mimo
>   ✓ profile ds-flash
>   ✓ profile glm-flash
> Process docs
>   ✓ prd.md
>   ✓ ux.md
>   ✓ ui.md
>   ✓ dev.md
>   ✓ task-logs.md
>   ✓ SKILL.md (canonical pipeline spec)
>   ✓ SWARM_MAX_WORKERS set
> Bot routing sync
>   ✓ product: models.env=ds-flash ↔ bot.json=opencode2
>   ! ux drift: models.env=claude vs bot.json=opencode2
>   ✓ ui: models.env=claude ↔ bot.json=claude
>   ✓ dev: models.env=ds-flash ↔ bot.json=opencode
> This repo
>   ✓ AGENTS.md
>   ! no Graphify graph yet: run /graphify . in a Claude or Codex tab
> Tasklock
>   ✓ tasklock.py runs (stdlib only)
>
> 1 issue(s) above.

### Open / Skipped

- Skipped modifying `todo.py`, importing legacy committed locks from `indexes/tasks.json`, and committing changes (out of scope for these 3 narrow fixes); risk: pre-existing `codex not found` / `ux drift` in `orca-kit-doctor` remain, and Python 3.9's `fromisoformat` treats `Z`-suffixed ISO timestamps as unparseable (falling back to the overlay entry).
