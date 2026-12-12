# Task log: V2-ARCHIVE-001

## 2026-12-12 22:10 · dev · claude (Claude Code) · archive V1: pipeline and fallbacks only
- Read: `.orig-SKILL.md` (V1 1.4.0), `SKILL.md` §8 (base `f0d6e8f`)
- Did: new `global/skills/multi-model-pipeline/archive/v1-pipeline-and-fallbacks.md` with V1 sections 3 (Pipeline) and 4 (Fallbacks) verbatim, marked reference-only; one pointer line in `SKILL.md` §8; removed `.orig-SKILL.md` and the dead PIPE-047 scratch files (`.pipe-047-*`, `.route-template.md`), which only referenced each other.
- Decided: Ivan agreed (2026-12-12) to archive V1 keeping only the pipeline and fallbacks, for a possible switch to the OpenCode / legacy profile. Full V1 stays in git history (`git show f0d6e8f:.orig-SKILL.md`).
- Verify: pytest (scripts + skill) 87 passed; soulgen orca and hermes render; no live file references the removed files.
- Next: Ivan reviews; merge on "merge".
- Status: in review
