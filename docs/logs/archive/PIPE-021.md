# Task log: PIPE-021

## 2026-11-30 10:13 · orchestration · antigravity (gemini-4-hydrogen-high) · Prevent ds-flash self-routing on fixes on existing files
- Read: global/skills/multi-model-pipeline/SKILL.md, global/standards/app-AGENTS.md, global/bots/{dev,ui}.md, ~/.orca/bots/{dev,ui}/SOUL.md
- Did:
  - Updated `SKILL.md` §8 (`fix <file>` + `Bug triage`) and `global/standards/app-AGENTS.md` to restrict `ds-flash` strictly to brand-new features/screens (Step 1 / initial Step 6) and route any bug/fix on existing UI or code to `glm-flash` (Small) or `agy-med --fallback "agy"` (Medium UI).
  - Synced `global/bots/{dev,ui}.md`, `~/.orca/bots/{dev,ui}/SOUL.md`, and the 8-line `AGENTS.md` pointer stubs in `~/code/{heartbreak-recovery,meeting-transcriber,smoke-test}` so even `ds-flash` running as the chat model sees the exact fix routing directly.
- Found: `test-delegate-fallback.sh` (80/80 checks, 21 cases) and `unittest` (21/21 tests) passed; `orca-kit-doctor` exited 0 (`All good.`).
- Decided (Ivan): Requested keeping `ds-flash` as the chat model while ensuring fixes route to `glm-flash` / `agy-med`.
- Next: Push/merge `PIPE-021`, pull `~/code/product-workspace`, commit app `AGENTS.md` stubs, and reload chat tabs / Hermes.
- Status: done
