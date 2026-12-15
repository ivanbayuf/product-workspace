# Task log: PIPE-018

## 2026-11-30 07:53 · orchestration · antigravity (gemini-4-hydrogen-high) · Enforce delegated bug-fix triage in Orca and Hermes
- Read: AGENTS.md, global/skills/multi-model-pipeline/SKILL.md, global/skills/multi-model-pipeline/references/invoking-workers.md, global/bots/{dev,ui,product,ux}.md, ~/.orca/bots/{dev,ui,product,ux}/SOUL.md
- Did: Claimed locks for `SKILL.md`, `invoking-workers.md`, `global/bots/*.md`, and `AGENTS.md` to add the 4-test `fix` vs full-pipeline bug triage rule (no self-edits per Standing Rule #9) and align Orca + Hermes bot prompts.
- Decided (Ivan): Requested applying the single-source rule in `SKILL.md`, `invoking-workers.md`, `global/bots/*.md`, `AGENTS.md`, and `~/.orca/bots/*/SOUL.md`.
- Next: Edit `SKILL.md`, `invoking-workers.md`, `global/bots/*.md`, `AGENTS.md`, and `~/.orca/bots/*/SOUL.md`, then verify and release locks.
- Status: in progress

## 2026-11-30 07:55 · orchestration · antigravity (gemini-4-hydrogen-high) · Enforce delegated bug-fix triage in Orca and Hermes
- Read: global/skills/multi-model-pipeline/SKILL.md, global/skills/multi-model-pipeline/references/invoking-workers.md, global/bots/{dev,ui,product,ux}.md, AGENTS.md, ~/.orca/bots/{dev,ui,product,ux}/SOUL.md
- Did:
  - Added `### Bug triage: small fix vs. full pipeline` to `global/skills/multi-model-pipeline/SKILL.md` §8 (4-test filter + UX choice escalation + 1-line pre-edit report; `[small]` routes to `fix <file>` via `delegate`/`hermes-delegate`, never self-editing per Standing Rule #9).
  - Updated `global/skills/multi-model-pipeline/references/invoking-workers.md` line 35 to clarify delegating code-gap fixes to `ds-flash`/`glm-flash` rather than editing as orchestrator.
  - Synced `global/bots/{dev,ui,product,ux}.md` with the no-in-place-run rule (`run every step through delegate`) and added explicit bug-triage / no-direct-source-edit wording.
  - Added Rule 10 (No direct source edits) to `AGENTS.md`.
  - Updated `/Users/ivanbayu/.orca/bots/{dev,ui,product,ux}/SOUL.md` (`## Never` and fix-request instructions) so live Orca bots enforce the same rule.
- Found: `bash global/bin/tests/test-delegate-fallback.sh` passed 77/77 checks across 20 cases; `python3 -m unittest global/scripts/test_tasklock.py global/scripts/test_tasklock_independent.py global/scripts/test_todo.py` passed 21/21 tests; `global/bin/orca-kit-doctor` exited 0 (`All good.`).
- Decided (Ivan): Approved consolidating the rule across `SKILL.md`, `invoking-workers.md`, `global/bots/*.md`, `AGENTS.md`, and `~/.orca/bots/*/SOUL.md`.
- Next: Review diff and approve merge to `main` (and sync to Hermes VPS) when ready.
- Status: done
