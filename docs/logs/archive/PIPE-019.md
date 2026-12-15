# Task log: PIPE-019

## 2026-11-30 08:01 · orchestration · antigravity (gemini-4-hydrogen-high) · Route all UI bugs to glm-flash with agy → claude escalation
- Read: global/skills/multi-model-pipeline/SKILL.md, global/bots/{dev,ui}.md, ~/.orca/bots/{dev,ui}/SOUL.md
- Did:
  - Updated `SKILL.md` §8 (`fix <file>`, `Bug triage`, `Re-entry maps`) so all UI bugs (visual/layout and behavior) use `glm-flash` first with escalation `glm-flash` → `agy` → `claude` (keeping `ds-flash` for non-bug code changes / new UI screens and `claude` for token values).
  - Synced `global/bots/{dev,ui}.md` and `/Users/ivanbayu/.orca/bots/{dev,ui}/SOUL.md` to match.
- Found: `test-delegate-fallback.sh` (77/77 checks, 20 cases) and `unittest` (`test_tasklock.py`, `test_tasklock_independent.py`, `test_todo.py`, 21/21 tests) passed; `orca-kit-doctor` exited 0.
- Decided (Ivan): Requested using `glm-flash` for all UI bugs and documenting escalation to `agy` or `claude`.
- Next: Review diff and push/merge to `main` when requested.
- Status: done

## 2026-11-30 08:11 · orchestration · antigravity (gemini-4-hydrogen-high) · Refine UI bug sizes (Small → glm-flash, Medium → agy Hydrogen, Big → pipeline)
- Read: global/skills/multi-model-pipeline/SKILL.md, global/bots/{dev,ui}.md, ~/.orca/bots/{dev,ui}/SOUL.md
- Did:
  - Replaced the 1-pass auto-escalation wording in `SKILL.md` §8 with the objective `UI bug sizes` table: Small UI bug → `glm-flash` (`--fallback "ds-flash"`, max 2 cheap passes, never auto-burns `agy`/`claude`); Medium UI bug → `agy` (`gemini-4-hydrogen-high`) directly and park & ask before `claude` (`claude` directly only for `tokens.json` value edits); Big UI bug → UX/Pilot/Tokens/Full Dev pipeline.
  - Synced `global/bots/{dev,ui}.md` and `/Users/ivanbayu/.orca/bots/{dev,ui}/SOUL.md` to match.
- Found: `test-delegate-fallback.sh` (77/77 checks, 20 cases) and `unittest` (`test_tasklock.py`, `test_tasklock_independent.py`, `test_todo.py`, 21/21 tests) passed; `orca-kit-doctor` exited 0.
- Decided (Ivan): Requested objective UI bug size definitions and routing Medium UI bugs specifically to `agy` Hydrogen (`gemini-4-hydrogen-high`) while protecting `agy`/`claude` from Small-bug auto-escalation.
- Next: Push and merge `PIPE-019` to `main` when approved.
- Status: done

## 2026-11-30 08:20 · orchestration · antigravity (gemini-4-hydrogen-high) · Unlock agy-med for --edit, drop ds-flash from UI bugs, add §8 fallback carve-out
- Read: global/bin/delegate, global/bin/tests/test-delegate-fallback.sh, global/skills/multi-model-pipeline/SKILL.md, global/bots/{dev,ui}.md, ~/.orca/bots/{dev,ui}/SOUL.md
- Did:
  - Allowed `agy-med` (`gemini-4-hydrogen-medium`) in `global/bin/delegate --edit` (kept `agy-neon`, `agy-carbon`, `nemotron`, `agnes` read-only) and added Case 20 to `global/bin/tests/test-delegate-fallback.sh`.
  - Removed `ds-flash` from Small UI bugs (`glm-flash` only, max 2 passes, park & ask on failure/quota).
  - Updated Medium UI bugs to `agy-med` (`--fallback "agy"`), parking & asking before `claude`.
  - Added explicit fallback carve-out in `SKILL.md` §8, `global/bots/{ui,dev}.md`, and `~/.orca/bots/{ui,dev}/SOUL.md` so UI bug fixes never use Step 6's `agy → claude` auto-fallback, and pointed UI Re-entry `One screen broken / off-pattern` to `UI bug triage`.
- Found: `test-delegate-fallback.sh` passed 80/80 checks across 21 cases; `unittest` (`test_tasklock.py`, `test_tasklock_independent.py`, `test_todo.py`) passed 21/21 tests; `orca-kit-doctor` exited 0 (`All good.`).
- Decided (Ivan): Approved all 4 review fixes ("go").
- Next: Push and merge `PIPE-019` to `main` when approved.
- Status: done
