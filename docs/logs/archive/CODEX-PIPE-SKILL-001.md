# CODEX-PIPE-SKILL-001 — Codex bots can see the pipeline skill

## 2026-12-13 — Dev (Claude Code)
- Problem: after the Orca bots moved from OpenCode to Codex (LUNAXGEM-008), Codex answered "multi-model-pipeline no": the skill was linked only in `~/.claude/skills`.
- Change: `global/bin/skills-link` also links `global/skills/multi-model-pipeline` into `~/.claude/skills` and `~/.codex/skills` (runs on every pull via `orca-after-pull` / `hermes-refresh.sh`).
- Test: `global/bin/tests/test-skills-link.sh` 21/21 pass (2 new checks).
- Status: in review

## 2026-12-13 — Merge (Claude Code)
- Ivan said "merge"; PR #151 merged. The Mac and Hermes pick up the link on their next pull.
- Status: done
