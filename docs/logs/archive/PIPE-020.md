# Task log: PIPE-020

## 2026-11-30 10:00 · orchestration · antigravity (gemini-4-hydrogen-high) · Consolidate app AGENTS.md into canonical global/standards/app-AGENTS.md
- Read: ~/code/heartbreak-recovery/AGENTS.md, ~/code/meeting-transcriber/AGENTS.md, ~/code/smoke-test/AGENTS.md, AGENTS.md
- Did:
  - Verified all 3 app `AGENTS.md` files were identical except line 1 (`# Agent rules: <project>`).
  - Created `global/standards/app-AGENTS.md` as the single canonical source of shared app rules and listed it in `AGENTS.md`.
  - Replaced `~/code/{heartbreak-recovery,meeting-transcriber,smoke-test}/AGENTS.md` with a 6-line pointer stub referencing `global/standards/app-AGENTS.md` + Standing Rule #9.
- Found: `test-delegate-fallback.sh` (80/80 checks, 21 cases) and `unittest` (21/21 tests) passed; `orca-kit-doctor` exited 0 (`All good.`).
- Decided (Ivan): Requested merging identical app `AGENTS.md` files into one canonical source.
- Next: Push and merge `PIPE-020` to `main`, pull `~/code/product-workspace`, and commit/review the 3 app `AGENTS.md` stubs when approved.
- Status: done
