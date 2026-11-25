# PIPE-008 brief: parse the codex usage-limit reset time

Extend `parse_reset_epoch` in `global/bin/orca-kit-lib.sh` to read this REAL codex limit message, which currently falls back to 6 hours:

    You've hit your usage limit. Upgrade to Plus to continue using Codex (https://chatgpt.com/explore/plus), or try again at Dec 15th, 2026 3:24 PM.

Requirements:
- The day has an ordinal suffix (15th) — accept st/nd/rd/th (and a bare day).
- There is no timezone in the message: parse it in the MACHINE'S LOCAL time (no -u, no TZ override) — unlike the existing UTC rules.
- The message may use a curly apostrophe (’) — do not assume ASCII-only input.
- Month is an abbreviated name (Dec). Map Jan..Dec to 1..12 yourself.
- Time is 12-hour with AM/PM (3:24 PM -> 15:24; 12 AM -> 00; 12 PM -> 12).
- Keep ALL existing formats working unchanged: ISO date-time (with/without Z, numeric offsets applied), bare date (midnight UTC), bare HH:MM UTC/GMT/Z. Try the new pattern only after the existing ones miss.
- If nothing parses, return nothing (the caller keeps its 6h default).
- bash 3.2 compatible, BSD date only, no new dependencies.

Tests — extend global/bin/tests/test-delegate-fallback.sh:
- Add a case using THIS EXACT line (curly apostrophe included: You’ve …) as the injected error; expect the note's epoch to equal the local-time epoch of 2026-12-15 15:24:00 (compute the expected value with the same `date -j -f` call in the test, not a hardcoded number, so it is TZ-independent).
- Also assert an existing UTC case still stores the same epoch as before (no regression), and re-run the whole suite — every case must pass.

Hard environment rules: stay inside the worktree root for every command (never /tmp or ~/.config — permission auto-reject kills the run; use ./.scratch/ and clean it). BSD date only. Do not touch SKILL.md. Do not commit. Update docs/dev/PIPE-007-summary.md? NO — leave it; note your change in docs/logs/PIPE-008.md (append your own entry) and summarize in docs/dev/PIPE-008-summary.md (what changed, how the new pattern works, test results table).
