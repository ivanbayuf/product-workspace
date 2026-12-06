# Task log: PIPE-059

## 2026-12-06 12:01 · Claude Code (user: "okay go") · UX research and swarm by task size
- Read: `SKILL.md` §3 UX table, UX rules, Standing Rules; `ux.md` secondary research. Evidence: Hermes and the Mac both verified `agy --print` and `delegate agy-neon` do live web research headless (Mac: agy-neon returned a real 2025 paper, checked on Crossref). agy-opus/agy-sonnet were blocked by a Google third-party quota 429 on 2026-12-06 (about 23h reset).
- Did:
  - UX #1 research. Small: agy-med (fallback agy → claude). Normal: agy (agy-neon → claude). Big: claude-opus --web --redacted ∥ agy-neon, full scope each (claude-opus → agy-opus → claude). Claude always uses --web --redacted.
  - UX #2 swarm. Small: skip. Normal: ds-flash + luna-oc. Big: + glm-flash. Each insight keeps its source ID + link.
  - Desk research rule: all sizes via `delegate` (no app needed). agy searches through its own tools; inputs are public only (--redacted doesn't guard agy); every source is checked.
  - Standing Rule #4 allows Opus on Big UX #1.
  - `ux.md`: open and check every source; never claim indexing or peer review without checking.
- Decided: user kept critique on 2 cheap critics for all sizes and full steps for Small (declined the suggested tweaks). Big fallback claude-opus → agy-opus → claude goes down a tier by user choice (Standing Rule #1 exception).
- Checks: soulgen `--check` all OK; `pytest global/scripts global/skills -q` 86 passed; `global/bin/tests/test-delegate-*.sh` pass; orca-kit-doctor 1 issue ("codex not found"), same on main.
- Next: user reviews PR; on merge pull main (no soulgen needed: souls.json and app-AGENTS.md unchanged).
- Status: ready for merge
