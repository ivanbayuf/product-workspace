# Task log: PIPE-057

## 2026-12-06 · Claude Code (user: "do it") · Make Notion canonical for app Product/UX docs
- Read: `AGENTS.md`, `README.md`, `global/standards/{app-AGENTS,documentation}.md`, `global/process/prd.md`
- Did: in worktree `claude/pipe-057-notion-canonical` off `main` `e6f3c3d`, removed "Notion canonical once pushed" wording. Notion is now always canonical for Product/UX: bots read Notion first; git `docs/product/` + `docs/ux/` are a read-only mirror. Flow: user comments in chat → worker/orchestrator show findings in chat → discuss until done → "push" → Notion → git mirrors. Worker drafts stay in delegate output files.
- Checks: `soulgen.py --out-dir $TMPDIR/soulgen-057 --check` OK; `pytest global/scripts -q` 63 passed; grep shows no remaining "canonical once pushed".
- Decided: user set the flow (chat discussion, then push to Notion, then git mirrors). Edited by Claude Code directly, not delegated through Dev triage.
- Next: user reviews PR; on merge, run `soulgen.py --platform orca` + `--check`.
- Status: superseded by next entry

## 2026-12-06 11:18 · Claude Code (user: "fix") · Apply batched feedback items 2–6
- Read: `global/standards/app-AGENTS.md`, `global/bots/soul-template.md`, opencode session `ses_db6aee8f2ffemtjliNUPxdJp5i` (Heartbreak "Discovery - research" chat, 2026-12-06)
- Did (`app-AGENTS.md`):
  - Session sync once per chat.
  - "push" is the approval: no pre-flight, go, re-sync or extra checks. Notion MCP first (headless `notion-update-page` only without MCP). Update existing pages in place keeping format. No create, delete or archive unless asked; delete/archive needs "go". One git commit + push.
  - Notion Log newest on top.
  - Per-project memory in `docs/context.md`.
  - Every `delegate` gets a chat-context note.
  - Product/UX pre-flight names the pages read and what changes.
  - A review outputs proposed page edits shown in chat.
- Did (`soul-template.md`): push applies the edits agreed in chat.
- Did (Notion): *Project Template* and its 1. Discover Log hints now say "newest on top". 2–4 have no Log section.
- Checks: soulgen fresh out-dir `--check` 14 OK; `pytest global/scripts -q` 63 passed.
- Not done: existing Heartbreak Notion logs not re-sorted; no Dec 4 vs Dec 6 session comparison (cause of slowdown inferred from rules).
- Next: user reviews PR #59; on merge run `soulgen.py --platform orca` + `--check`.
- Status: ready for merge

## 2026-12-06 11:19 · Claude Code · close
- PR #59 merged to main with user approval (`7f53be4`).
- Checks on Mac main: `soulgen.py --platform orca` regenerated SOULs + `~/.config/opencode/AGENTS.md`; `--check` 6/6 OK.
- Status: done
