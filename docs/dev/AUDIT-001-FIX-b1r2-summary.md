Waiting for the three test suites (`test-delegate-fallback.sh`, `test-repo-guard.sh`, `test-delegate-newfile-guard.sh`) to finish.
## Summary of Round 2 fixes (AUDIT-001-FIX, Batch 1)

All seven Top issues from [2026-12-04-agy-neon-3.md](file:///Users/ivanbayu/code/product-workspace-audit-fix/docs/dev/critiques/2026-12-04-agy-neon-3.md) are resolved in `global/bin/` (no commits made):

### Files changed
- [critique](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/bin/critique#L14-L18) — Guarded `--task`, `--role`, `--swap`, and `--only` with `[ $# -ge 2 ] || die "$1 requires a value"` before `shift 2` so trailing flags exit 1 instead of looping infinitely.
- [delegate](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/bin/delegate#L383-L436) — Updated `nf_guard` to remove new rename/copy destinations missing from `HEAD` (`git rm -f`), skip reverting `$nf_old` when already in `$nf_pre_paths`, and fix the two stale comments (`regardless of exit status`, `policy/empty dropped`).
- [test-delegate-fallback.sh](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/bin/tests/test-delegate-fallback.sh#L760-L830) — Tightened Case 41 (`'dev}$((1+1))'`, dropped unused `d`), unset `DELEGATE_CODEX_EXEC` in Case 42, isolated `HOME`/`OPENCODE_API_KEY`/`ORCA_KIT_HOME`/`ORCA_CLI_COMMAND` with negative+positive checks in Case 45, and added Case 46 for trailing `--role`.
- [test-delegate-newfile-guard.sh](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/bin/tests/test-delegate-newfile-guard.sh#L67-L170) — Added Case F (`git mv` rename cleanup) and Case G (`--fallback` `dispose_failed` policy park removing `--out`).

### Verification & Repros

1. **Trailing `--role` infinite loop (Top issue #2):**
   - Before: `perl -e 'alarm 1; exec @ARGV' global/bin/critique global/bin/critique --role` -> `Alarm clock: 14`, `exit=142`.
   - After:
     ```
     error: --role requires a value
     exit=1
     ```
2. **Rename `R` cleanup in `nf_guard` (Top issue #3):**
   - After `git mv a.txt b.txt` in stub:
     ```
     rm 'b.txt'
     ✗ policy: ds-flash may only create new files; it modified b.txt. Reverted. Re-run the step with glm-flash, or pass --allow-existing.
     git status:  M docs/logs/T.md;
     a.txt=orig b.txt_exists=NO
     ```
3. **Syntax (`bash -n`):**
   - `bash -n OK` on `global/bin/critique`, `global/bin/delegate`, `global/bin/orca-kit-doctor`, `global/bin/orca-kit-lib.sh`, `global/bin/tests/test-delegate-fallback.sh`, and `global/bin/tests/test-delegate-newfile-guard.sh`.
4. **Test suites:**
   - `bash global/bin/tests/test-delegate-fallback.sh`:
     ```
     checks passed: 188, failed: 0
     ALL CASES PASS
     ```
   - `bash global/bin/tests/test-repo-guard.sh`:
     ```
     53 cases, 0 failed
     ```
   - `bash global/bin/tests/test-delegate-newfile-guard.sh`:
     ```
     checks passed: 25, failed: 0
     ALL CASES PASS
     ```

### Left open
- No direct runtime test of `git mv` with a pre-existing dirty `nf_old` was added to `test-delegate-newfile-guard.sh` (Case F tests clean `git mv`; pre-existing `nf_old` preservation is verified by inspection of the `$nf_pre_paths` guard).
- `orca-kit-doctor --live` network checks were not run (offline suite only).
