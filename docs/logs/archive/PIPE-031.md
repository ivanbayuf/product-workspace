# Task log: PIPE-031

## 2026-11-30 · pipeline · claude-opus-5-5 · bug routing
- Read: SKILL.md §3 Dev, §8 control-mode routing line, Bug triage, Dev re-entry map
- Did: one routing rule in §8: phase decides only who owns a defect; the Bug triage tier always decides the model, in every phase. §3 Dev "Small tasks" → "Small new features" (bugs go to §8); Dev Step 2 labelled build/test failures only; Dev re-entry "A bug in one feature" → §8 Bug triage.
- Found: SKILL.md sent a bug three ways (phase → Dev Step 2 fix loop; re-entry map → Step 2; "Small tasks" line), and §8 applied only with no phase, so Hermes picked the wrong worker in a project with a phase.
- Decided: Ivan, 2026-11-30: fix SKILL.md.
- Next: Hermes pulls main; drop "Ivan uses Codex" as a routing hint from its memory.
- Status: done (Ivan approved, 2026-11-30)
