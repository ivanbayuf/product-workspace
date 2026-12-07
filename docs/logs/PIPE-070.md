# PIPE-070 — SKILL.md conflict cleanup

## 2026-12-07 — Claude Code (claude-opus-5-5) — dev
Status: in-review
- Ivan asked for a full SKILL.md conflict check; 6 found, all fixed (text only, line count 285 → 285, no headings changed):
  1. "READ FULL: no → next step" vs §8 "stop after every step": now "next sub-step inside the same step"; full read at the §8 stop. Same wording fixed in app-AGENTS.md Orchestrator scope.
  2. "may add --inline" (orchestrator judgment): now "pipeline delegate steps never pass --inline (War Room only)".
  3. §6 #1 fallback order vs §3/Bug triage lists (Gemini first): §3/Bug triage list wins; #1 only where no list.
  4. UX #1 table "every research model --web --redacted" vs UX rule "agy: own search, no --web": table now matches the rule.
  5. "Swarm worker fails: continue with fewer" vs swarm --min 2: continue while ≥2 succeeded, else rerun failed with §3 fallback; Ivan skip to 1 → --min 1.
  6. Bug triage Medium misses skipped agy-sonnet: now points to the UI High row (agy → agy-sonnet → claude).
- Checked: no copies of these rules in references/ or AGENTS.md; soulgen --out-dir /tmp/soulgen-check ok; pytest global/scripts 63 passed.

## 2026-12-07 — Claude Code (claude-opus-5-5) — dev
Status: done
- Merged PR #76 (6a6b5e3) on Ivan's "merge"; Mac main pulled; soulgen --platform orca written + --check OK. Hermes: pull + regenerate SOULs.
