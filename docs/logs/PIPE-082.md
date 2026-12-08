# Task log: PIPE-082

## 2026-12-08 · dev · claude-opus-5-5 · framework draft (guardrails, principles, judgment)
- Found: 39 rule PRs in 8 days; SKILL.md + app-AGENTS.md is about 7,000 words; today's incidents came from missing or conflicting prose rules, not code. The old pipeline is backed up as tag `pipeline-v1-backup-2026-12-08` (bb9380e).
- Did: draft only, nothing live. docs/dev/PIPE-082-framework-draft.md (new SKILL.md: 10 guardrails, 10 principles, fixed pre-flight format, model menu, tool notes, playbooks, 13 lessons). docs/dev/PIPE-082-removal-map.md (every current rule → removed / guardrail / principle / tool / playbook / lesson / reference / dropped, plus the files that need updating at switch).
- Decided: Ivan: "go" on the draft (2026-12-08). Next: Ivan reviews; then a trial on one real task; then the switch PR.
- Status: in review

## 2026-12-08 · dev · claude-opus-5-5 · switch to v2
- Decided: Ivan: "i want to switch straight away" (2026-12-08), and asked for default chains per tier with gem-app shown.
- Did: SKILL.md replaced by v2 (guardrails, principles, judgment, model menu with default chains per tier, tools, playbooks, 13 lessons); draft file removed, removal map kept in docs/dev/PIPE-082-removal-map.md. Old section pointers (§1/§3/§4/§6/§7/§8, Standing Rules #9–#12, Bug triage) updated in souls.json, soul-template.md, AGENTS.md, app-AGENTS.md, commits.md, delegate/review-round/swarm/repo-guard messages, models.env comments, references/*.md (bug-fix-pipeline reviewer table → "other family" rule) and process/dev.md. test_soulgen.py checks the new sections, key phrases and the 20-lesson cap.
- Found: G9 (critique before push) can't be a code check: Notion pushes go through the connector, not notion-update-page. Kept as a written guardrail (the push pre-flight names the critique file).
- Status: in review

## 2026-12-08 · dev · claude-opus-5-5 · merged
- Did: PR #88 merged on Ivan's "switch straight away"; Mac main pulled; soulgen --platform orca + --check OK (7 files). No skills-vendor change. Hermes pulls and regenerates itself. Rollback: tag `pipeline-v1-backup-2026-12-08`.
- Status: done
