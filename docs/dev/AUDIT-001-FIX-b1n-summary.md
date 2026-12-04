Running `bash -n` and the three test suites (`test-delegate-newfile-guard.sh`, `test-delegate-fallback.sh`, `test-repo-guard.sh`); waiting for completion.
### Files changed
- [delegate](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/bin/delegate#L388-L444) — Replaced `R`/`C` rename/copy revert logic in `nf_guard` with an early scan that fails with `ds-flash renamed or copied tracked files; nothing reverted, check git status` without reverting or deleting anything; removed `|| true` from `nf_revert` and tracked `nf_revert_err` so revert/remove failures report `Revert failed (check git status)` and fail the step.
- [orca-kit-lib.sh](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/bin/orca-kit-lib.sh#L210) — Passed `--` before `'$q_pf'` in `cat -- '$q_pf'` inside `headless_cmd`.
- [test-delegate-newfile-guard.sh](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/bin/tests/test-delegate-newfile-guard.sh#L67-L185) — Updated Case F to expect policy failure with renamed/old files left untouched (resetting the scratch repo afterward), and added Case H (`lock_edit` via `.git/index.lock`) verifying `nf_revert` failure is reported.

### Verification
- `bash -n global/bin/delegate global/bin/orca-kit-lib.sh global/bin/tests/test-delegate-fallback.sh global/bin/tests/test-delegate-newfile-guard.sh global/bin/tests/test-repo-guard.sh`
  - `bash -n: PASS`
- `bash global/bin/tests/test-delegate-newfile-guard.sh`
  - `checks passed: 28, failed: 0` / `ALL CASES PASS`
- `bash global/bin/tests/test-delegate-fallback.sh`
  - `checks passed: 188, failed: 0` / `ALL CASES PASS`
- `bash global/bin/tests/test-repo-guard.sh`
  - `53 cases, 0 failed`

### Left open
- Other items in [2026-12-04-agy-neon-6.md](file:///Users/ivanbayu/code/product-workspace-audit-fix/docs/dev/critiques/2026-12-04-agy-neon-6.md) outside this narrow batch (`printf` vs `echo` in `headless_cmd`, `-z` porcelain parsing for quoted paths, and `test-delegate-fallback.sh` cases 41/43) were not modified here.
