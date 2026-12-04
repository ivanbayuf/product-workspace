Running `test-delegate-newfile-guard.sh` and `test-repo-guard.sh` now; waiting for completion.
### Files changed
- [orca-kit-lib.sh](file:///Users/ivanbayu/code/product-workspace-rtk-pytest-001/global/bin/orca-kit-lib.sh#L277): Added `Bash(rtk pytest:*)` and `Bash(pytest:*)` alongside `Bash(python3 -m pytest:*)` in `headless_cmd()` edit mode `--allowedTools` (preserving `keys.env` stripping and without allowing `rtk bypass`).
- [test-delegate-fallback.sh](file:///Users/ivanbayu/code/product-workspace-rtk-pytest-001/global/bin/tests/test-delegate-fallback.sh#L256-L257): Updated case `14b` `edit allowedTools` to assert `Bash(rtk pytest:*)` and `Bash(pytest:*)` are present in edit mode while `read allowedTools` remains `mcp__claude_ai_Notion,mcp__Workers`.
- [RTK-PYTEST-001-summary.md](file:///Users/ivanbayu/code/product-workspace-rtk-pytest-001/docs/dev/RTK-PYTEST-001-summary.md): Recorded reproduction output and exact post-fix pass/fail counts.

### Verification
- Reproduced before edit: `rtk rewrite "python3 -m pytest global/bin/tests/test-notion-update-page.py -q"` exited 3 with `rtk pytest global/bin/tests/test-notion-update-page.py -q`; baseline `bash global/bin/tests/test-delegate-fallback.sh` passed (`checks passed: 224, failed: 0`).
- Post-fix `bash global/bin/tests/test-delegate-fallback.sh`: `checks passed: 224, failed: 0` (`ALL CASES PASS`).
- Post-fix `bash global/bin/tests/test-delegate-newfile-guard.sh`: `checks passed: 28, failed: 0` (`ALL CASES PASS`).
- Post-fix `bash global/bin/tests/test-repo-guard.sh`: `53 cases, 0 failed`.

### Open / skipped
- Skipped running a live `claude -p` invocation and `test-notion-update-page.py`; risk is limited to untested live `claude` CLI permission-glob matching beyond `headless_cmd()` output checks, and task-log entry in [RTK-PYTEST-001.md](file:///Users/ivanbayu/code/product-workspace-rtk-pytest-001/docs/logs/RTK-PYTEST-001.md) was left for the caller/pipeline.
