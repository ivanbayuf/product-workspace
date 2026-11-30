# Task log: PIPE-026

## 2026-11-30 · dev · claude-opus-5-5 · pipeline rules: drift fix + §8 verification budget
- Read: AGENTS.md, global/standards/app-AGENTS.md, global/bots/{dev,ui,ux}.md, global/skills/multi-model-pipeline/SKILL.md (§4, Data rule, §8)
- Did: commit 1 — AGENTS.md Rule 10, app-AGENTS.md:24, bots/{dev,ui}.md:6 keep the behaviour guards inline (no direct source edits, per-item triage, stop on "confirm first", no ds-flash for fixes) and point models/tiers/fallbacks to SKILL.md §8 only; app-AGENTS.md:31 and bots/{ui,ux}.md drop agy from free-model lists. Commit 2 — SKILL.md §8: bug-fix batch counts as one step (★ / Full Dev gates kept); same-tier items on one file go in one delegate call; verification budget once per batch (Minor: diff only; Medium/High: one scripted headless check; screenshots only on request or unexplained failure); triage-line example ★ route claude-opus → agy-opus.
- Found: drift removed — AGENTS.md:50 and bots/dev.md:6 had ★ → claude-opus, bots/ui.md:6 had tokens → claude/claude-opus, app-AGENTS.md:24 and bots/{ui,dev}.md had fallback "agy", three files listed agy as free; SKILL.md:324 had its own claude-opus ★ example.
- Decided: —
- Next: Ivan reviews the PR and merges; SKILL.md changes apply in /new sessions only. Follow-up: heartbreak-recovery/AGENTS.md still carries its own triage copy.
- Status: done — test-delegate-fallback.sh all pass, test-repo-guard.sh 48/48
