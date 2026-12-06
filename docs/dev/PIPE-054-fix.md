Running all `global/bin/tests/test-*.sh` suites to verify the 30-minute quota block cap and `parse_reset_epoch` unit tests.
### Files Changed
- [global/bin/delegate](file:///home/ubuntu/code/worktrees/pipe-054-quota-cap/global/bin/delegate): added shared helper `quota_block_reset` used by both `block_set` call sites (lines 638 and 665) to cap any parsed reset duration at 1800s (`now + 1800`) and default unknown resets to 1800s instead of 21600s, leaving `parse_reset_epoch` untouched.
- [global/bin/tests/test-delegate-fallback.sh](file:///home/ubuntu/code/worktrees/pipe-054-quota-cap/global/bin/tests/test-delegate-fallback.sh): updated multi-hour/multi-day block assertions in cases 1, 3, 11, 12, and 15 to expect the 30-minute cap, and added case 62 for direct `parse_reset_epoch` unit tests (ISO UTC, numeric offset, Codex AM/PM, relative 10m, bad/empty inputs) plus a `<30m` uncapped delegate run.
- [global/skills/multi-model-pipeline/SKILL.md](file:///home/ubuntu/code/worktrees/pipe-054-quota-cap/global/skills/multi-model-pipeline/SKILL.md#L132): updated line 132 from `else 6h` to `cap 30m`.
- [docs/logs/PIPE-054.md](file:///home/ubuntu/code/worktrees/pipe-054-quota-cap/docs/logs/PIPE-054.md): appended the dev step log entry.

### Verification

**Baseline (before edits)** — showed 6h (`now + 21600`) and multi-day block assertions passing:
```
$ bash global/bin/tests/test-delegate-fallback.sh
...
case 1: quota, parseable reset -> note saved, next model, switch logged
  ok   note saved with parsed reset
case 3: quota, unparseable reset -> note expires in 6h
  ok   note is now+6h
  ok   switch line shows the 6h deadline
...
checks passed: 324, failed: 0
ALL CASES PASS
```

**After fix** — all `global/bin/tests/test-*.sh` suites (including case 62 bad/empty-input `parse_reset_epoch` checks):
```
$ for t in global/bin/tests/test-*.sh; do echo "=== $t ==="; bash "$t" | tail -n 5; done
=== global/bin/tests/test-delegate-fallback.sh ===
| 61 | PIPE-050: missing --in path fails with clear error before model run or log entry | pass |
| 62 | PIPE-054: parse_reset_epoch direct unit tests (valid + bad input) and <30m reset uncapped | pass |

checks passed: 335, failed: 0
ALL CASES PASS
=== global/bin/tests/test-delegate-newfile-guard.sh ===
| G | ds-flash --fallback policy failure with no fallback left -> parked, --out removed | pass |
| H | nf_revert fails -> step fails and reports revert failure | pass |

checks passed: 28, failed: 0
ALL CASES PASS
=== global/bin/tests/test-repo-guard.sh ===
ok 51 - Orca session still fails real mismatches (exits 3, 4, 5)
ok 52 - missing bound workdir says 'bound workdir not found', not 'git is not installed'
ok 53 - workdir override on a linked worktree of the bound checkout exits 0

53 cases, 0 failed
=== global/bin/tests/test-round-limit.sh ===
  ok   round marked for claude
  ok   claude limited directly
  ok   limited fallback skipped

pass: 33  fail: 0
```

### Open / Notes
- Skipped: live model calls (all tests run offline via `DELEGATE_TEST_RUN`); no commit/push/PR performed per constraints.
- Risk: none identified; `parse_reset_epoch` behavior is unchanged and `<30m` resets remain uncapped.
