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
- Status: superseded by next entry

## 2026-12-06 12:14 · Claude Code (user: "every role, and review it") · Fallback order for every role, plus review fixes
- Did (\`SKILL.md\`):
  - Standing Rule #1 is now the fallback order for every role: agy Claude → agy Gemini → claude. The Gemini step is agy-neon on read-only steps and agy on --edit steps, because agy-neon is read-only. ★ never drops below Opus.
  - Rule #2 adds model families (Claude, Gemini).
  - Product #2, #5 and Small, UX #2, #3 and #5 now go agy-sonnet → agy-neon → claude.
  - UI #2, #3, #5, #6 and tokens.json now go agy-sonnet → agy → claude (also \`re-entry-maps.md\`).
  - Big research: Opus side claude-opus → agy-opus → claude (drop approved); if the Neon side fails, the Opus side continues alone.
- Did (\`delegate\`): \`--web\` accepts agy models. Agy searches with its own tools; \`--web\` adds the \`--redacted\` guard for agy and web tools for a claude fallback. Rule line 125 updated to allow mixed fallbacks.
- Unchanged on purpose: steps that already try a Gemini model first (Dev #1/#2, small features, §8 bug triage) and steps whose primary is agy-neon (Product #4, UX #5b, Dev #3).
- Checks: \`test-delegate-fallback.sh\` 341 passed, 0 failed (new case 63: agy --web, redacted guard, claude fallback, ds-flash rejected); newfile-guard pass; soulgen \`--check\` OK; pytest 86 passed.
- Next: user reviews PR #61; on merge pull main.
- Status: ready for merge

## 2026-12-06 12:16 · Claude Code · close
- PR #61 merged to main with user approval; Mac main pulled (souls.json and app-AGENTS.md unchanged, so no soulgen needed).
- Status: done
