# Task log: PIPE-089

## 2026-12-08 14:28 · dev · claude-opus-5-5 · workers fetch Notion, no retry after ===FAILED===
- Asked: Ivan: workers should fetch their own Notion parts (faster than one orchestrator export); "go" (2026-12-08) for fix 2 (`--notion`) and fix 3 (no same-model retry when the model reports it cannot do the step). Fix 4 (images to gem-app) skipped.
- Found: Heartbreak competitive-screens research (13:43) lost ~3 min: agy's Notion OAuth plugin was signed out (parallel agy refreshes race on single-use refresh tokens; 62 failed refreshes on 2026-11-30 07:47, then the login was removed), delegate retried agy, then gem-app (no Notion) twice, then claude. Ivan switched agy to the token-based @notionhq/notion-mcp-server (Mac); tested 1 and 3 parallel page fetches OK. Hermes VPS: opencode models + claude have Notion, agy does not.
- Did: `delegate --notion` drops gem-app and drops agy models when `~/.gemini/config/mcp_config.json` has no "notion" server; refuses with no model left or with --inline. A model that ends with ===FAILED=== moves to the next model without a retry. app-AGENTS Notion principle 1 (workers fetch their own part, `--notion`; export only if none can) and 4 (fresh fetch); SKILL Tools + Lesson 3. Test case 72; fallback 430/0, other suites pass, test_soulgen 10 passed. Live: `--tier medium --notion` fetched Define 2.4 on agy in 32 s.
- Next: Ivan says "merge".
- Status: in review
