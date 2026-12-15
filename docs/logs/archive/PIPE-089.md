# Task log: PIPE-089

## 2026-12-08 14:28 · dev · claude-opus-5-5 · workers fetch Notion, no retry after ===FAILED===
- Asked: Ivan: workers should fetch their own Notion parts (faster than one orchestrator export); "go" (2026-12-08) for fix 2 (`--notion`) and fix 3 (no same-model retry when the model reports it cannot do the step). Fix 4 (images to gem-app) skipped.
- Found: Heartbreak competitive-screens research (13:43) lost ~3 min: agy's Notion OAuth plugin was signed out (parallel agy refreshes race on single-use refresh tokens; 62 failed refreshes on 2026-11-30 07:47, then the login was removed), delegate retried agy, then gem-app (no Notion) twice, then claude. Ivan switched agy to the token-based @notionhq/notion-mcp-server (Mac); tested 1 and 3 parallel page fetches OK. Hermes VPS: opencode models, claude and agy all have Notion (agy's server is named "Workers"; first check missed it, fixed and tested live).
- Did: `delegate --notion` drops gem-app and drops agy models when `~/.gemini/config/mcp_config.json` has no "notion" server; refuses with no model left or with --inline. A model that ends with ===FAILED=== moves to the next model without a retry. app-AGENTS Notion principle 1 (workers fetch their own part, `--notion`; export only if none can) and 4 (fresh fetch); SKILL Tools + Lesson 3. Test case 72; fallback 430/0, other suites pass, test_soulgen 10 passed. Live: `--tier medium --notion` fetched Define 2.4 on agy in 32 s.
- Next: Ivan says "merge".
- Status: in review

## 2026-12-08 14:52 · dev · claude-opus-5-5 · Figma for all workers
- Asked: Ivan: install figma-console-mcp (southleft) and make it available for all models.
- Did (machine config, not in git): Mac: figma-console added to claude CLI (~/.claude.json, user scope) and opencode (~/.config/opencode/opencode.json), same env as agy plus FIGMA_TOOLSETS=inspect; backups *.bak-<ts>. agy and codex already had it. Hermes VPS: figma-console HTTP server (:9444) upgraded 1.46.0 → 2.5.1, now run by ~/.config/figma-console/run.sh (env file 600, FIGMA_TOOLSETS=inspect, stdin kept open); opencode.jsonc gets it as a remote server.
- Did (git): orca-kit-lib.sh: claude read steps pre-approve figma-console read tools only; edit steps the whole server.
- Tests: case 14b updated (exact allowedTools incl. Figma read tools); fallback suite all pass. Live: Mac read steps: claude, glm-flash, hy4-flash, agy all read Figma status + selection via the Desktop Bridge. Hermes: claude reads the file over REST (SORA - Heartbreak Recovery, 4 pages). Fallback suite 430/0.
- Found: Mac FIGMA_ACCESS_TOKEN is expired (403) — REST reads fail on Mac until Ivan makes a new token; bridge reads work. Hermes opencode/glm calls figma_get_file_data without the file URL (fails); claude works. Hermes server is nohup (not restarted on reboot), same as before.
- Later: Ivan started one shared Mac server (:9300); claude CLI, opencode and agy now point at it (backups kept). Read steps may also call figma_enable_toolsets (lists tools only; figma_call stays blocked).
- Next: Ivan: new Figma token for the Mac; "merge".
- Status: in review

## 2026-12-08 15:21 · dev · claude-opus-5-5 · Figma: plugin reads only, Orca only
- Found: Ivan's new Figma token works (/v1/me 200), but the account is on the Starter plan: after the test reads, GET file returns 429 with retry-after 101190 s (~28 h). REST file reads can't carry pipeline work.
- Did (machine config): new token in ~/.config/figma-console/env (600) and the Claude desktop config; Mac shared server (:9300) now runs from ~/.config/figma-console/run.sh with FIGMA_TOOLSETS=inspect (nohup; not restarted on reboot).
- Did (git): read steps no longer pre-approve figma_get_file_data (test 14b updated); SKILL Lesson 14: Figma reads need Figma desktop + Desktop Bridge plugin, Orca only, never whole-file API reads. Ivan "go" (2026-12-08). Fallback suite all pass; test_soulgen 10 passed.
- Next: Ivan says "merge".
- Status: in review

## 2026-12-08 15:28 · dev · claude-opus-5-5 · merged
- Did: PR #96 merged on Ivan's "merge"; Mac main pulled; soulgen --platform orca + --check OK (7). Hermes pulls itself.
- Open (not approved yet): claude read steps get Notion read tools only; Notion write tools off for opencode/agy workers.
- Next: Dec 12 benchmark.
- Status: done
