# Task log: ORCH-SCOPE-002

## 2026-12-14 11:15 · dev · gemini · align orchestrator scope to Candidate-#1 Rule (Orca + Hermes)
- Read: AGENTS.md, global/standards/app-AGENTS.md, global/bots/souls.json, global/bots/soul-template.md, global/skills/multi-model-pipeline/SKILL.md, global/skills/multi-model-pipeline/references/invoking-workers.md, global/skills/multi-model-pipeline/references/bug-fix-pipeline.md, global/skills/worker-operations/SKILL.md, global/config/models.env
- Did: replaced G4's subjective "known fix" gate with the Candidate-#1 Rule across Orca and Hermes (delegate whenever another model is first; run in place only when exact runtime model is candidate #1; never delegate to yourself; escalate to next model on stop signals), fixed Orca role-bot orchestrator identity, aligned AGENTS.md/souls.json/soul-template.md/bug-fix-pipeline.md/worker-operations, and closed the 4 PR #163 critique follow-ups
- Next: run test_soulgen.py, soulgen --check, Stage 1 tests, git diff --check, and open PR for Ivan's review
- Status: in progress

## 2026-12-14 11:17 · dev · gemini · close orchestrator-scope PR
- Did: Ivan approved merge for PR #165; closing task log on branch dev/orchestrator-scope-002 → https://github.com/ivanbayuf/product-workspace/pull/165
- Next: merge PR #165 into main; Mac and Hermes auto-pull main and refresh all 16 SOUL.md files
- Status: done
