## PIPE-008 complete

**Files changed**
- `global/bin/orca-kit-lib.sh` — added a final `parse_reset_epoch` pattern for abbreviated-month + ordinal day + year + 12h AM/PM, parsed in machine LOCAL time; existing UTC formats keep priority; no match returns nothing.
- `global/bin/tests/test-delegate-fallback.sh` — case 12 uses the exact real line (curly apostrophe) expecting the local epoch computed in-test via `date -j -f`; case 13 asserts the ISO-UTC epoch is unchanged.
- `docs/dev/PIPE-008-summary.md` — what changed, how the pattern works, results table.
- `docs/logs/PIPE-008.md` — appended this step's entry.

**Verified**
- `bash -n` clean on both changed scripts.
- Full suite: 13 cases, 51 checks, 0 failures (`ALL CASES PASS`); local TZ WIB +0700 gives 1797323040 for 2026-12-15 15:24.
- No commit, no SKILL.md change, no `~/.config` access; `.scratch` removed.

**Open**
- Independent review and user approval not done (offline tests only, per brief).

Left untouched: `docs/dev/PIPE-008-fix.md` (pre-existing empty file) and `PIPE-007-summary.md`. Risk: real-model error text was not exercised live; only the exact brief line plus synthetic cases.
