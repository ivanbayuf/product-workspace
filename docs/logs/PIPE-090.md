# Task log: PIPE-090

## 2026-12-08 16:22 · dev · orchestrator · start PIPE-090
- Read: `global/skills/multi-model-pipeline/SKILL.md`, `global/skills/multi-model-pipeline/references/figcraft.md`, `global/bin/figcraft-snapshot` (base commit `df7a08f`)
- Did: Created worktree `~/code/product-workspace-pipe-090` (`dev/pipe-090-remove-figcraft`), claimed locks, prepared `--tier cheap --edit` step to remove FigCraft from pipeline files and Mac CLI MCP configs
- Found: —
- Decided: Ivan approved ("go remove both") removing FigCraft from both `product-workspace` pipeline files (`SKILL.md`, `references/figcraft.md`, `global/bin/figcraft-snapshot`, `~/.local/bin/figcraft-snapshot`) and Mac CLI MCP configs (`opencode.json`, `.claude.json`, `.claude/settings.json`, `mcp_config.json`, `config.toml`)
- Next: Run `delegate --tier cheap --edit`, verify tests, then cross-family read-only review
- Status: in progress

## 2026-12-08 16:28 · dev (delegated) · antigravity (gemini-4-hydrogen-high) · model fallback
- Read: —
- Did: fallback: glm-flash -> agy (temporary, no note, after 302s)
- Found: —
- Decided: —
- Next: continue the step
- Status: in progress

## 2026-12-08 16:30 · dev (delegated) · claude sonnet · model fallback
- Read: —
- Did: fallback: agy -> claude (temporary, no note, after 151s)
- Found: —
- Decided: —
- Next: continue the step
- Status: in progress

## 2026-12-08 16:30 · dev (delegated) · claude sonnet · Remove FigCraft from both the `product-workspace` pipeline files (in the current git worktree `/Users/ivanbayu/code/prod...
- Read: see task log
- Did: parked after 3s → /tmp/pipeline-instr/PIPE-090-edit-out.md
- Found: exit 1 (limit, login, or model ID)
- Decided: —
- Next: ask Ivan which model to run next (no allowed model left)
- Status: failed

## 2026-12-08 16:41 · dev (delegated) · opencode-go/glm-5.3-flash · Verify the already-applied PIPE-090 FigCraft removal (from the previous pass that timed out at 300s right as tests start...
- Read: see task log
- Did: wrote → /tmp/pipeline-instr/PIPE-090-edit-out-v2.md (3479 bytes, 478s)
- Found: SKILL.md verified. Now the Mac CLI configs check (read-only, python3, no secrets
- Decided: —
- Next: dev owner reviews /tmp/pipeline-instr/PIPE-090-edit-out-v2.md and continues the pipeline
- Status: done
- Round: edit glm-flash

## 2026-12-08 16:41 · dev · opencode-go/glm-5.3-flash · remove FigCraft + verify tests
- Read: `global/skills/multi-model-pipeline/references/maintenance.md`, `global/skills/multi-model-pipeline/SKILL.md`, `docs/logs/PIPE-090.md`
- Did: Removed `, \`figcraft.md\`` from `SKILL.md:176`, deleted `global/skills/multi-model-pipeline/references/figcraft.md` and `global/bin/figcraft-snapshot`, removed `~/.local/bin/figcraft-snapshot` symlink, and removed `figcraft` MCP/permission entries (with `.bak-20261208-pipe090` backups preserving file modes) from `~/.config/opencode/opencode.json`, `~/.claude.json`, `~/.claude/settings.json`, `~/.gemini/config/mcp_config.json`, and `~/.codex/config.toml` → `/tmp/pipeline-instr/PIPE-090-edit-out-v2.md`
- Found: First `--edit` pass (`--timeout 600`) finished all edits and backups on `glm-flash` before hitting the 300s split timeout (`agy` timed out at 149s; `claude` hit weekly quota limit). Re-run with `--timeout 900` on `glm-flash` verified all repo + config changes and passed all 7 test suites (645/645: `unittest` 41, `paperwork` 40, `skills-link` 19, `repo-guard` 53, `round-limit` 33, `delegate-newfile-guard` 28, `delegate-fallback` 431).
- Decided: Left historical docs (`PIPE-082-removal-map.md`, `PIPE-073.md`, `notion-align-inspection.md`), dummy test fixture (`test-delegate-fallback.sh:1576`), and `.claude.json` `pluginUsage` history counters untouched.
- Next: Cross-family read-only review (`delegate --tier cheap --review-of glm-flash`)
- Status: in review

## 2026-12-08 16:43 · dev (delegated) · opencode-go/hy4-flash · Read-only Dev review of PIPE-090 (removing FigCraft from the orchestrator pipeline in `product-workspace` and from Mac C...
- Read: .pipeline/pending/PIPE-090.diff, /tmp/pipeline-instr/PIPE-090-edit-out-v2.md
- Did: wrote → /tmp/pipeline-instr/PIPE-090-review.md (4400 bytes, 36s)
- Found: PIPE-090 Dev review — FigCraft removal (read-only)
- Decided: —
- Next: dev owner reviews /tmp/pipeline-instr/PIPE-090-review.md and continues the pipeline
- Status: done
- Round: edit hy4-flash

## 2026-12-08 16:44 · dev · opencode-go/hy4-flash · cross-family read-only review
- Read: `.pipeline/pending/PIPE-090.diff`, `/tmp/pipeline-instr/PIPE-090-edit-out-v2.md`
- Did: Cross-family Dev review (`--review-of glm-flash`) → `/tmp/pipeline-instr/PIPE-090-review.md`
- Found: `VERDICT: pass` (0 blocking, 2 non-blocking follow-ups: confirm `global/` grep has no remaining FigCraft references outside `test-delegate-fallback.sh:1576` — confirmed via `grep -rni figcraft global/`; and optional `.claude.json` `pluginUsage` history keys).
- Decided: Follow-up 1 verified clean; Follow-up 2 left as harmless usage-history metadata. Ready to commit, release locks, push branch `dev/pipe-090-remove-figcraft`, and open PR.
- Next: Open PR; Ivan says "merge".
- Status: in review

## 2026-12-08 16:46 · dev · orchestrator · merged
- Read: `docs/logs/PIPE-090.md`, PR #97 (`9ca2718`)
- Did: Merged PR #97 on Ivan's "merge" (`9ca2718`), pulled `main` (`--ff-only`) in `~/code/product-workspace`; Hermes pulls itself
- Found: —
- Decided: —
- Next: None (closed)
- Status: done
