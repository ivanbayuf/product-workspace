# Task log: PIPE-022

## 2026-11-30 10:31 · orchestration · antigravity (gemini-4-hydrogen-high) · Unify bug triage into 4-tier Minor / Medium / High / Critical ★ ladder
- Read: global/skills/multi-model-pipeline/SKILL.md, AGENTS.md, global/config/models.env, global/skills/multi-model-pipeline/references/invoking-workers.md, global/standards/app-AGENTS.md, global/bots/{dev,ui}.md, ~/.orca/bots/{dev,ui}/SOUL.md
- Did:
  - Unified `SKILL.md` §8 and `AGENTS.md` Rule 10 onto one 4-tier ladder: Minor (`glm-flash`, 1–2 static CSS/copy spots or 1-spot plain JS bug, max 2 passes, park & ask) → Medium (`agy-med --fallback "agy"`, UI animations/states or 2–3 components, sequential after Minor on same file) → High (`agy` for UI `>3` components/failed `agy-med`, park & ask before `claude`; Full Dev pipeline for 3D/audio/auth/API/intermittent/device-only) → Critical ★ (`claude-opus`, always ask first).
  - Fenced off `§3 UI Step 6` strictly to brand-new screens only, and cleaned up stale read-only `agy-med` notes in `SKILL.md` §1, `models.env`, and `invoking-workers.md`.
  - Synced `global/standards/app-AGENTS.md`, `global/bots/{dev,ui}.md`, `~/.orca/bots/{dev,ui}/SOUL.md`, and the `AGENTS.md` stubs in `~/code/{heartbreak-recovery,meeting-transcriber,smoke-test}`.
- Found: `agy models` confirmed `gemini-4-hydrogen-medium` and `gemini-4-hydrogen-high`; `test-delegate-fallback.sh` (80/80 checks, 21 cases) and `unittest` (21/21 tests) passed; `orca-kit-doctor` exited 0 (`All good.`).
- Decided (Ivan): Requested `Minor / Medium / High / ★` tiers, sequential on same file, and push/merge to `main` for Hermes.
- Next: Push/merge `PIPE-022`, pull `~/code/product-workspace`, commit app `AGENTS.md` stubs, and have Hermes pull `main`.
- Status: done
