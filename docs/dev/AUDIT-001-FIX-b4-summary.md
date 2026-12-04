Applied all rules and docs fixes for `AUDIT-001-FIX` batch 4.

### Files changed
- [AGENTS.md](file:///Users/ivanbayu/code/product-workspace-audit-fix/AGENTS.md): routed High-tier existing-file fixes to `agy` (review `agy-neon`, never `Dev Step 1` / `ds-flash`), reserving `Dev Step 1→3` for brand-new scripts/tools; reordered rules 10 and 11.
- [README.md](file:///Users/ivanbayu/code/product-workspace-audit-fix/README.md): aligned approval/Notion sync wording with `approvals.md` and `app-AGENTS.md`, and replaced the dangling architecture handoff reference with links to `AGENTS.md` and `SKILL.md`.
- [documentation.md](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/standards/documentation.md): updated Notion vs. Git conflict precedence to match `app-AGENTS.md` (live Notion wins for Product/UX content, Git wins for everything else).
- [commits.md](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/standards/commits.md): added the `todo.py --sync` exception for `indexes/todos.md` on `main` from `AGENTS.md`.
- [dev.md](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/process/dev.md): routed `Bug fix / small change` in §0 Sizing to `SKILL.md §8 'Bug triage'` (`reproduce → fix → verify → review`).
- [SKILL.md](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/skills/multi-model-pipeline/SKILL.md): aligned §2 tier labels with §1, put `agy` / `agy-med` before `agy-sonnet` in §3 fallback lists, dropped `--web` from UX Step 1 fallback and clarified `--fallback` takes space-separated aliases only, clarified §3 UX desk research ownership, marked UI Step 6 as a single base worker by default plus optional third, aligned Dev intro with Dev Step 2, changed `critique` target to `<changed file or diff>`, restricted `luna-oc` recommendation on Claude limit to non-★ steps (`agy-opus` or wait on ★), fixed `global/skills/multi-model-pipeline/pipeline-log.py` paths, and added the §3 `codex` override + Notion sync note to §8 `fix <file>`.
- [path-b.md](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/skills/multi-model-pipeline/references/path-b.md): updated fallbacks rule to reference `SKILL.md §4` and §3 `codex` override, and put `agy` before `agy-sonnet` in fallback lists.
- [run-log.md](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/skills/multi-model-pipeline/references/run-log.md): clarified `--edit` changes are already in the working tree before `append-run` and `.pipeline/pending/<run_id>.diff` is never applied.
- [bug-fix-pipeline.md](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/skills/multi-model-pipeline/references/bug-fix-pipeline.md): required review on every Medium fix, with `agy-neon` reviewing if `agy-sonnet` authored it.
- [re-entry-maps.md](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/skills/multi-model-pipeline/references/re-entry-maps.md): noted the `SKILL.md §3` `codex` override on PRD/UX `fix` entries.
- [hermes-only.md](file:///Users/ivanbayu/code/product-workspace-audit-fix/docs/dev/hermes-only.md): corrected the `codex` quota override pointer from `SKILL.md §4` to `SKILL.md §3`.

### Verification

`git diff --stat`:
```text
 AGENTS.md                                          |   4 +-
 README.md                                          |   6 +-
 docs/dev/hermes-only.md                            |   2 +-
 global/process/dev.md                              |   2 +-
 global/skills/multi-model-pipeline/SKILL.md        |  34 +++----
 .../references/bug-fix-pipeline.md                 |   2 +-
 .../multi-model-pipeline/references/path-b.md      |   8 +-
 .../references/re-entry-maps.md                    |   4 +-
 .../references/run-log.md                          |   2 +-
 global/standards/commits.md                        |   2 +-
 global/standards/documentation.md                  |   2 +-
 indexes/tasks.json                                 | 104 ++++++++++++++++++++-
 12 files changed, 137 insertions(+), 35 deletions(-)
```

Grep checks per finding:
- `global/standards/documentation.md:25`: `3. Merging does not trigger portfolio release. On conflict, live Notion wins for Product/UX content and Git wins for everything else (per \`global/standards/app-AGENTS.md\`); unresolved conflicts are raised to the user.`
- `AGENTS.md:43`: `  - \`High\`: brand-new scripts/tools → \`Dev Step 1→3\` (review \`agy-neon\`); cross-file behavior changes or \`Medium\` still failing on existing files → \`agy\` (fallback \`agy-sonnet\`, review \`agy-neon\`; never \`Dev Step 1\` / \`ds-flash\`).`
- `global/skills/multi-model-pipeline/SKILL.md:161`: `- Claude's limit hit: on a non-★ \`claude\` step, recommend Luna (\`luna-oc\` when \`codex\` is out), flag it in the log; on a ★ (\`claude-opus\`) step, recommend \`agy-opus\` or waiting for reset; the user decides.`
- `global/skills/multi-model-pipeline/SKILL.md:76-78,128-129` & `references/path-b.md:11,23,34`:
  - `SKILL.md:76`: `| 1 | Swarm ∥: problem hypotheses, users, risks      | ds-flash + luna-oc, third glm-flash        | agy → agy-sonnet            |`
  - `SKILL.md:77`: `| 2 | Draft framing from swarm output                | ds-flash (or codex when reset)             | agy → agy-sonnet → claude   |`
  - `SKILL.md:78`: `| 3 | Critique ∥                                     | ds-flash + glm-flash                       | agy → agy-sonnet            |`
  - `SKILL.md:128`: `| 1 | Swarm ∥: code / tests, per feature           | Medium   | ds-flash (code) + glm-flash (tests)        | agy → agy-sonnet → claude     |`
  - `SKILL.md:129`: `| 2 | Build/test fix loop, max 3 rounds (failures during a build only; bugs → §8) | Medium   | glm-flash                                  | agy-med → agy-sonnet → claude |`
  - `path-b.md:11`: `| 1 | Pin commit, create integration branch                    | Medium   | glm-flash            | agy → agy-sonnet       |`
  - `path-b.md:23`: `| 3 | When user says ready: git fetch, record both commit hashes in log, create ux/<task>-integration | Medium | glm-flash | agy → agy-sonnet |`
  - `path-b.md:34`: `| 1 | Pin commit, create integration branch                          | Medium   | glm-flash                     | agy → agy-sonnet |`
- `SKILL.md:92`: `| 1 | Research, public sources, every claim has a URL (only if gaps)  | Small: agy-med / agy (App/Orca) · Big: agy-neon (App/Orca) + claude --web ∥ | agy-sonnet → claude                                        |`
- `SKILL.md:140`: `Bots: run CLI workers ... passing this step's §3 fallback list verbatim as \`--fallback "<space-separated aliases only>"\` (no \`→\`, notes, or flags; never reordered or invented)`
- `SKILL.md:136`: `- Review: run \`critique <changed file or diff> --task <task-id>\` with the reviewer §3 Dev assigns.`
- `references/run-log.md:61`: `- \`--edit\` changes are already in the working tree before \`append-run\` (append-run records the output file's hash, and runs.jsonl is append-only). \`.pipeline/pending/<run_id>.diff\` is a review record only, never applied.`
- `SKILL.md:228,248`: both point to `global/skills/multi-model-pipeline/pipeline-log.py`.
- `SKILL.md:125`: `Small new features: glm-flash (Step 2 build/test fix loop; fallback agy-med → agy-sonnet → claude) → user approves. Bugs and tweaks on existing code never route here: §8 Bug triage decides the model.`
- `SKILL.md:58-59`: `- Medium case: uses Cheap (\`ds-flash\` / \`glm-flash\`) or Medium (\`agy\` / \`agy-neon\` / \`codex\`) models` / `- High case: stops at High (\`agy-sonnet\` / \`claude\`)`
- `SKILL.md:114`: `| 6 | Swarm ∥: remaining screens, by screen                          | Medium   | luna-oc (single base worker by default; optional third agy on complex screens) | agy-sonnet → claude |`
- `references/bug-fix-pipeline.md:48`: `| Medium | \`agy-sonnet\`, on the diff only, on every Medium fix (if \`agy-sonnet\` authored the fix, \`agy-neon\` reviews) |`
- `references/path-b.md:6`: `Same rules as Path A: fallbacks follow SKILL.md §4 (park and ask unless using the table's \`--fallback\` list)... (While \`codex\` is out, see SKILL.md §3 standing override.)`
- `SKILL.md:272`: `... PRD / UX docs → codex (see §3 standing override while out; app-repo Product/UX fixes sync to Notion on "push" per \`app-AGENTS.md\`) ...`
- `references/re-entry-maps.md:12,20`: `fix PRD.md (codex; see SKILL.md §3 override)` / `fix (codex; see SKILL.md §3 override)`
- `SKILL.md:103`: `- Desk research (the research step in §3 UX): \`agy\` / \`agy-neon\` desk research runs in the Antigravity app or Orca chat (or ask the user to run Claude deep research and wait for the file); the bot delegates \`claude --web\` via \`delegate\` on Big tasks.`
- `global/process/dev.md:18`: `- **Bug fix / small change:** follow \`SKILL.md §8 'Bug triage'\` (reproduce → fix → verify → review). Record what you skipped and why.`
- `global/standards/commits.md:13`: `... Exceptions: (1) Claude Code's user-authorized direct-\`main\` mode... and (2) \`indexes/todos.md\` via \`python3 global/scripts/todo.py ... --sync\` (To-Do Bot exception in \`AGENTS.md\`).`
- `AGENTS.md:58-59`: `10. **No direct source edits (Orca & Hermes):** ...` before `11. **Reply style (all bots):** ...`
- `docs/dev/hermes-only.md:3`: `... codex quota override in \`SKILL.md\` §3) are not listed here.`

### Open / Notes
- `indexes/tasks.json` had pre-existing uncommitted changes in the worktree (not touched by this step).
- VPS-only claims in `docs/dev/hermes-only.md` remain unverified (VPS unreachable), and no commits were made.
