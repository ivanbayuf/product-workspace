### Files changed

- [pipeline-log.py](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/skills/multi-model-pipeline/pipeline-log.py) — unified `_existing_run_ids()` across `runs.jsonl`, `state.json`, and `parked/*.json` files + validated `RUN_ID_RE` in `cmd_append_run`; validated `--partial-outputs` items in `cmd_park` and guarded `isinstance(po, dict)` in `cmd_resume`; validated `refs` as `list[str]` in `parse_inputs`; opened `runs.jsonl` with `errors="replace"` and logged stderr warnings for bad UTF-8 / corrupt JSONL lines.
- [test_pipeline_log.py](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/skills/multi-model-pipeline/test_pipeline_log.py) — added tests for `state.json`/`parked/` duplicate IDs and invalid `run_id` format, `--partial-outputs` validation + legacy `resume`, non-list/non-str `refs`, and bad UTF-8 / corrupt JSONL warnings.
- [todo.py](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/scripts/todo.py) — added `_rebase_in_progress(root)` so `sync_todos` only runs `git rebase --abort` when `rebase-merge` or `rebase-apply` exists, and reports `rebase aborted`, `rebase abort failed — resolve manually`, or `no rebase in progress` accurately.
- [test_todo.py](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/scripts/test_todo.py) — added `test_sync_non_conflict_failure_does_not_claim_rebase_aborted`.
- [soulgen.py](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/scripts/soulgen.py) — `_is_linked_worktree` falls back to `(root / ".git").is_file()` when `git` is unavailable or errors.
- [test_soulgen.py](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/scripts/test_soulgen.py) — added `subprocess.run` failure mock check in `test_refuses_live_write_from_linked_worktree`.
- [tasklock.py](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/scripts/tasklock.py) — `write_lock` checks `os.path.isfile(path)` instead of `os.path.exists(path)`.
- [test_tasklock.py](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/scripts/test_tasklock.py) — tightened `test_missing_registry_does_not_create_lock_file` to also verify a directory path errors without creating `<dir>.lock`.

### Verification

Pre-fix repros:
```
=== REPRO 1: duplicate run_id in state.json / parked + invalid run_id in append-run ===
r-0040 in state.json -> rc: 0 stderr: 
bad-id -> rc: 0 stderr: 

=== REPRO 2: --partial-outputs non-dict crashes resume ===
park rc: 0 resume rc: 1
resume stderr tail: AttributeError: 'str' object has no attribute 'get'

=== REPRO 3: parse_inputs refs non-list ===
refs=123 rc: 1 stderr tail: TypeError: 'int' object is not iterable

=== REPRO 4: _iter_runs_ids bad UTF-8 ===
bad utf8 rc: 1 stderr tail: UnicodeDecodeError: 'utf-8' codec can't decode byte 0xff in position 0: invalid start byte

=== REPRO 5: sync_todos claims rebase aborted when no rebase occurred ===
todo.sync_todos SystemExit: error: sync failed during pull --rebase (rebase aborted): fatal: 'origin' does not appear to be a git repository

=== REPRO 6: _is_linked_worktree fails open when git unavailable ===
wt_r _is_linked_worktree when git missing: False

=== REPRO 7: write_lock on directory creates stray .lock ===
(succeeded in creating adir.lock instead of rejecting directory)
```

Post-fix repros:
```
=== REPRO 1 (post-fix): duplicate run_id in state.json / parked + invalid run_id in append-run ===
r-0040 in state.json -> rc: 2 stderr: duplicate run_id 'r-0040': already exists
bad-id -> rc: 2 stderr: invalid run id 'bad-id': expected r-\d{4,}
r-0041 in parked -> rc: 2 stderr: duplicate run_id 'r-0041': already exists

=== REPRO 2 (post-fix): --partial-outputs non-dict rejected in park, legacy handled in resume ===
park rc: 2 stderr: invalid --partial-outputs: each item must be an object with a 'file' string
resume legacy rc: 0 stdout line: ['partial outputs: legacy.md']

=== REPRO 3 (post-fix): parse_inputs refs non-list ===
refs=123 rc: 2 stderr: invalid --inputs: 'refs' must be a list of strings

=== REPRO 4 (post-fix): _iter_runs_ids bad UTF-8 ===
bad utf8 rc: 0 stdout: {"run_id": "r-0002", "runs.jsonl": "appended", "state.json": "updated"} stderr: warning: /var/folders/xr/4spc83px3xnbv69frs6wx0h00000gn/T/tmp370xvywb/runs.jsonl:1: invalid UTF-8 bytes
warning: /var/folders/xr/4spc83px3xnbv69frs6wx0h00000gn/T/tmp370xvywb/runs.jsonl:1: corrupt JSONL line skipped (Expecting value: line 1 column 1 (char 0))

=== REPRO 5 (post-fix): sync_todos non-conflict failure ===
todo.sync_todos SystemExit first line: error: sync failed during pull --rebase (no rebase in progress): fatal: 'origin' does not appear to be a git repository

=== REPRO 6 (post-fix): _is_linked_worktree when git unavailable ===
wt_r _is_linked_worktree when git missing: True

=== REPRO 7 (post-fix): write_lock on directory ===
write_lock SystemExit: ERROR: registry not found: /var/folders/xr/4spc83px3xnbv69frs6wx0h00000gn/T/tmpvb8bdy6s/adir stray .lock exists: False
```

Test suites:
- `python3 -m unittest discover -s global/scripts -p 'test_*.py' -q` → `Ran 30 tests in 0.662s` (`OK`)
- `rtk bypass python3 -m pytest global/skills/multi-model-pipeline global/scripts/test_todo.py -q` → `37 passed in 4.18s` (note: `rtk` wrapper without `bypass` failed to spawn `pytest` directly).

Skipped / risk: Did not add a dedicated test simulating `git rebase --abort` returning non-zero under a locked index; `pipeline-log.py` and its tests were also observed changing concurrently in the workspace during this run.
