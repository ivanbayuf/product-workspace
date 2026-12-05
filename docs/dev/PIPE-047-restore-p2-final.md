- `global/skills/multi-model-pipeline/SKILL.md` — three single-line replacements exactly per spec: restored "Never state a contrast ratio…", "build and tests until green", "`claude` is the last fallback"; no other lines touched.
- `docs/dev/PIPE-047-restore-p2-final.md` — summary file required by spec rule 4 (phrases, word count, test result).

Verified: all three phrases now present in their sections (grep confirmed at lines 104, 120, 122); `pytest global/scripts/test_soulgen.py -q` → `9 passed in 0.09s` (covers `test_role_rules_keep_key_phrases`); `wc -w` SKILL.md = 3766. Worktree check: branch `dev/pipe-047-slim-skill`, not `main`, separate git dir.

Left open: nothing for this step — no commit/push (per instructions); larger PIPE-047 diff remains with the dev owner.
