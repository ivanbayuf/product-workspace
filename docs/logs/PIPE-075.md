# Task log: PIPE-075

## 2026-12-08 00:30 · dev · claude-opus-5-5 · skills for every worker, one copy for Mac + VPS
- Read: Skills Manager library + agent folders (claude, codex, ~/.gemini/config/skills, ~/.gemini/skills read by agy), opencode.json (reads ~/.claude/skills), delegate/lib/doctor
- Did: vendored 37 worker skills (14 MB; all Claude-side library skills + frontend-design, hallmark, graphify; manage-skills left out) into global/skills-vendor/; new global/bin/skills-link (links them into each worker folder; links only, real folders reported, removed skills unlinked; --check); delegate --skill <name> (SKILL.md becomes an input for every worker, gem-app included; step inputs win); gem-app on UI/Dev also gets ponytail + graphify-out/GRAPH_REPORT.md; orca-kit-doctor warns on rtk/gemini-app-cli version pins and unlinked skills; SKILL.md skill defaults per step + graphify query-only; AGENTS.md merge step runs skills-link; maintenance.md update procedure.
- Found: tests: fallback 400/0 (new case 70), skills-link 14/0, paperwork, round-limit 33/0, repo-guard 53/0, newfile-guard, war-room all pass. No secrets or machine paths in the vendored skills; no CI picks up their test files.
- Decided: Ivan: skills stored in the repo (option a), same git pull for Mac and VPS; ponytail stays on every worker; Gemini CLI not used (agy reads ~/.gemini/skills, so it stays a target).
- Found (break check): graphify ships a different SKILL.md per platform (Codex: spawn_agent; Claude: Agent tool), so one vendored copy would mislead agy/Codex → removed from skills-vendor, installed per platform with `graphify install --platform <p>`, version pinned (PIN_GRAPHIFY, doctor checks). orca-kit-doctor called through ~/.local/bin could not find skills-link → resolves its own link now. ~/.claude/skills/graphify and ~/.codex/skills/graphify are real folders: skills-link leaves them alone. VPS: OpenCode deny-by-default may block ~/product-workspace (real path) → Hermes check first.
- Next: Ivan reviews PR; after merge: Mac skills-link (replaces Skills Manager links for these skills), Hermes message (pull, skills-link, hook into its update script, graphifyy).
- Status: in review

## 2026-12-08 01:10 · dev · claude-opus-5-5 · second break check
- Found: all 422 vendored files committed (none git-ignored, no case clashes, exec bit kept); hard-coded `.claude/skills/...` paths inside impeccable/ui-ux-pro-max predate this and still resolve through the links. Gap: a real folder blocking a link was reported but exit 0, so the doctor said "linked" while that worker kept its own copy. My first doctor fix used `\|` in sed, which macOS sed ignores.
- Did: skills-link exits 1 while a real folder blocks a link (doctor warns and lists it); doctor detail filter uses sed -E. Tests updated.
- Status: in review

## 2026-12-08 01:30 · dev · claude-opus-5-5 · third break check (callers)
- Found: `swarm` rejected `--skill` ("unknown option"), but SKILL.md defaults give UX #2 (a swarm step) skills → that step would have stopped. critique/review-round/war-room take no skill defaults: unaffected.
- Did: swarm passes `--skill` to every worker like `--in`; paperwork test case added (34/0).
- Status: in review
