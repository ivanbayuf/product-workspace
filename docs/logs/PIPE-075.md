# Task log: PIPE-075

## 2026-12-08 00:30 · dev · claude-opus-5-5 · skills for every worker, one copy for Mac + VPS
- Read: Skills Manager library + agent folders (claude, codex, ~/.gemini/config/skills, ~/.gemini/skills read by agy), opencode.json (reads ~/.claude/skills), delegate/lib/doctor
- Did: vendored 37 worker skills (14 MB; all Claude-side library skills + frontend-design, hallmark, graphify; manage-skills left out) into global/skills-vendor/; new global/bin/skills-link (links them into each worker folder; links only, real folders reported, removed skills unlinked; --check); delegate --skill <name> (SKILL.md becomes an input for every worker, gem-app included; step inputs win); gem-app on UI/Dev also gets ponytail + graphify-out/GRAPH_REPORT.md; orca-kit-doctor warns on rtk/gemini-app-cli version pins and unlinked skills; SKILL.md skill defaults per step + graphify query-only; AGENTS.md merge step runs skills-link; maintenance.md update procedure.
- Found: tests: fallback 400/0 (new case 70), skills-link 14/0, paperwork, round-limit 33/0, repo-guard 53/0, newfile-guard, war-room all pass. No secrets or machine paths in the vendored skills; no CI picks up their test files.
- Decided: Ivan: skills stored in the repo (option a), same git pull for Mac and VPS; ponytail stays on every worker; Gemini CLI not used (agy reads ~/.gemini/skills, so it stays a target).
- Next: Ivan reviews PR; after merge: Mac skills-link (replaces Skills Manager links for these skills), Hermes message (pull, skills-link, hook into its update script, graphifyy).
- Status: in review
