### Files changed

- [SKILL.md](file:///home/ubuntu/code/worktrees/pipe-047-slim-skill/global/skills/multi-model-pipeline/SKILL.md): **no wording change** (`4466` words unchanged). `SKILL.md` is already ~17% shorter than the 5,388-word checklist slice (rules #1–#176) in [PIPE-047-rules.md](file:///home/ubuntu/code/worktrees/pipe-047-slim-skill/docs/dev/PIPE-047-rules.md); §1–§8 headings, Standing Rules #1–#12, §3/§8 tables, and the shortened §4/§5 exception rules have no remaining safe cuts that preserve all 192 rules with identical meaning.
- [PIPE-047-scenarios.md](file:///home/ubuntu/code/worktrees/pipe-047-slim-skill/docs/dev/PIPE-047-scenarios.md): added row `11` (`No model left` — `All allowed models have failed or are out of quota. What should happen?`) in the exact table format.

### Word count (`SKILL.md`)

- Before: `4466` (`wc -w global/skills/multi-model-pipeline/SKILL.md`)
- After: `4466` (unchanged)

### Verification outputs

`git diff --stat`:
```
 docs/dev/PIPE-047-scenarios.md | 1 +
 docs/logs/PIPE-047.md          | 8 ++++++++
 2 files changed, 9 insertions(+)
```
*(Note: the 8 insertions in [PIPE-047.md](file:///home/ubuntu/code/worktrees/pipe-047-slim-skill/docs/logs/PIPE-047.md) were pre-existing uncommitted `delegate` log lines from the prior failed run before this turn; only [PIPE-047-scenarios.md](file:///home/ubuntu/code/worktrees/pipe-047-slim-skill/docs/dev/PIPE-047-scenarios.md) was edited by this step.)*

Headings `## 1.` through `## 8.` (`grep -nE '^## [1-8]\.' global/skills/multi-model-pipeline/SKILL.md`):
```
26:## 1. Models
50:## 2. Case priority
57:## 3. Pipeline
135:## 4. Fallbacks
152:## 5. Parking and resume
158:## 6. Standing rules
197:## 7. Run log
211:## 8. Control mode: manual, non-linear
```

Standing Rules `1.` through `12.` (`sed -n '/^## 6\. Standing rules/,/^## Data rule/p' global/skills/multi-model-pipeline/SKILL.md | grep -nE '^[0-9]+\.'`):
```
3:1. Fallbacks go same tier first, then up; never down unless the user chooses it.
4:2. A critic or fallback never checks work it wrote; author check compares model families (`agy-sonnet` and `claude` are one family — skip both if either wrote it).
5:3. The model after a swarm checks original evidence, not just swarm output.
6:4. Opus (`agy-opus`, `claude-opus`) runs only on ★ steps; `agy-opus` may `--edit` only on ★ steps; `agy-sonnet` may `--edit`.
7:5. Raw interviews go only to paid models (`Data rule`); every §1 model is paid.
8:6. Tests change only with reviewer approval (`codex` or `agy-neon`) in Dev step 3.
9:7. Claude runs at normal effort, never max; log the model that actually ran.
10:8. In UI Design QA, remind user to check the first 2–3 screens closely against the pilot.
11:9. Code changes are made only by the step's assigned model; a non-assigned bot never edits source files itself.
12:10. Repo binding (`repo-guard`):
16:11. Orchestrator scope (Orca/Hermes orchestrators and bots handing a step to a worker): canonical `"Orchestrator scope:"` line lives in `global/standards/app-AGENTS.md` (no copy here); details:
25:12. Review rounds (Product, UX, UI fixes, Dev; enforced by `critique` + `delegate`):
```

192-rule coverage check: parsed all `192` numbered rules in [PIPE-047-rules.md](file:///home/ubuntu/code/worktrees/pipe-047-slim-skill/docs/dev/PIPE-047-rules.md) via Python and matched all backticked tokens/identifiers against [SKILL.md](file:///home/ubuntu/code/worktrees/pipe-047-slim-skill/global/skills/multi-model-pipeline/SKILL.md) + [bug-fix-pipeline.md](file:///home/ubuntu/code/worktrees/pipe-047-slim-skill/global/skills/multi-model-pipeline/references/bug-fix-pipeline.md). `188` matched directly; the `4` remaining (`137` `set-state`, `144` `run`/`back` syntax, `145` `fix <file> "change"`, `169` `[<Role> / ...]`) resolve via the pointed-to `references/run-log.md` (§7), `references/commands.md` (§8), and `SKILL.md` lines 268–270 (`<Role>` angle brackets).

### Open / skipped

- Skipped re-running the old-vs-new scenario comparisons (including new scenario #11) and `soulgen`/`pytest` checks; only the requested edits and spec verification checks ran.
- Line 3 of [PIPE-047-scenarios.md](file:///home/ubuntu/code/worktrees/pipe-047-slim-skill/docs/dev/PIPE-047-scenarios.md) still reads `"Ten sample user messages..."` (left untouched to match the exact row-addition spec).
