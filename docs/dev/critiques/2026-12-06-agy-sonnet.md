## Issues

1. [FOLLOW-UP] The SKILL.md wording is ambiguous.
   - Evidence: `SKILL.md` line 132 now reads "(parsed reset time, cap 30m)", with no mention of the unparseable case. The old text said "else 6h".
   - Why it matters: a reader can't tell that an unknown reset now defaults to 30m.
   - Fix: write "parsed reset time capped at 30m; unknown reset = 30m".

2. [FOLLOW-UP] Case 15 reuses `CAP12_EPOCH`, which is defined in case 12.
   - Evidence: `ck "note capped at now+30m" "$CAP12_EPOCH"` in case 15. Both cases use the fake clock 1765000000.
   - Why it matters: the test breaks silently if case 12 changes or is removed.
   - Fix: define a local `CAP15_EPOCH`.

3. [FOLLOW-UP] No test covers the exact cap boundary. A parsed reset equal to `now+1800` is untested. The tests cover only resets far above the cap (cases 1, 11, 12, 15) and a 10m reset (case 62). The `-gt` comparison is correct as written, so this is low risk.

4. [FOLLOW-UP] A parsed reset in the past or at `now` is not floored. That is not a regression, since the old code behaved the same way. It would only matter if past resets turn out to be possible.

I found no security, data-loss or regression issues.
- `quota_block_reset` is defined before both call sites.
- It uses the same command-substitution pattern as before, so `set -e` behaviour is unchanged.
- `parse_reset_epoch` is untouched.
- The earlier assertions on parsed reset times (cases 1, 11, 12, 15) are replaced by the cap, but case 62 covers parsing directly.

## Keep (max 3)
- The single shared helper replaces both duplicated `block_set` reset computations.
- Case 62 tests `parse_reset_epoch` directly, including bad and empty input.
- `parse_reset_epoch` is left untouched, so the fix has a small blast radius.

## Confidence
Fairly high. I read only the diff and ran no tests. The reported 335/28/53/33 pass counts are the author's own claims, so I couldn't confirm them. I also couldn't confirm that `now_epoch` and `parse_reset_epoch` exist in the sourced lib, but the author's test run implies they do.

VERDICT: pass
