# Task log: PIPE-073

## 2026-12-07 19:10 · dev · claude-opus-5-5 · FigCraft for every role + existing-doc changes are `fix`
- Read: heartbreak docs/logs/FIGCRAFT-PERF-001.md; Define 2.1 description-column run (UX Small route → agy-neon, 5.5 min)
- Did: new global/bin/figcraft-snapshot (page → PNGs + content.json, comments mapped to their screenshot). SKILL.md: FigCraft rule for every role (Orca exports, pushes, Hermes reads; edits only via claude --edit); UX "Small tasks" = new work only, changes to an existing Product/UX doc are `fix` (luna-oc / codex).
- Found: Screen Moodboard snapshot: 205 PNGs + 58 text layers + 1 comment in 24s, ~31 MB at 2x; the comment maps to AppleHealth 05 (pin inside its bounds)
- Decided: —
- Next: Ivan reviews PR
- Status: in review
- Conflict pass: Small tasks vs UX #1 Small (research → #1); codex override covers all PRD/UX fix; Bug routing limited to UI/code (doc changes → fix); FigCraft rule overrides the figcraft-heartbreak-app skill MCP read path.

## 2026-12-07 18:50 · dev · claude-opus-5-5 · merged
- Read: PR #79
- Did: merged to main, pulled Mac main (no souls.json/app-AGENTS.md change, soulgen not needed)
- Found: paperwork test passes; figcraft-snapshot tested on Screen Moodboard (205 PNGs, 24s)
- Decided: Ivan approved merge
- Next: Hermes pulls PIPE-073
- Status: done
