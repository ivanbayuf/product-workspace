# Task log: PIPE-029

## 2026-11-30 · orchestrator scope · claude-opus-5-5 · write
- Read: AGENTS.md rule 10, SKILL.md §6 and §8, references/bug-fix-pipeline.md, global/bots/{dev,ui}.md, global/standards/app-AGENTS.md, ~/.orca/bots/{dev,ui}/SOUL.md, global/bin/critique
- Did: added SKILL.md Standing Rule #11 (orchestrator scope: restate, triage, delegate, report, stop; ask only when unclear; never diagnose/reproduce/verify). Rewrote §8 verification (worker verifies, pastes repro output, `not verified` when no repro) and added review: a separate read-only worker on every fix, Minor = ds-flash via `critique --only ds-flash`, chained with the fix in one shell call. Triage `cause:` only when the report states it; unsure Minor/Medium → Medium. bug-fix-pipeline.md Stages 1, 2, 3.4, 4, 5 and the example updated to match. Replaced the "confirm first … stop without delegate" sentence with a pointer to rule #11 in AGENTS.md, global/bots/dev.md, global/bots/ui.md, global/standards/app-AGENTS.md, and live ~/.orca/bots/{dev,ui}/SOUL.md (one sentence only; other uncommitted edits there untouched; backups at SOUL.md.bak-PIPE-029).
- Found: "confirm first" wording made bots stop before delegating; Ivan means "ask only if unclear". Minor fixes had no reviewer.
- Decided: Ivan, 2026-11-30: write it (scope, worker verifies, ds-flash read-only reviewer for Minor).
- Next: Hermes pulls main and confirms `critique` runs on the VPS; first live Minor fix tests the chained delegate && critique call.
- Status: done (Ivan approved commit + merge, 2026-11-30)
