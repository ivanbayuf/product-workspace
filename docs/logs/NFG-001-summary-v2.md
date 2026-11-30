The implementation in `delegate` is already in place (matches the spec, and the main checkout copy is identical), and the task log shows those edits were the previous step. What remains is the test. Let me check the lib helpers I need for the test.
The `delegate` changes are already implemented and verified against the spec. Now I'll create the test file.
Both required checks pass. Quick regression check on the existing fallback test to confirm the guard didn't change other behavior:
All green. Writing the step's log entry per AGENTS.md rule 4 (the task log for NFG-001, not a source file):
## Summary

**Context:** Reading `delegate` and the task log showed the guard implementation was already complete and matches the spec exactly (flag parsing at `global/bin/delegate:50,67`, header docs at lines 26/41, pre-snapshot + post-check with revert at `attempt_run`, and the `policy` branch in the fallback loop ahead of the `tries -lt 2` retry). The remaining step was the test, which did not exist yet.

**Files changed:**
- `global/bin/tests/test-delegate-newfile-guard.sh` (new) — offline test for the ds-flash new-file guard, modeled on `test-delegate-fallback.sh` (same harness, `DELEGATE_TEST_RUN` stub, begin/end case, rows table), using a throwaway git repo in a temp dir; runs delegate with `--edit --no-guard` and no `--project`.
- `docs/logs/NFG-001-summary.md` — appended the step's log entry (AGENTS.md rule 4; task log only, no source files touched).

**Verification:**
- `bash -n global/bin/delegate` → clean.
- `bash global/bin/tests/test-delegate-newfile-guard.sh` → exact output:
  - case A (stub edits tracked file): exit non-zero, content restored to `original line`, output contains `policy:` and names `tracked.txt` — 4 checks pass
  - case B (stub creates new file): exit 0, new file survives, answer kept — 3 checks pass
  - case C (same edit + `--allow-existing`): exit 0, edit stands — 2 checks pass
  - `checks passed: 9, failed: 0` / `ALL CASES PASS`
- Regression: `bash global/bin/tests/test-delegate-fallback.sh` → `checks passed: 179, failed: 0` / `ALL CASES PASS` (one pre-existing harmless `date:` stderr line in that suite, unrelated).

**Left open:** nothing for this step. The `delegate` change itself is uncommitted in the worktree (made by the earlier step); committing/pushing was out of scope per the delegation.
