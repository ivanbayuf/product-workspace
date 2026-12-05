**Files changed**
- [SKILL.md](file:///home/ubuntu/code/worktrees/pipe-047-slim-skill/global/skills/multi-model-pipeline/SKILL.md#L86): restored `Propose a task size` in `#### UX rules` to satisfy `test_role_rules_keep_key_phrases`.

**Before / After (line 86)**
- Before: `- Follow \`ux.md\` (Discover→Define→Develop→Deliver); \`ux-synthesis.md\` sections name their Notion page. Propose task size (\`small\`/\`normal\`/\`big research\`) first, wait for OK.`
- After: `- Follow \`ux.md\` (Discover→Define→Develop→Deliver); \`ux-synthesis.md\` sections name their Notion page. Propose a task size (\`small\`/\`normal\`/\`big research\`) first, wait for OK.`

**Word count**
- `wc -w global/skills/multi-model-pipeline/SKILL.md`: `3755`

**Verification**
- Ran `python3 -m unittest global/scripts/test_soulgen.py` after the edit: 9 tests ran, 8 passed, 1 failed (`test_role_rules_keep_key_phrases`). The `UX` phrase check (`'Propose a task size'`) now passes; the failure moved to the `UI` check (`AssertionError: 'Never state a contrast ratio' not found` in `#### UI rules`).

**Left open**
- [test_soulgen.py](file:///home/ubuntu/code/worktrees/pipe-047-slim-skill/global/scripts/test_soulgen.py#L65) still fails on `UI` (`'Never state a contrast ratio'` missing from `#### UI rules` in `SKILL.md`), left untouched per scope instructions.
- Skipped running other test files outside `global/scripts/test_soulgen.py`; `test_soulgen.py` remains red until the `UI` key-phrase mismatch is resolved.
