Read all inputs: the lib's `parse_reset_epoch` (global/bin/orca-kit-lib.sh:71), the test file (last case is 39), and the PIPE-028 log (Antigravity "Resets in 1h7m46s" falls through to the 6h default). Adding the branch now.
## Summary

**Files changed**
- `global/bin/orca-kit-lib.sh` — added one branch in `parse_reset_epoch`, just before the final `return 1`, matching "resets in <n>h <n>m <n>s" (case-insensitive, parts optional) via `grep -oiE`/`sed`-style extraction and printing `$(now_epoch) + h*3600 + m*60 + s`.
- `global/bin/tests/test-delegate-fallback.sh` — added case 40 after case 39: sources the lib with `DELEGATE_NOW_EPOCH=1000000000` and checks `1h7m46s` → 1000004066, `45m` → 1000002700, `2h` → 1000007200, and that the absolute "try again at Dec 15th, 2026 2:24 PM" form still yields a non-empty result.

**Verification**
- Ran `bash global/bin/tests/test-delegate-fallback.sh` (Bash 3.2 default on this Mac). Final lines: `checks passed: 179, failed: 0` — `ALL CASES PASS`. All 41 rows (0–40, including the new case 40) show `pass`.

**Left open**
- Not committed (per instructions); no other branches or functions touched.
- Whether Antigravity ever prints the duration with spaces between the h/m/s groups is unknown; the pattern tolerates optional spaces anyway.
