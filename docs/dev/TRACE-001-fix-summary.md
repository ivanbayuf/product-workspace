The current diff confirms the block exists but bullet 1 lost the em dash (uses a comma) and bullet 3 says "Ivan". Let me read the exact block.
Now the verification run: diff, uniqueness grep, and files-changed check.
## Summary

**Files changed:**
- `global/process/prd.md` — Traceability block fixes: bullet 1 restored to spec wording (em dash `single entry point — do not duplicate`) plus one-line clause "Git is canonical, Notion is the published mirror, and this rule does not override global/standards/documentation.md."; bullet 3 `ask Ivan what to do` → `ask the user what to do`. Bullets 2 and 4 untouched; block still at `#### Traceability` (lines 288–292), at the end of `### 22. Execution rules`, before `### 23. Status tracker`.

**Reproduce (before):** current block had bullet 1 with `single entry point, do not duplicate` (comma, no em dash) and bullet 3 said `ask Ivan what to do` (shown in the pre-edit `git diff -- global/process/prd.md` above).

**Verification (after):**
- `git diff -- global/process/prd.md`: 6 insertions, block with em dash + Git-canonical clause and `ask the user` (pasted above).
- Grep `single entry point` across `global/`: exactly 1 occurrence — `global/process/prd.md` line 289 (pasted above).
- `git diff --name-only`: `global/process/prd.md` is the only rules file changed; all other entries are the pre-existing unrelated working-tree changes already present before this step (confirmed unchanged from the pre-step listing).
- File lock claimed and released via `global/scripts/tasklock.py` for TRACE-001.

**Left open:** No commit or push (per instruction). No log entry written to `docs/logs/TRACE-001.md` because the delegation forbade touching any file other than `prd.md` — the dev owner may want to append one.
