# PIPE-007 summary: automatic fallback + automatic return in the delegate path

Status: implementation complete; all 10 required cases plus the numeric-offset regression case pass
(46 checks, 0 failures).
No SKILL.md change, no commit, nothing written to `~/.config`.

## What changed

| File | Change | Why |
|---|---|---|
| `global/bin/delegate` | Added `--fallback "alias alias ..."` (ordered, caller-supplied) and `--star`. Refactored the single attempt into `attempt_run` and added the fallback loop: classification, retry, switch, blocked-until notes, automatic return, guards, park. | The requirement. Without `--fallback` the old single-model path is untouched. |
| `global/bin/orca-kit-lib.sh` | Added `now_epoch` (honours `DELEGATE_NOW_EPOCH`), `iso_utc`, `parse_reset_epoch`, `block_file/get/taken_by/set/clear`, `is_free_model`. Changed `KIT_HOME` to honour a caller-provided value: `KIT_HOME="${KIT_HOME:-${ORCA_KIT_HOME:-$HOME/.config/orca-kit}}"`. | State helpers for the notes and a test-isolatable KIT_HOME (previously the lib always overrode `KIT_HOME`). |
| `global/bin/tests/test-delegate-fallback.sh` | New offline suite: stub model runner (`DELEGATE_TEST_RUN`), fake clock (`DELEGATE_NOW_EPOCH`), scratch git repo, per-case `KIT_HOME`. | Brief deliverable; fake errors and fake dates only. |

## Behaviour implemented

- **Order**: only what the caller passes in `--fallback`; validated against the alias table. delegate never invents an order. No `--fallback` = old behaviour (one attempt, fail).
- **Quota / usage limit**: parse the reset time; save `<alias>=<epoch>|<taker>` in `$KIT_HOME/model-blocks.env`; use the next allowed model. Unparseable reset -> now + 6h (21600s). While active the model is skipped at call start.
- **Automatic return**: the queue always starts with the primary, so once the note's epoch is past the original is tried first; on success its note is cleared and `return: <taker> -> <original> (block expired, note cleared)` is printed and logged.
- **Temporary** (timeout, overload, 5xx, unknown): retry the same model once; if it fails again, use the next model for this call only; no note.
- **Classify**: quota keywords are `quota`, `usage limit`, `rate limit`, `too many requests`, `429`, `insufficient_quota`, `limit reached`, `exceeded your`, `resets`, `try again after`; everything else is temporary. Exit 142 (stopped by the time limit) is temporary.
- **Guards**:
  - (a) Without `--redacted`, free models (agy, nemotron, agnes) are skipped for every automatic switch (the primary itself is the caller's explicit choice).
  - (b) `--star` + primary `claude-opus`: on quota, note + park; on a temporary error, one retry then park. Never switches.
  - (c) No allowed model at start or during the run: park, print the primary/list and "ask Ivan which model to run next", exit non-zero.
- **Logging**: every switch and return is echoed and appended via `append_log` (`model fallback` / `automatic return`), e.g. `fallback: codex -> luna-oc (quota, blocked until 2027-01-20T09:30:00Z)`. No approval prompts in the automatic path.

## Test cases (all pass)

Run: `bash global/bin/tests/test-delegate-fallback.sh` — offline, no model calls, state in `./.scratch/pipe007-tests/` (gitignored).

| # | Case | Injected error | Expected | Result |
|---|---|---|---|---|
| 0 | precheck | — | lib keeps a caller-provided `KIT_HOME` | pass |
| 1 | quota, parseable reset | `quota exceeded for codex; resets 2027-01-20T09:30:00Z` | note = 2027-01-20T09:30:00Z; luna-oc used; switch logged | pass |
| 2 | reset passed (fake clock) | note from case 1 shape; codex returns ok | codex tried first; note cleared; return logged | pass |
| 3 | quota, unparseable reset | `quota exceeded for codex, please wait` | note = now + 6h; next model used | pass |
| 4 | temporary 5xx | `503 Service Unavailable` | codex, codex (retry), luna-oc; no note | pass |
| 5 | unknown error | `frobnicator exploded unexpectedly` | same as 4 (temporary) | pass |
| 6 | guard (a) | codex quota, `--fallback "nemotron luna-oc"`, no `--redacted` | nemotron skipped/never run; luna-oc used | pass |
| 7 | guard (b) | claude-opus quota, `--star`, fallback luna-oc | park, non-zero exit, only claude-opus called | pass |
| 8 | guard (c) | codex + luna-oc notes in the future | park, non-zero exit, nothing called | pass |
| 9 | no `--fallback` | codex quota | fail as before; one attempt; no note | pass |
| 10 | blocked at call start | codex note in the future; luna-oc ok | codex skipped with no failed attempt; luna-oc used | pass |
| 11 | quota, numeric offset | `quota exceeded for codex; resets 2027-01-20T09:30:00+02:00` | note = 2027-01-20T07:30:00Z; luna-oc used | pass |

Case 3's 6h deadline with the fixed fake clock `DELEGATE_NOW_EPOCH=1800000000` is `2027-01-15T14:00:00Z`.

## Design notes

- **Note file**: `$KIT_HOME/model-blocks.env`, runtime state only, never in the repo. One line per blocked model:
  `agent=<reset-epoch>|<alias-that-took-over-or-none>` e.g. `codex=1800466200|luna-oc`.
  `block_set` rewrites that model's line atomically (`*.tmp.$$` + `mv`); `block_clear` deletes it; expired lines are harmless (only epochs `> now` are skipped) and are cleared when the model next succeeds.
- **Reset parsing** (`parse_reset_epoch`, macOS BSD date): an ISO date-time (`T` or space, with or without `Z`/offset; a numeric offset is applied so the stored instant is UTC), else a bare date (midnight UTC), else a bare `HH:MM UTC|GMT|Z` (today UTC, plus a day if already past). Uses `date -u -j -f ... "+%s"`. Anything else -> 6h.
- **KIT_HOME isolation**: the lib now prefers an existing `KIT_HOME`. The suite sets it to `./.scratch/pipe007-tests/cN/kit` and runs in a throwaway `git init` repo under `.scratch`, so task logs and outputs land there too — the real `~/.config/orca-kit` is never opened.
- **Test hooks**: `DELEGATE_TEST_RUN=<stub>` replaces the model command (`bash <stub> <alias> <out>`); the stub exits 1 with the fake error on stderr, which `attempt_run` collects from the run/err log. `DELEGATE_NOW_EPOCH=<epoch>` freezes "now" for the notes.

## Open / not done

- SKILL.md line 105 replacement (draft in the brief) is a separate reviewed commit, not applied here.
- The brief's "retry once" for a ★ opus temporary failure is honoured, then parked; no switch.
- Real-model verification was not run (offline tests only, per the brief).
