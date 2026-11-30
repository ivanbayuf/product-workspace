# Task log: PIPE-030

## 2026-11-30 · orchestrator scope · claude-opus-5-5 · amend rule #11
- Read: SKILL.md Standing Rule #11 and §8 triage paragraph, bug-fix-pipeline.md Stage 1, AGENTS.md rule 10, global/bots/{dev,ui}.md, global/standards/app-AGENTS.md, ~/.orca/bots/{dev,ui}/SOUL.md
- Did: rule #11 now waits for the user's "go": post restatement + triage + draft worker note, ask "Anything else before I start?", fold feedback into the note, then delegate (same turn only when the message already says go). Never diagnose before or after "go". Same wording in §8, bug-fix-pipeline.md Stage 1, AGENTS.md, global/bots/{dev,ui}.md, app-AGENTS.md and the live Orca SOUL.md files.
- Found: PIPE-029 said "delegate in the same turn", which removed Ivan's deliberate feedback checkpoint (Hermes deleted its Pre-flight Check because of it).
- Decided: Ivan, 2026-11-30: keep the "go" gate; everything in git.
- Next: Hermes restores its Pre-flight Check and puts its profile SOUL.md under git.
- Status: done (Ivan approved commit + merge, 2026-11-30)
