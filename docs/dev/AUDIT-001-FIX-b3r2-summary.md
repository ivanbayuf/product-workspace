## Summary

### Files changed
- [critique](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/bin/critique#L13-L20): Added `[ $# -ge 2 ] || die "$1 requires a value"` before `shift 2` on `--task`, `--role`, `--swap`, and `--only` to prevent an infinite loop on trailing value-taking flags.
- [delegate](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/bin/delegate#L383-L433): Removed `R`/`C` rename/copy targets not in `HEAD` with `git rm -f` (or `rm -f`), checked `$nf_old` against `$nf_pre_paths` before reverting it, and updated the two stale comments on `nf_guard` and `dispose_failed`.
- [test-delegate-fallback.sh](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/bin/tests/test-delegate-fallback.sh#L760-L830): Already contained the Round 2 updates for Cases 41, 42, 45, and 46 (tested and passing as-is).
- [test-delegate-newfile-guard.sh](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/bin/tests/test-delegate-newfile-guard.sh#L147-L167): Already contained the Round 2 updates for Cases F and G (tested and passing as-is).

### Repro before / after
- **Issue 2 (`critique --role` hang):**
  - Before: `perl -e 'alarm 2; exec @ARGV' global/bin/critique global/bin/critique --role` -> `exit=142` (SIGALRM timeout).
  - After: `error: --role requires a value` / `exit=1`.
- **Issue 3 (`nf_revert` on `git mv` with pre-existing edit on `old.txt`):**
  - Before: `git mv -f old.txt new.txt` left `old.txt` reverted to `orig` (wiping `user_edit`).
  - After: `rm 'new.txt'`, `new.txt_exists=no`, `old.txt` not reverted over (`D  old.txt`).

### Verification
- `bash -n global/bin/critique global/bin/delegate global/bin/orca-kit-doctor global/bin/orca-kit-lib.sh global/bin/tests/test-delegate-fallback.sh global/bin/tests/test-repo-guard.sh global/bin/tests/test-delegate-newfile-guard.sh`: `bash -n: ALL OK`
- `bash global/bin/tests/test-repo-guard.sh`: `53 cases, 0 failed`
- `bash global/bin/tests/test-delegate-newfile-guard.sh`: `checks passed: 25, failed: 0` (`ALL CASES PASS`)
- `bash global/bin/tests/test-delegate-fallback.sh`: `checks passed: 188, failed: 0` (`ALL CASES PASS`)

### Left open
- When `old.txt` had pre-existing uncommitted edits and the model ran `git mv -f old.txt new.txt`, skipping `nf_revert "$nf_old"` preserves the guard against overwriting `old.txt` from `HEAD` on copy (`C`), but on a rename (`R`) `old.txt` remains deleted (`D  old.txt`) rather than having the pre-existing worktree edits reconstructed.
