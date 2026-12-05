### Files Changed
- [bug-fix-pipeline.md](file:///private/tmp/pipe-047/global/skills/multi-model-pipeline/references/bug-fix-pipeline.md#L68): Deleted only the trailing `## Worked example` section (heading, blank separator line, and single explanatory paragraph; `-4` lines) to bring the file under the 700-word target; lines 1–68 (all rules, Stage 0–Stage 6 including all Stage 2 bullets, Fallbacks, and Hard stops) were left untouched.

### Verification
Ran `wc -w global/skills/multi-model-pipeline/references/bug-fix-pipeline.md && git diff --stat` after the edit (`671` <= `700`):

```text
671
 docs/dev/PIPE-047-rules.md                         | 194 ++++++++++
 docs/logs/PIPE-047.md                              |  37 ++
 global/skills/multi-model-pipeline/SKILL.md        | 412 +++++++++------------
 .../references/bug-fix-pipeline.md                 |  85 ++---
 .../multi-model-pipeline/references/commands.md    |  18 +
 .../multi-model-pipeline/references/run-log.md     |   3 +
 6 files changed, 448 insertions(+), 301 deletions(-)
```

Confirmed via `edit_file` (`+0/-4` lines at line 68) and `git diff -- global/skills/multi-model-pipeline/references/bug-fix-pipeline.md` that no rule text was modified.

### Open / Notes
- Changes remain uncommitted in the working tree as requested (no commit, push, or PR performed).
- Skipped re-checking `SKILL.md` word count or running the 10-scenario behavior equivalence test since this step covered only the `Worked example` deletion; risk: none beyond any pre-existing uncommitted PIPE-047 edits in the worktree.
