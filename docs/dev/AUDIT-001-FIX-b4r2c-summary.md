Fixed all 7 Top issues from [2026-12-04-agy-neon-2.md](file:///Users/ivanbayu/code/product-workspace-audit-fix/docs/dev/critiques/2026-12-04-agy-neon-2.md) while keeping the round-1 doc fixes:

- [AGENTS.md](file:///Users/ivanbayu/code/product-workspace-audit-fix/AGENTS.md#L43) — switched High existing-file review from `agy-neon` to `agy-sonnet` (cross-family), with park & ask (`codex` when reset) if `agy-sonnet` authored or is blocked.
- [bug-fix-pipeline.md](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/skills/multi-model-pipeline/references/bug-fix-pipeline.md#L48) — replaced `agy-neon` Medium fallback review with park & ask (`codex` when reset) when `agy-sonnet` authored or is blocked, and dropped `because it touched a shared submit hook` from line 95.
- [SKILL.md](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/skills/multi-model-pipeline/SKILL.md) — clarified `claude --web` has no non-`claude` CLI fallback (lines 92, 140), applied the brand-new vs. existing-file split to §8 Dev Major (line 300), changed UI Step 6 to `optional second worker agy` and noted it in §3 (lines 64, 114), updated `pipeline-log.py` paths for app repos to `~/code/product-workspace/global/skills/multi-model-pipeline/pipeline-log.py` (lines 228, 248), and aligned §2 `Medium case`, §3 Dev intro, and §6 typo Notion sync (lines 58, 125, 214).

Verified with `git diff --stat` (on the 3 target files; 25 other files in the worktree were already modified from prior batches) and one `grep` per fixed line:

```text
 AGENTS.md                                          |  4 +--
 global/skills/multi-model-pipeline/SKILL.md        | 40 +++++++++++-----------
 .../references/bug-fix-pipeline.md                 |  4 +--
 3 files changed, 24 insertions(+), 24 deletions(-)
```

- Issue 1 (`SKILL.md:92`, `SKILL.md:140`): `92:| 1 | Research, public sources, every claim has a URL (only if gaps)  | Small: agy-med / agy (App/Orca) · Big: agy-neon (App/Orca) + claude --web ∥ | agy-sonnet → claude (\`claude --web\` has no non-\`claude\` CLI fallback: park & ask, or run \`agy-sonnet\` in App/Orca) |`
- Issue 2 (`AGENTS.md:43`, `bug-fix-pipeline.md:48`): `AGENTS.md:43:  - \`High\`: brand-new scripts/tools → \`Dev Step 1→3\` (review \`agy-neon\`); cross-file behavior changes or \`Medium\` still failing on existing files → \`agy\` (fallback \`agy-sonnet\`, review \`agy-sonnet\` — or park & ask, \`codex\` when reset, if \`agy-sonnet\` authored or is blocked; never \`Dev Step 1\` / \`ds-flash\`).`
- Issue 3 (`SKILL.md:300`): `300:| **High** | ... | **UI High:** ...<br>**Dev Major:** brand-new scripts/tools → **Full Dev pipeline** (\`Step 1→3\`, review \`agy-neon\`); existing files → **\`agy\`** (fallback **\`agy-sonnet\`**, park & ask before **\`claude\`**; review **\`agy-sonnet\`**, or park & ask / \`codex\` when reset if \`agy-sonnet\` authored or is blocked; never \`Dev Step 1\` / \`ds-flash\`).<br>... |`
- Issue 4 (`SKILL.md:64`, `SKILL.md:114`): `114:| 6 | Swarm ∥: remaining screens, by screen                          | Medium   | luna-oc (single base worker by default; optional second worker agy on complex screens) | agy-sonnet → claude |`
- Issue 5 (`SKILL.md:228`, `SKILL.md:248`): `228:Implementation: \`~/code/product-workspace/global/skills/multi-model-pipeline/pipeline-log.py\` (\`global/skills/multi-model-pipeline/pipeline-log.py\` inside \`product-workspace\`; see \`references/invoking-workers.md\` for how to call worker CLIs and pass JSON args to it).`
- Issue 6 (`bug-fix-pipeline.md:95`): `95:Stage 4: each worker reruns its repro and pastes the output. Stage 5: \`ds-flash\` reviews the Minor diff; \`agy-sonnet\` reviews the Medium diff.`
- Issue 7 (`SKILL.md:58`, `SKILL.md:125`, `SKILL.md:214`): `58:- Medium case: uses Cheap (\`ds-flash\` / \`glm-flash\` / \`luna-oc\`) or Medium (\`agy-med\` / \`agy\` / \`agy-neon\` / \`codex\`) models`

Left open: no commits made; task log [AUDIT-001-FIX-B4.md](file:///Users/ivanbayu/code/product-workspace-audit-fix/docs/logs/AUDIT-001-FIX-B4.md) was not modified.
