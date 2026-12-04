Running the baseline `test-delegate-fallback.sh` test suite before making edits.
Waiting for `test-repo-guard.sh` to finish before writing `docs/dev/RTK-PYTEST-002-summary.md`.
### Files Changed
- [orca-kit-lib.sh](file:///Users/ivanbayu/code/product-workspace-rtk-pytest-002/global/bin/orca-kit-lib.sh#L277): added `Bash(rtk bypass python3 -m pytest:*)` alongside `Bash(python3 -m pytest:*)` in `headless_cmd()` edit mode (`keys.env` stays stripped; general `rtk bypass` is not allowed).
- [test-delegate-fallback.sh](file:///Users/ivanbayu/code/product-workspace-rtk-pytest-002/global/bin/tests/test-delegate-fallback.sh#L256-L259): updated case `14b` to assert `Bash(rtk bypass python3 -m pytest:*)` is present in edit mode `--allowedTools` and absent in read mode.
- [RTK-PYTEST-002-summary.md](file:///Users/ivanbayu/code/product-workspace-rtk-pytest-002/docs/dev/RTK-PYTEST-002-summary.md): recorded reproduction and post-fix test pass/fail counts.

### Verification
- Reproduction: `rtk rewrite "rtk bypass python3 -m pytest global/bin/tests/test-notion-update-page.py -q"` exited `3` (unchanged); `bash global/bin/tests/test-delegate-fallback.sh` passed `224` checks, `0` failed.
- Post-fix `bash global/bin/tests/test-delegate-fallback.sh`: `checks passed: 226, failed: 0` (`ALL CASES PASS`).
- Post-fix `bash global/bin/tests/test-delegate-newfile-guard.sh`: `checks passed: 28, failed: 0` (`ALL CASES PASS`).
- Post-fix `bash global/bin/tests/test-repo-guard.sh`: `53 cases, 0 failed`.

### Open / Not Checked
- Skipped running a live `claude -p` `--edit` session; verification relies on the offline `headless_cmd` unit/regression suites.
