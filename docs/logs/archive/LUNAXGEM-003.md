# Task log: LUNAXGEM-003

## 2026-12-13 · dev · claude opus · Fix luna-x-gem long runs failing with 413 on Orca and Hermes
- Read: OpenCode log (Orca, 2026-12-13 03:36Z), Hermes agent.log.2 / errors.log (2026-12-12 20:04), gem-app-bridge server.mjs, fallback.mjs
- Did: luna-x-gem (gemini-hydrogen) no longer blocked by the gemini-app 44k/60k prompt caps (fallback already gets full messages); Codex context_length_exceeded now returns 413 context_length_exceeded (skips agy/Agnes) so OpenCode and Hermes compact; prompt-stage 4xx now logged; brought in unmerged hide-hydrogen commit 76a2b4d; AGENTS.md after-merge step reinstalls the bridge on Orca
- Found: both hosts failed the same way: long single-turn tool runs pile up untrimmable tool calls after the last user message, bridge returns 413, client compaction makes no progress. All 9 Hermes profiles default to luna-x-gem.
- Tests: node --test tests/ → 27 pass, 2 fail (hermes-refresh tests; same 2 fail on main)
- Decided: —
- Next: user approves merge → Hermes auto-refreshes; reinstall on Orca per AGENTS.md and verify /health on both
- Status: review

## 2026-12-13 11:05 · dev · claude opus · Merged and deployed to Orca and Hermes
- Did: merged PR #126 (CI pass) → main 475d097; Orca: backed up and replaced ~/.orca/gem-app-bridge/{server,fallback}.mjs, launchctl kickstart, /health ok, cmp matches main; Hermes: hermes-refresh installed both files, service restarted 11:02:52 WIB, /health ok, cmp matches main
- Found: live Orca test with a 64k-char single-turn tool run returned HTTP 200 via fallback_codex (old bridge returned 413)
- Next: —
- Status: done
