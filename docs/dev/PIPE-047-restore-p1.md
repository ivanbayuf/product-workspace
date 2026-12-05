**Files changed**
- [SKILL.md](file:///home/ubuntu/code/worktrees/pipe-047-slim-skill/global/skills/multi-model-pipeline/SKILL.md#L263-L268) — Added bullet `- Change no file until the run is finished and summarized; if something blocks the run, stop and ask.` inside `## Dry runs (observation-only)` to restore the missing clause of rule #135 from [PIPE-047-review-p1.md](file:///home/ubuntu/code/worktrees/pipe-047-slim-skill/docs/dev/PIPE-047-review-p1.md).

**Verification**
- Read back lines 260–271 of [SKILL.md](file:///home/ubuntu/code/worktrees/pipe-047-slim-skill/global/skills/multi-model-pipeline/SKILL.md#L260-L271) and checked `git diff` / `git status --short`: only the single bullet in `## Dry runs (observation-only)` was added; no other rules, headings, wording, `docs/`, or `references/` files were modified.
- Confirmed `wc -w global/skills/multi-model-pipeline/SKILL.md` is `3800` (`4471` total with `references/bug-fix-pipeline.md` at `671`).

**Open**
- Re-run the checklist review to verify `VERDICT: pass` on the restored clause; skipped running a full checklist review here since this step is edit-only, and earlier uncommitted worktree edits remain in place as found.
