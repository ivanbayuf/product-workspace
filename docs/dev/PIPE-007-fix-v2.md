I'll start by reading the inputs and understanding the current state.
Now I'll fix `parse_reset_epoch` to apply numeric offsets.
## Fix round summary (PIPE-007)

Files changed:
- `global/bin/orca-kit-lib.sh:42` — `parse_reset_epoch` now applies numeric offsets (UTC = clock minus offset; `Z`/none unchanged); BSD date, bash 3.2.
- `global/bin/tests/test-delegate-fallback.sh` — removes `.scratch/pipe007-tests` on EXIT and INT/TERM; added case 11 (`+02:00` → `07:30Z`).
- `docs/dev/PIPE-007-hermes-launcher-spec.md:45` — blocked-until store now matches the code: leading epoch decides, malformed tail doesn't invalidate, expired records ignored/cleaned on success.
- `docs/dev/PIPE-007-summary.md` — status counts, parse note, and test table row 11.
- `docs/logs/PIPE-007.md` — fix-round entry citing the review.

Verification:
- `bash -n` clean on both touched scripts.
- Full offline suite: **46/46 checks, 11/11 cases pass**, exit 0.
- Manual parse check: `+02:00`/`+0200` → `07:30Z`, `-05:00` → `14:30Z`, `Z` and no-offset → `09:30Z`.
- After the run `.scratch/pipe007-tests` is absent; `git status` shows only the intended edits plus pre-existing pipeline files. No SKILL.md change, no commit, no `~/.config` access.

Left open: review item 6's §4 SKILL.md wording conflicts (batch/swarm/critique approval, heading) are out of this step's scope — SKILL.md remains untouched.
