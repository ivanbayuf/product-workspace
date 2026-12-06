Running the full `test-delegate-fallback.sh` suite now and waiting for completion.
### Files changed
- [orca-kit-lib.sh](file:///home/ubuntu/code/worktrees/pipe-050-external-in/global/bin/orca-kit-lib.sh): Extended `guard_in_paths` to all aliases (removed the OpenCode-only early return), built deduplicated `--add-dir '<dir>'` flags from `ins_arg` in `headless_cmd` for all `claude*`, `codex*`, and `agy*` aliases (with `--permission-mode plan` for `claude*` read mode and a comment noting `--sandbox read-only` enforces read-only on `codex*`), while leaving OpenCode `OPENCODE_PERMISSION` / `opencode run` commands unchanged.
- [delegate](file:///home/ubuntu/code/worktrees/pipe-050-external-in/global/bin/delegate): Added an existence check (`[ -e "$i" ]`) for every `--in` path in `ins_nl` right after the `--out` vs `--in` check so missing `--in` paths fail before `guard_in_paths`, task logging, or any model run.
- [test-delegate-fallback.sh](file:///home/ubuntu/code/worktrees/pipe-050-external-in/global/bin/tests/test-delegate-fallback.sh): Added cases 58–61 covering all 14 aliases, read/edit modes for `claude`/`codex`/`agy`, empty `--in`, `--add-dir` deduplication, quote/space `bash -n` validity, `guard_in_paths` `/` and symlinked `$HOME` rejection for `claude`, and missing `--in` early failure.

### Verification
1. Syntax check (`bash -n global/bin/orca-kit-lib.sh global/bin/delegate global/bin/tests/test-delegate-fallback.sh`):
   `bash -n OK` (exit 0)

2. `bash global/bin/tests/test-delegate-fallback.sh`:
   ```
   | 58 | PIPE-050: all aliases get external --in parent dir; read/edit modes and empty --in | pass |
   | 59 | PIPE-050: duplicate --add-dir deduplicated; quote/space paths pass bash -n | pass |
   | 60 | PIPE-050: guard_in_paths rejects / and $HOME (including symlink) for non-OpenCode alias | pass |
   | 61 | PIPE-050: missing --in path fails with clear error before model run or log entry | pass |

   checks passed: 324, failed: 0
   ALL CASES PASS
   ```

3. Other `global/bin/tests/test-*.sh` suites (run after all production code edits; only Case 60 in `test-delegate-fallback.sh` was adjusted afterward):
   - `global/bin/tests/test-delegate-newfile-guard.sh`: `checks passed: 28, failed: 0` (`ALL CASES PASS`)
   - `global/bin/tests/test-repo-guard.sh`: `53 cases, 0 failed`
   - `global/bin/tests/test-round-limit.sh`: `pass: 33  fail: 0`

4. `git diff --stat -- global/bin/orca-kit-lib.sh global/bin/delegate global/bin/tests/test-delegate-fallback.sh`:
   ```
    global/bin/delegate                        |  8 +++
    global/bin/orca-kit-lib.sh                 | 52 ++++++++++-------
    global/bin/tests/test-delegate-fallback.sh | 90 ++++++++++++++++++++++++++++++
    3 files changed, 131 insertions(+), 19 deletions(-)
   ```

5. `grep -n -- "--add-dir" global/bin/orca-kit-lib.sh`:
   ```
   413:        add_dirs="$add_dirs --add-dir '$(sq "$oc_cand")'"
   441:  # codex: --sandbox read-only (not --add-dir) enforces read-only for read steps.
   ```

### Open / skipped
- Skipped live CLI execution against real `claude`, `codex`, and `agy` binaries (only offline stub tests and `bash -n` were run here); no commits or task-log edits were made.
