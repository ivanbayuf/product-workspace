### Files Changed
- [tasklock.py](file:///Users/ivanbayu/code/product-workspace-tasklock-001/global/scripts/tasklock.py): Default `--registry` (when omitted) now resolves to `<git-common-dir>/tasklocks.json` via `git rev-parse --git-common-dir` (falling back to `.git/tasklocks.json` or `tasklocks.json`), auto-creates `{"tasks": [], "locks": []}` on `load`/`write_lock` only when `--registry` is omitted, and places `.lock`/`.tmp` alongside `tasklocks.json`; explicit `--registry` preserves fail-if-missing behavior.
- [test_tasklock.py](file:///Users/ivanbayu/code/product-workspace-tasklock-001/global/scripts/test_tasklock.py): Added `TasklockDefaultStoreTest` covering `status` auto-initialization on a missing store, cross-worktree lock sharing without touching `indexes/tasks.json`, and non-git `tasklocks.json` fallback.
- [.gitignore](file:///Users/ivanbayu/code/product-workspace-tasklock-001/.gitignore): Added `.orca/` and `.scratch/` while keeping `.pipeline/plans/` trackable.
- [AGENTS.md](file:///Users/ivanbayu/code/product-workspace-tasklock-001/AGENTS.md): Documented `<git-common-dir>/tasklocks.json` as the untracked store for live file locks and claims, and removed the narrow exemption implying `tasklock.py` mutates tracked `indexes/tasks.json`.
- [handoffs.md](file:///Users/ivanbayu/code/product-workspace-tasklock-001/global/standards/handoffs.md): Updated lock format note to reference shared untracked `<git-common-dir>/tasklocks.json` instead of tracked `indexes/tasks.json`.

### Verification
- **Before fix (repro):** In a temp git repo with committed `indexes/tasks.json` and linked worktree `wt2`, `claim` in `repo` returned `0` and dirtied `indexes/tasks.json` + created `indexes/tasks.json.lock` (`git status --short`: `' M indexes/tasks.json\n?? indexes/tasks.json.lock\n'`), and competing `claim` in `wt2` returned `0`.
- **After fix (repro):** In a fresh temp git repo + linked worktree `wt2`, `claim` in `repo` returned `0` with `git status --short` = `''`, and competing `claim` in `wt2` saw the lock and returned `1` (`CLAIM REFUSED:` held by `T1`) with `git status --short` = `''`.
- **Unit tests:** `python3 -m unittest discover -s global/scripts -p "test_*.py" -q` passed (`Ran 35 tests in 1.518s`, `OK`).
- **Doctor & status:** `python3 global/scripts/tasklock.py status` in the worktree exited `0` (`Tasks (0): (none)`, `Locks (0): (none)`); `bash global/bin/orca-kit-doctor` reported `✓ tasklock.py runs (stdlib only)` (exited `1` only due to pre-existing `✗ codex not found` in PATH). `git check-ignore -v .orca/ .scratch/ .pipeline/plans/DEV-002.md` confirmed `.orca/` and `.scratch/` are ignored and `.pipeline/plans/DEV-002.md` is not.

### Left Open / Notes
- Uncommitted changes remain in the working tree as requested.
- Skipped testing `orca-kit-doctor --live` (requires model calls and `codex` binary); `orca-kit-doctor` checks `tasklock.py` against the main `product-workspace` checkout (`$pw`), which auto-created `tasklocks.json` in the shared `.git/` common dir when run.
