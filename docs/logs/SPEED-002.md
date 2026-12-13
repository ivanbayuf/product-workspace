# Task log: SPEED-002

## 2026-12-13 · Claude (Duet task, user: "Build all 7") · step runner (fix 5 of the speed audit)
- Read: PIPE-067 measured ~39% of a run's wall time in the orchestrator between model calls; WAR-004 cut a War Room round from 3m30s to 53s by scripting it. Product, UX and Dev still run one orchestrator turn per call.
- Did:
  - New `global/bin/pipeline-run`: `doc` (Product, UX) and `dev` chain the existing tools (swarm, delegate, critique, review-round) with the agreed models and checks, stop at Ivan's decisions, print one report. No new rules; every guardrail stays inside the tools.
  - `dev` reviews only what was written without `--edit-auto` (luna fallback or fix-loop changes), matching SPEED-001's "one check per change".
  - SKILL.md tools: one line pointing to it.
  - New test `global/bin/tests/test-pipeline-run.sh` (21 checks, stub tools).
- Overlap: PR 128 (lean cuts, parked) trims pre-flight and logging inside the tools; this only chains them. Not touched.
- Mac/Hermes: like war-room-round, the command must be reachable next to `delegate` (one link in ~/.local/bin on the Mac).
- Status: in review
