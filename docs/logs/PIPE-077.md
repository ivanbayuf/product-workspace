# Task log: PIPE-077

## 2026-12-07 · dev · claude-opus-5-5 · OpenCode skill list cut + critique --skill
- Found: OpenCode bot replies ~10s on a one-word prompt; ~1s startup, rest model. The skill list (68 SKILL.md files seen, many duplicate Claude-app/staging copies) cost ~4–5s per reply; AGENTS.md and the thinking level made no difference (benchmarks in chat).
- Did (Mac local config, not in git): ~/.config/opencode/opencode.json `permission.skill` = deny all except multi-model-pipeline, graphify, ponytail, orca-cli, orchestration (backup next to it). Verified: bot and delegate-style runs list only those 5; reply ~5.5s.
- Did: `critique --skill <name>` (repeatable, checked against global/skills-vendor); defaults Product `create-prd`, UX `user-research research-synthesis`; skill text inlined in the critic prompt (path fallback when too big). SKILL.md Skills bullet updated. test-paperwork 40/0.
- Decided: Ivan: go on speed change + critique skills; auto-assign extra skills stays pending.
- Status: in review

## 2026-12-07 · dev · claude-opus-5-5 · merged
- Did: PR #83 merged on Ivan's "merge"; Mac main pulled. No souls/app-AGENTS/skills-vendor change, so no soulgen or skills-link. Hermes pulls itself; its OpenCode skill list is unchanged.
- Status: done
