# Task log: PIPE-057

## 2026-12-06 · Claude Code (user: "do it") · Make Notion canonical for app Product/UX docs
- Read: `AGENTS.md`, `README.md`, `global/standards/{app-AGENTS,documentation}.md`, `global/process/prd.md`
- Did: in worktree `claude/pipe-057-notion-canonical` off `main` `e6f3c3d`, removed "Notion canonical once pushed" wording. Notion is now always canonical for Product/UX: bots read Notion first; git `docs/product/` + `docs/ux/` are a read-only mirror. On "push", the orchestrator shows the exact content in chat, waits for OK, writes directly to Notion, then mirrors git. Worker drafts stay in delegate output files.
- Checks: `soulgen.py --out-dir $TMPDIR/soulgen-057 --check` OK; `pytest global/scripts -q` 63 passed; grep shows no remaining "canonical once pushed".
- Decided: user chose direct Notion writes with a show-in-chat gate on "push". Edited by Claude Code directly, not delegated through Dev triage.
- Next: user reviews PR; on merge, run `soulgen.py --platform orca` + `--check`.
- Status: ready for merge
