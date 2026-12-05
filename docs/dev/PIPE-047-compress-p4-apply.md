Now verifying each old string occurs exactly once in the target file before editing:
All six old strings match exactly once, and I'll now confirm the live file is byte-identical to the checkpoint before applying the edits.
Now the five verification commands:
The `git diff` vs HEAD is large because the round-3 restoration (3900w) was never committed — the working tree was already dirty before my edits. Verifying my six edits in isolation by diffing against the frozen checkpoint:
The full diff output was suppressed; running it plain:
rtk is suppressing the diff output; using plain git:
Diff vs frozen checkpoint contains exactly the six edits. Writing the --out report:
# PIPE-047 round 4 apply — done

## Files changed
- `global/skills/multi-model-pipeline/SKILL.md` — applied exactly the six approved mechanical edits P1/P2/P3/P4/P5/P7 from `.p4-apply-spec.md`; every other byte unchanged (P6 not applied, M1/M2/M3 untouched).
- `docs/dev/PIPE-047-apply-p4-report.md` — new `--out` report: one line per edit, pasted verification outputs, final counts (no --out path was passed in, so used the task's `docs/dev/` convention).

## Verification
- Pre-check: live SKILL.md was sha256-identical to the frozen checkpoint (`89eb72f2…`); each old string matched exactly once before editing.
- `wc -w -c` → 3860 words / 26016 bytes (spec-matched projection −40w/−228b).
- Diff vs frozen checkpoint: exactly 6 added / 6 deleted, containing only the six edits; frozen checkpoint, other baselines, and references untouched (sha256 re-confirmed).
- New strings each occur exactly once; old strings gone (`grep -cF`).

## Left open
- **Spec caveat:** `git diff --numstat` vs HEAD is 126/137, not 6/6 — the round-3 restoration is uncommitted in this worktree, so the HEAD-relative diff includes pre-existing round-3 changes. The checkpoint-relative diff (6/6) is the correct baseline check; documented in the report.
- No checklist review, regression, or Opus gate on the new candidate (out of scope); Opus still blocked until 2026-12-07T04:31:01Z; P6 + keep-not-duplicate decisions still pending Opus review.
- No commit/push made.
