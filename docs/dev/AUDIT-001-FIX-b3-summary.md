### Files changed

- [soulgen.py](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/scripts/soulgen.py) — H1: refuse live writes (no `--out-dir`, not `--check`) when run from a linked git worktree (`git-dir != git-common-dir`).
- [test_soulgen.py](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/scripts/test_soulgen.py) — H1 test verifying linked-worktree detection and live-write refusal.
- [todo.py](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/scripts/todo.py) — M1: run `pull --rebase` with `check=False` in `sync_todos`, aborting the rebase and exiting cleanly on failure.
- [test_todo.py](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/scripts/test_todo.py) — M1 test verifying `sync_todos` aborts rebase and exits cleanly on conflict.
- [tasklock.py](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/scripts/tasklock.py) — M3 & L1: validate timezone-aware `expires` timestamps in `load()`, and check registry existence before creating `.lock` in `write_lock()`.
- [test_tasklock.py](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/scripts/test_tasklock.py) — M3 & L1 tests for naive/invalid `expires` and missing-registry `.lock` avoidance.
- [pipeline-log.py](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/skills/multi-model-pipeline/pipeline-log.py) — M2, M4, M5, L3: exit 2 cleanly on malformed `--inputs`/`--outputs`/`--set-state` JSON, skip corrupt `runs.jsonl` lines in `next_run_id()`, reject duplicate explicit `--run-id`, and write `runs.jsonl` before the parked file in `cmd_park`.
- [test_pipeline_log.py](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/skills/multi-model-pipeline/test_pipeline_log.py) — M2, M4, M5, and L3 tests.

### Verification

Pre-fix reproductions (temp dirs / read-only H1 check):
- H1: `linked=True` in worktree; `soulgen.py` would target live `~/.orca/bots/*/SOUL.md`.
- M1: `M1 exception: CalledProcessError ... pull --rebase ... returned non-zero exit status 1`, `M1 rebase in progress? True`.
- M2: `M2 rc: 1 err tail: json.decoder.JSONDecodeError: Expecting value: line 1 column 1 (char 0)`.
- M4: `M4 rc: 1 err tail: json.decoder.JSONDecodeError: Expecting property name enclosed in double quotes: line 1 column 2 (char 1)`.
- M5: `M5 rc: 0 out: {"run_id": "r-0001", "runs.jsonl": "appended", "state.json": "updated"}`.
- M3: `M3 rc: 1 err tail: TypeError: can't compare offset-naive and offset-aware datetimes`.
- L1: `L1 rc: 1 lock exists? True`.

Post-fix reproductions:
```text
=== H1 post-fix ===
H1 rc: 1 err: Refusing to write live SOUL.md files from a linked git worktree; use --out-dir or run from the main checkout.
=== M1 post-fix ===
M1 SystemExit: error: sync failed during pull --rebase (rebase aborted): From /var/folders/xr/4spc83px3xnbv69frs6wx0h00000gn/T/tmpstglav9d/origin
M1 rebase in progress? False
=== M2, M4, M5 post-fix ===
M2 rc: 2 err: invalid --inputs JSON: Expecting value: line 1 column 1 (char 0)
M4 rc: 0 out: {"run_id": "r-0002", "runs.jsonl": "appended", "state.json": "updated"}
M5 rc: 2 err: duplicate run_id 'r-0001': already exists in /var/folders/xr/4spc83px3xnbv69frs6wx0h00000gn/T/tmpcio47nrh/.pipeline/runs.jsonl
=== M3, L1 post-fix ===
M3 rc: 1 err: ERROR: invalid registry /var/folders/xr/4spc83px3xnbv69frs6wx0h00000gn/T/tmphgiq8uad/tasks.json: expires must include timezone: '2026-12-01T00:00:00'
L1 rc: 1 lock exists? False
```

Test suites after final edits:
- `python3 -m unittest discover -s global/scripts -p 'test_*.py' -q`: `Ran 29 tests in 0.658s` / `OK`
- `python3 -m pytest global/skills/multi-model-pipeline -q` (via `rtk bypass`): `17 passed in 0.82s`
- `python3 -m pytest global/scripts/test_todo.py -q` (via `rtk bypass`): `13 passed in 2.93s`

### Open items

- None for this batch; pre-existing uncommitted changes in the worktree were left untouched and no commits were made.
