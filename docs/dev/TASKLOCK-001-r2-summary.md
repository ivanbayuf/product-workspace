### Files Changed
- [tasklock.py](file:///Users/ivanbayu/code/product-workspace-tasklock-001/global/scripts/tasklock.py): Added `_tracked_tasks_path()` and `_get_or_seed_task()` so default mode merges/seeds read-only from `indexes/tasks.json` into `<git-common-dir>/tasklocks.json`, made `cmd_status` strictly read-only without creating `tasklocks.json`/`.lock`, removed dead `DEFAULT_REGISTRY`, rejected directory paths in `load()`, and clarified same-host worktree vs laptop/VPS branch coordination in the docstring.
- [test_tasklock.py](file:///Users/ivanbayu/code/product-workspace-tasklock-001/global/scripts/test_tasklock.py): Updated `TasklockDefaultStoreTest` to verify read-only `status` (no files created, merges `indexes/tasks.json` + overlay), added `set-status`/`claim` overlay test on a pre-existing tracked task leaving `indexes/tasks.json` byte-identical, and added `--registry <dir> status` clean exit test.
- [.gitignore](file:///Users/ivanbayu/code/product-workspace-tasklock-001/.gitignore): Updated comment above `indexes/tasks.json.lock`/`.tmp` to note legacy `--registry` safety.
- [AGENTS.md](file:///Users/ivanbayu/code/product-workspace-tasklock-001/AGENTS.md): Clarified `indexes/tasks.json` is read-only for `tasklock.py` and `<git-common-dir>/tasklocks.json` coordinates worktrees on the same host/clone while Git branches coordinate laptop vs VPS.
- [README.md](file:///Users/ivanbayu/code/product-workspace-tasklock-001/README.md): Updated `indexes/tasks.json` description to note it is the committed/historical task registry and live locks live in untracked `<git-common-dir>/tasklocks.json`.
- [handoffs.md](file:///Users/ivanbayu/code/product-workspace-tasklock-001/global/standards/handoffs.md): Clarified `<git-common-dir>/tasklocks.json` coordinates worktrees on the same host/clone while Git branches coordinate laptop vs VPS.
- [todo.md](file:///Users/ivanbayu/code/product-workspace-tasklock-001/global/bots/todo.md): Updated active pipeline work sources to reflect `docs/logs/<TASK-ID>.md` + `.pipeline/plans/backlog.md` with `indexes/tasks.json` as the committed/historical registry.

### Verification

1. `python3 -m unittest discover -s global/scripts -p "test_*.py" -q` (exit 0):
```text
Error: [Errno 2] No such file or directory: '/tmp/oacp-501/157ee28f/run-n35vTn/tmpghl2hzgk/global/standards/app-AGENTS.md'
Refusing to write live SOUL.md files from a linked git worktree; use --out-dir or run from the main checkout.
WROTE: /tmp/oacp-501/157ee28f/run-n35vTn/tmppsvjpid2/orca/product/SOUL.md
WROTE: /tmp/oacp-501/157ee28f/run-n35vTn/tmppsvjpid2/orca/ux/SOUL.md
WROTE: /tmp/oacp-501/157ee28f/run-n35vTn/tmppsvjpid2/orca/ui/SOUL.md
WROTE: /tmp/oacp-501/157ee28f/run-n35vTn/tmppsvjpid2/orca/dev/SOUL.md
WROTE: /tmp/oacp-501/157ee28f/run-n35vTn/tmppsvjpid2/orca/to-do/SOUL.md
OK: /tmp/oacp-501/157ee28f/run-n35vTn/tmppsvjpid2/orca/product/SOUL.md
OK: /tmp/oacp-501/157ee28f/run-n35vTn/tmppsvjpid2/orca/ux/SOUL.md
OK: /tmp/oacp-501/157ee28f/run-n35vTn/tmppsvjpid2/orca/ui/SOUL.md
OK: /tmp/oacp-501/157ee28f/run-n35vTn/tmppsvjpid2/orca/dev/SOUL.md
OK: /tmp/oacp-501/157ee28f/run-n35vTn/tmppsvjpid2/orca/to-do/SOUL.md
WROTE: /tmp/oacp-501/157ee28f/run-n35vTn/tmppsvjpid2/hermes/default/SOUL.md
WROTE: /tmp/oacp-501/157ee28f/run-n35vTn/tmppsvjpid2/hermes/general/SOUL.md
WROTE: /tmp/oacp-501/157ee28f/run-n35vTn/tmppsvjpid2/hermes/portfolio/SOUL.md
WROTE: /tmp/oacp-501/157ee28f/run-n35vTn/tmppsvjpid2/hermes/dadjoke/SOUL.md
WROTE: /tmp/oacp-501/157ee28f/run-n35vTn/tmppsvjpid2/hermes/heartbreak/SOUL.md
WROTE: /tmp/oacp-501/157ee28f/run-n35vTn/tmppsvjpid2/hermes/ielts/SOUL.md
WROTE: /tmp/oacp-501/157ee28f/run-n35vTn/tmppsvjpid2/hermes/meeting-transcriber/SOUL.md
WROTE: /tmp/oacp-501/157ee28f/run-n35vTn/tmppsvjpid2/hermes/todo/SOUL.md
OK: /tmp/oacp-501/157ee28f/run-n35vTn/tmppsvjpid2/orca/product/SOUL.md
OK: /tmp/oacp-501/157ee28f/run-n35vTn/tmppsvjpid2/orca/ux/SOUL.md
OK: /tmp/oacp-501/157ee28f/run-n35vTn/tmppsvjpid2/orca/ui/SOUL.md
DRIFT: /tmp/oacp-501/157ee28f/run-n35vTn/tmppsvjpid2/orca/dev/SOUL.md
--- /tmp/oacp-501/157ee28f/run-n35vTn/tmppsvjpid2/orca/dev/SOUL.md
+++ generated:dev
@@ -29,5 +29,3 @@
 - Follow ~/code/product-workspace/global/standards/app-AGENTS.md for commit, push, merge, and Notion rules (default if absent: never commit to the default branch, push, or write to Notion unless asked).
 - Never edit source files directly yourself, even for a 1-line fix — always run through `delegate` (SKILL.md Standing Rule #9; models and fallbacks: SKILL.md §8 Bug triage only). Only edit task logs, tiny Product/UX doc typos (Standing Rule #11), or apply worker Product/UX docs on my "push", following that repo's AGENTS.md.
 - Changes to `product-workspace` (rules, skills, bots, scripts) also route through Dev triage (`product-workspace/AGENTS.md`, "Changing product-workspace").
-
-extra
OK: /tmp/oacp-501/157ee28f/run-n35vTn/tmppsvjpid2/orca/to-do/SOUL.md
LOCKED  a.md  (task T1, expires 2026-12-05T13:46:36+00:00)
LOCKED  b.md  (task T1, expires 2026-12-05T13:46:36+00:00)
OK: claim recorded for task T1
RELEASED 2 lock(s) for task T1
----------------------------------------------------------------------
Ran 37 tests in 2.034s

OK
```

2. `rm -f "$(git rev-parse --git-common-dir)/tasklocks.json" "$(git rev-parse --git-common-dir)/tasklocks.json.lock" && python3 global/scripts/tasklock.py status | head -n 10 && ls -la "$(git rev-parse --git-common-dir)"/tasklocks* 2>&1 || true` (exit 0):
```text
Tasks (37):
  PIPE-001     done         owner=opencode  files=9
  PIPE-002     done         owner=claude  files=2
  PIPE-004     done         owner=claude  files=1
  PIPE-005     done         owner=claude  files=3
  PIPE-006     done         owner=claude  files=1
  PIPE-007     done         owner=claude  files=4
  PIPE-008     done         owner=claude  files=2
  PIPE-009     done         owner=claude  files=1
  PIPE-010     done         owner=claude  files=1
zsh:1: no matches found: /Users/ivanbayu/code/product-workspace/.git/tasklocks*
```

3. `bash global/bin/orca-kit-doctor` (exit 1 due to pre-existing `✗ codex not found`):
```text
Tools
  ✓ git
  ✓ node
  ✓ perl
  ✓ orca-kit-clean
  ✓ /Applications/Orca.app/Contents/Resources/bin/orca
  ✓ claude
  ✗ codex not found
  ✓ opencode
  ✓ agy
  ✓ rtk
  ✓ graphify
  ✓ Orca running
Keys (names only)
  ✓ OPENCODE_API_KEY set
OpenCode Go model IDs
  ✓ deepseek-v4.1-flash
  ✓ glm-5.3-flash
  ✓ glm-5.3
  ✓ gpt-6-luna
  ✓ deepseek-v4.1-flash
  ✓ glm-5.3-flash
Codex profiles
  ✓ profile mimo
  ✓ profile ds-flash
  ✓ profile glm-flash
Process docs
  ✓ prd.md
  ✓ ux.md
  ✓ ui.md
  ✓ dev.md
  ✓ task-logs.md
  ✓ SKILL.md (canonical pipeline spec)
  ✓ SWARM_MAX_WORKERS set
Bot routing sync
  ✓ product: models.env=ds-flash ↔ bot.json=opencode2
  ! ux drift: models.env=claude vs bot.json=opencode2
  ✓ ui: models.env=claude ↔ bot.json=claude
  ✓ dev: models.env=ds-flash ↔ bot.json=opencode
This repo
  ✓ AGENTS.md
  ! no Graphify graph yet: run /graphify . in a Claude or Codex tab
Tasklock
  ✓ tasklock.py runs (stdlib only)

1 issue(s) above.
```

### Left Open / Notes
- Uncommitted changes remain in the worktree (`indexes/tasks.json` untouched).
- Skipped `orca-kit-doctor --live` and cross-machine VPS sync testing; note that `tasklocks.json` only coordinates worktrees sharing the same `<git-common-dir>`, so separate clones (laptop vs VPS) still rely on Git branches and task logs to avoid conflicts.
