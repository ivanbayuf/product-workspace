Running `test-repo-guard.sh` and `test-delegate-newfile-guard.sh` in the background; waiting for them to finish.
Round 2 of `AUDIT-001-FIX` (batch 1, `global/bin` only, no commits).

Note: `global/bin/critique` and `global/bin/delegate` already contained the code and comment fixes for Top Issues 2, 3, and 7 in the working tree; this step completed the test updates in `global/bin/tests/` and verified all 7 Top Issues.

### Files changed
- [test-delegate-fallback.sh](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/bin/tests/test-delegate-fallback.sh#L760-L832) — tightened Case 41 (`dev}$((1+1))` payload, dropped unused `new_case 41`), added `-u DELEGATE_CODEX_EXEC` to Case 42, isolated Case 45 (`env -u OPENCODE_API_KEY -u ORCA_KIT_HOME HOME="$d/home" ORCA_CLI_COMMAND=false`) with both negative and positive `SWARM_MAX_WORKERS` checks, and added Case 46 for trailing `--role` without a value.
- [test-delegate-newfile-guard.sh](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/bin/tests/test-delegate-newfile-guard.sh#L67-L162) — added `rename:` stub mode and Case F (staged rename `R` reverted cleanly) and Case G (`--fallback` policy failure with no remaining fallback removes `--out`).
- [critique](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/bin/critique#L14-L18) — verified `[ $# -ge 2 ] || die "$1 requires a value"` guards on `--task`, `--role`, `--swap`, `--only`.
- [delegate](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/bin/delegate#L383-L435) — verified `nf_revert` removes rename/copy targets not in `HEAD`, checks `$nf_old` against `$nf_pre_paths`, and has updated policy-guard comments.

### Repro & verification
- Issue 2 repro (`global/bin/critique global/bin/critique --role`):
  - Before fix: hung until 2s `SIGALRM` (`exit=142`).
  - After fix: `error: --role requires a value` (`exit=1`).
- Issue 3 repro (dirty `old.txt` + `git mv old.txt new.txt`):
  - Before fix: `nf_revert` overwrote `old.txt` with `HEAD` (`head-old`).
  - After fix: `new.txt exists: NO`, `old.txt` is not overwritten with `HEAD`.
- Issue 4 repro (Case 42 with `DELEGATE_CODEX_EXEC=false`):
  - Before fix: failed with `exit=1`.
  - After fix: Case 42 unsets `DELEGATE_CODEX_EXEC` and passes.
- `bash -n`:
  - `bash -n global/bin/critique: OK`
  - `bash -n global/bin/delegate: OK`
  - `bash -n global/bin/orca-kit-doctor: OK`
  - `bash -n global/bin/orca-kit-lib.sh: OK`
  - `bash -n global/bin/tests/test-delegate-fallback.sh: OK`
  - `bash -n global/bin/tests/test-delegate-newfile-guard.sh: OK`
  - `bash -n global/bin/tests/test-repo-guard.sh: OK`
- `bash global/bin/tests/test-delegate-fallback.sh`: `checks passed: 188, failed: 0` / `ALL CASES PASS`
- `bash global/bin/tests/test-repo-guard.sh`: `53 cases, 0 failed`
- `bash global/bin/tests/test-delegate-newfile-guard.sh`: `checks passed: 25, failed: 0` / `ALL CASES PASS`

### Left open
- No commits made; `global/bin/notion-update-page` and other batches untouched.
