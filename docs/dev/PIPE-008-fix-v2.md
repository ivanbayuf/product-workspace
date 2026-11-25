Confirmed the bug: lowercase `pm` yields an empty result (no match → 6h fallback) because the case-sensitive `grep -oE ...(AM|PM)` on the time fails. Normalizing the extracted timestamp fixes every downstream step.
Fix applied and verified.

**Files changed**
- `global/bin/orca-kit-lib.sh` — after the codex-pattern extraction (`grep -oiE ... | head -n1`) the match is normalized with `tr 'a-z' 'A-Z'`, so the downstream case-sensitive time/meridiem `grep`/`sed` sees uppercase and `am`/`pm` behaves like `AM`/`PM`.
- `global/bin/tests/test-delegate-fallback.sh` — new case 14 feeding `Dec 3rd, 2026 3:24 pm` (ordinal + lowercase pm) in a quota-labelled line, asserting the same in-test-computed local epoch as the uppercase form.
- `docs/dev/PIPE-008-summary.md` — status/check counts and results table updated (14 cases, 54 checks), plus a note on the uppercase normalization.
- `docs/logs/PIPE-008.md` — appended fix-round entry.

**Verification**
- `bash -n` clean on both changed files.
- Full suite: `case 14 ... pass`, `checks passed: 54, failed: 0`, `ALL CASES PASS`.
- Direct parse: `'Dec 3rd, 2026 3:24 pm'` now yields `1796286240`, identical to `'... 3:24 PM'`.

**Note / open**
- Actual pre-fix behavior on this machine was an empty result (no match → 6h fallback), not the `03:24` epoch the brief described; both are fixed by the same change. Real Codex live responses not tested; review/approval still pending. No commit, no `SKILL.md` change, `.scratch` deleted.
