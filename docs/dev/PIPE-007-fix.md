I'll read the brief and task log first.
Done — PIPE-007 resumed and finished.

**Files changed**
- `global/bin/delegate` — added `--fallback`/`--star`, `attempt_run` refactor, quota/temporary classification, retry, switch + automatic-return loop, blocked-note handling, guards (a/b/c), park; guard (b) keeps the one retry then parks.
- `global/bin/orca-kit-lib.sh` — blocked-until store (`$KIT_HOME/model-blocks.env`), `parse_reset_epoch`, `now_epoch`/`iso_utc`, `is_free_model`; `KIT_HOME` now honours a caller-provided value (`KIT_HOME="${KIT_HOME:-${ORCA_KIT_HOME:-$HOME/.config/orca-kit}}"`).
- `global/bin/tests/test-delegate-fallback.sh` — offline suite: 10 required cases + a KIT_HOME-isolation precheck, stub runner, fake clock, BSD date, scratch git repo.
- `docs/dev/PIPE-007-summary.md` — changes, test table (all pass), design notes.
- `docs/dev/PIPE-007-hermes-launcher-spec.md` — launcher spec (inputs, classes, store, return, guards, logging, park).
- `docs/logs/PIPE-007.md` — appended did/found/next entry.

**Verified**
- `bash -n` on delegate, lib and test: clean.
- `bash global/bin/tests/test-delegate-fallback.sh`: 42/42 checks, 10/10 cases pass, exit 0.
- All state stayed in `./.scratch` (now removed); `~/.config` untouched; no SKILL.md edit, no commits.

**Open**
- SKILL.md line 105 replacement remains a separate orchestrator/Ivan-approved commit.
- Real-model behaviour was not exercised (offline tests only, per the brief).
