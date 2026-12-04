### Files changed
- [pipeline-log.py](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/skills/multi-model-pipeline/pipeline-log.py): added `_existing_run_ids()` across `runs.jsonl`, `state.json`, and `parked/*.json`, validated `RUN_ID_RE` in `cmd_append_run`, validated `--partial-outputs` items and guarded `cmd_resume`, validated `refs` list-of-strings in `parse_inputs`, and handled bad UTF-8 / corrupt JSONL lines with stderr warnings and line numbers in `_iter_runs_ids()`.
- [test_pipeline_log.py](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/skills/multi-model-pipeline/test_pipeline_log.py): added 4 tests covering `state.json`/`parked/` ID collisions and invalid `--run-id` format, `--partial-outputs` validation and legacy `resume`, `refs` type validation, and bad UTF-8 / corrupt JSONL warnings.
- [todo.py](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/scripts/todo.py): checked `_rebase_in_progress(root)` before running `git rebase --abort` and reported abort failure or `no rebase in progress` accurately (already present in working tree when editing).
- [test_todo.py](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/scripts/test_todo.py): added `test_sync_non_conflict_failure_does_not_claim_rebase_aborted`.
- [soulgen.py](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/scripts/soulgen.py): fell back to `(root / ".git").is_file()` in `_is_linked_worktree` on `OSError` / `CalledProcessError` (already present in working tree when editing).
- [test_soulgen.py](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/scripts/test_soulgen.py): added mock `OSError` assertion on `subprocess.run` for linked worktree vs main repo.
- [tasklock.py](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/scripts/tasklock.py): changed `write_lock` check from `os.path.exists` to `os.path.isfile` (already present in working tree when editing).
- [test_tasklock.py](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/scripts/test_tasklock.py): added `test_directory_registry_rejected_without_creating_lock_file`.

### Verification
Repro outputs (post-fix):
```text
POST-FIX 1a (collide state.json): 2 duplicate run_id 'r-0010': already exists
POST-FIX 1b (invalid run_id): 2 invalid run id 'bad-id': expected r-\d{4,}
POST-FIX 2 (park invalid partial_outputs): 2 invalid --partial-outputs: each item must be an object with a 'file' string
POST-FIX 3 (string refs): 2 invalid --inputs: 'refs' must be a list of strings
POST-FIX 4 (bad utf-8): 0 stdout: {"run_id": "r-0002", "runs.jsonl": "appended", "state.json": "updated"} stderr: warning: /var/folders/xr/4spc83px3xnbv69frs6wx0h00000gn/T/tmpa5g3if88/i4/.pipeline/runs.jsonl:2: invalid UTF-8 bytes | warning: /var/folders/xr/4spc83px3xnbv69frs6wx0h00000gn/T/tmpa5g3if88/i4/.pipeline/runs.jsonl:2: corrupt JSONL line skipped (Expecting value: line 1 column 1 (char 0))
POST-FIX 5 (no remote): error: sync failed during pull --rebase (no rebase in progress): fatal: 'origin' does not appear to be a git repository
POST-FIX 6 (_is_linked_worktree with OSError): True
POST-FIX 7 (dir as registry): ERROR: registry not found: /var/folders/xr/4spc83px3xnbv69frs6wx0h00000gn/T/tmpa5g3if88/i7/reg_dir lock_exists: False
```

Test suites (run via `rtk bypass` because `rtk` failed to spawn `pytest` directly):
- `python3 -m unittest discover -s global/scripts -p 'test_*.py' -q`: `Ran 30 tests in 0.678s`, `OK`.
- `python3 -m pytest global/skills/multi-model-pipeline global/scripts/test_todo.py -q`: `37 passed in 4.07s`.

Skipped: did not run a live `git rebase --abort` failure simulation (e.g., locked `.git/index.lock`) or edit `global/bin` (out of scope); no commits made.
