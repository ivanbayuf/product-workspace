I'll read the inputs first.
Applied `docs/dev/PIPE-005-fix.patch` with `git apply` from the repo root; nothing else was edited and nothing was committed.

**Files changed**
- `global/bin/fallback` — codex failure now routes to `${CODEX_FALLBACK:-luna-oc}`, option 2 reads the next alias from the step's §4 list, and the log note records the automatic takeover; unset-var warning added.
- `global/config/models.env` — adds `CODEX_FALLBACK="luna-oc"` with the SKILL.md §4 reference.

**Verified**
- `git diff --stat`: exactly 2 files, +14/−5, matching the patch hunks.
- `bash -n global/bin/fallback` → exit 0 (49 lines).

**Left open**
- `docs/logs/PIPE-005.md` does not exist, so no latest task-log entry could be read for context (unknown); per instructions no log entry was written.
- Did not run the script interactively; only syntax was checked.
