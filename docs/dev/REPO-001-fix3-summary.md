Now I have full context. Let me check the baseline test state and ambient env vars before editing.
Baselines confirmed: repo-guard 41 cases / 0 failed, delegate 99 checks / ALL CASES PASS. Now making the R1 and R2 edits.
Now the R2 fix in `cmd_bind` (both write sites: pending and verified):
Now the test additions to test-repo-guard.sh (helper + cases 42-44):
Now the delegate test: add `run_gs` helper and case 25.
Now run the R3 verification suite:
All green. Quick non-vacuity probes on scratch copies to confirm the new tests actually catch the old bugs:
My probe patch left the file inconsistent; let me redo the probe cleanly with full-block replacements:
The stub got mangled by quoting. Let me write it properly and re-run the probe:
Both probes confirm the new tests catch the old bugs. Now check for em dashes and file locks:
No active locks. Claiming the four files per AGENTS.md rule 5:
## Summary

**Files changed**
- `global/bin/repo-guard` - R1: `resolve_profile` env tuple is now `HERMES_PROFILE`, `HERMES_PROFILE_NAME`, `HERMES_SESSION_PROFILE`, then `"default"`. R2: both `cmd_bind` write paths (pending and verified) start from the existing entry dict and overwrite only ENTRY_FIELDS, so unknown per-slug keys survive a same-slug `--force` rebind.
- `global/bin/delegate` - R1: guard block resolves `guard_profile` from `HERMES_SESSION_PROFILE` after `HERMES_PROFILE_NAME` and before the `HERMES_HOME` basename inference (no CLI or exit-code change).
- `global/bin/tests/test-repo-guard.sh` - added `run_env_u` helper and cases 42 (only `HERMES_SESSION_PROFILE` set resolves that profile's binding, exit 0), 43 and 44 (same-slug `--force` rebind keeps `notes: keep-me` at 2-space and 4-space original indentation).
- `global/bin/tests/test-delegate-fallback.sh` - added `run_gs` helper and case 25 (G5: guard uses `HERMES_SESSION_PROFILE` with no `--profile` and `HERMES_PROFILE` unset; failing check blocks, exit 3, no model call).

**Verification (real output)**
```
$ bash global/bin/tests/test-repo-guard.sh
ok 44 - same-slug --force rebind keeps an unknown key at 4-space indent

44 cases, 0 failed

$ bash global/bin/tests/test-delegate-fallback.sh
| 25 | G5: guard uses HERMES_SESSION_PROFILE when --profile and HERMES_PROFILE are unset | pass |

checks passed: 104, failed: 0
ALL CASES PASS

$ bash -n global/bin/delegate    # clean
$ python3 -m py_compile global/bin/repo-guard    # clean
```
New counts: 44 cases (was 41) and 104 checks / 25 cases (was 99 checks / 24 cases). Non-vacuity probes on scratch copies: reverting the R1 tuple makes the session-profile fixture exit 2 with "no binding for profile 'default'"; reverting the R2 write path drops `notes: keep-me`. No em dashes added; step logged in `docs/logs/REPO-001.md`; tasklock claimed and released.

**Left open:** reviewer re-review and user-approval-gated merge; no commit or push made per instructions.
