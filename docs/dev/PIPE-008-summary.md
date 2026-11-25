# PIPE-008 summary: parse the codex usage-limit reset time

Status: implementation complete; full suite passes (14 cases, 54 checks, 0 failures).
No `SKILL.md` change, no commit, nothing written to `~/.config`.

## What changed

| File | Change | Why |
|---|---|---|
| `global/bin/orca-kit-lib.sh` | Added a final pattern to `parse_reset_epoch` for abbreviated-month + ordinal-day + year + 12h AM/PM timestamps, parsed in the machine's LOCAL time. Existing ISO / bare-date / bare-UTC-time rules are untouched and still tried first. Updated the function's comment. | Read the real codex limit message that previously fell back to 6h. |
| `global/bin/tests/test-delegate-fallback.sh` | Added case 12 (the exact real line, curly apostrophe included) expecting the local epoch of `2026-12-15 15:24:00` computed in-test with `date -j -f`; added case 13 as an explicit ISO-UTC no-regression assertion. | Brief deliverable; TZ-independent expectation, UTC behaviour preserved. |

## How the new pattern works

- Tried only after the existing ISO date-time, bare-date and bare `HH:MM UTC|GMT|Z` rules miss.
- Matches `(Jan|Feb|...|Dec)[a-z]* <day>(st|nd|rd|th)?,? <year> <H:MM> (AM|PM)` case-insensitively, so full month names, a bare day, and optional comma all work. The ordinal suffix is optional and discarded.
- The extracted timestamp is normalized to uppercase (`tr 'a-z' 'A-Z'`) right after extraction, so lowercase `am`/`pm` is parsed exactly like `AM`/`PM` (the downstream time/meridiem regexes are case-sensitive).
- Month name is mapped to `01..12` in a `case`. Day and hour are zero-padded and parsed with `date -j -f "%Y-%m-%d %H:%M:%S" ... "+%s"` **without** `-u`, so it uses the machine's local timezone.
- 12h conversion: `12 AM -> 00`, `12 PM -> 12`, other `PM -> +12`, other `AM -> as-is`.
- Curly apostrophes elsewhere in the message (e.g. `You’ve`) are ignored: `grep`/`sed` only extract the timestamp substring, so no ASCII-only assumption is made about the rest of the input.
- No match -> returns nothing, so the caller keeps its 6h default.

## Test results

Run: `bash global/bin/tests/test-delegate-fallback.sh` — offline, no model calls, state under `./.scratch/` (cleaned on exit). `bash -n` is clean on both changed files.

| # | Case | Result |
|---|---|---|
| 0 | precheck: lib honors caller KIT_HOME (isolation) | pass |
| 1 | quota, parseable reset -> note saved, next model, switch logged | pass |
| 2 | reset passed (fake clock) -> original first, note cleared, return logged | pass |
| 3 | quota, unparseable reset -> note expires in 6h | pass |
| 4 | temporary 5xx -> one retry, then next for this call, no note | pass |
| 5 | unknown error -> treated as temporary | pass |
| 6 | guard (a): free model skipped on raw inputs, next allowed used | pass |
| 7 | guard (b): ★ step, claude-opus fails -> park, no switch | pass |
| 8 | guard (c): all entries blocked -> park, non-zero exit | pass |
| 9 | no `--fallback` -> unchanged single-model failure | pass |
| 10 | blocked model skipped at call start | pass |
| 11 | quota, numeric offset -> UTC deadline shifted by the offset | pass |
| 12 | codex usage-limit line (ordinal day, local 12h) -> local epoch | pass |
| 13 | no regression: ISO UTC reset -> same UTC epoch | pass |
| 14 | codex line lowercase pm (ordinal day) -> same local epoch as PM | pass |

`checks passed: 54, failed: 0` — `ALL CASES PASS`.

The local-time expectation in case 12 is computed with the same call the parser uses
(`date -j -f "%Y-%m-%d %H:%M:%S" "2026-12-15 15:24:00" "+%s"`), so the test is timezone-independent.
On this machine (TZ `WIB`, `+0700`) that epoch is `1797323040`.

## Open / not done

- Real-model verification was not run (offline tests only, per the brief).
- No commit, no `SKILL.md` change.
