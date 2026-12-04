# WORKER-NOTION-001 log

Date: 2026-12-04 (WIB). Repo: product-workspace, worktree `/home/ubuntu/code/worktrees/worker-notion-001`, branch `hermes/work-notion-001` (from origin/main 58eed94).

## Request

1. Revise NOTION-ALIGN-006 draft: agy base, strip all "Design rule"/"Action" lines (solutions belong in Develop), restore all 11 participant columns, add from ds-flash the canonical counts table up top, the "don't quote old figures" note, Anger / Planned future / Cannot cut contact / Physical impact as separate patterns, and the "What helps" list. Move both original drafts to `~/code/worktrees/`. Show revised draft, no Notion write.
2. WORKER-NOTION-001: install direct full read/write Notion MCP integration named "Workers" into agy, claude and opencode on the VPS. Env var: `NOTION_WORKERS_TOKEN`. Ivan places the token on the VPS himself; no token in chat. Probe each CLI: read the Discover page, then create and delete a test page under a scratch page. Show results, then log and push to hermes/work.

## Done

- Both original drafts moved from `/home/ubuntu/.local/state/git-sync/worktree/docs/discover/` to `/home/ubuntu/code/worktrees/drafts/` (agy draft 18,065 bytes, ds-flash draft 14,215 bytes).
- Revised draft written to `docs/discover/NOTION-ALIGN-006-revised-draft.md` in the worktree.
- Mechanical verification: zero `Design rule` / `Action` lines; participant header has 11 columns; 37 participant rows; canonical counts table present; "Do not quote the older ~24 / ~9 / ~12 figures as current" present; all four added patterns present; "What helps" section present.
- Nothing written to Notion.
- CLI MCP add syntax verified with a dummy-value probe on all three CLIs. All three expand `$VAR` into a literal value in their config files, so the token cannot remain only in the environment if added through the CLI commands. Dummy probes removed (opencode's entry needed a direct config edit to clear; `mcp` is now `{}`).

## Exact config plan (not yet applied)

Token source: `NOTION_WORKERS_TOKEN` placed by Ivan in `/etc/hermes/.env` (mode 600), exported into the shell before the commands run. Because all three CLIs store the expanded literal, the token will land in:
- agy: its MCP config (location not yet printed by `agy mcp list`; must inspect before writing)
- claude: `/home/ubuntu/.claude.json` under `mcpServers` (local scope, project `/home/ubuntu`)
- opencode: `/home/ubuntu/.config/opencode/opencode.jsonc` under `mcp`

Commands, flags before the name where required:
```
agy mcp add --env NOTION_TOKEN="$NOTION_WORKERS_TOKEN" Workers npx -y @notionhq/notion-mcp-server
claude mcp add Workers -e NOTION_TOKEN="$NOTION_WORKERS_TOKEN" -- npx -y @notionhq/notion-mcp-server
opencode mcp add Workers --env NOTION_TOKEN="$NOTION_WORKERS_TOKEN" -- npx -y @notionhq/notion-mcp-server
```
No product-workspace source edits needed for this integration. Files affected on the VPS are the three CLI configs only.

## Probe plan (blocked on token)

Discover page ID: `42ad3564-4db7-814f-a3c0-ee37edf09265`.
Scratch page: to be created by Ivan, or proposed by me before use.
Per CLI: read the Discover page, create a test page under the scratch page, delete the test page. Show exact tool responses.

## Blocked

`NOTION_WORKERS_TOKEN` is not present in `/etc/hermes/.env` or the shell as of this log. Nothing was configured and no probe ran. No push yet. Do not claim the integration is installed until the token is present, configs applied, and probes return real results.
