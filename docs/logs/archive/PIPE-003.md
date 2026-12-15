# Task log: PIPE-003

## 2026-11-25 14:45 · orchestration (owner session) · opencode · Sync global/bots/*.md with clean SOULs
- Read: ~/.orca/bots/{product,ux,ui,dev}/SOUL.md (post PIPE-002 cleanups), main's global/bots/*.md
- Did: worktree ~/bots-sync-wt, branch bots-soul-sync from main (4a8a89b). Copied each clean SOUL.md over its global/bots/<role>.md verbatim — one source of truth; owner annotations, model chains, 5a/5c numbering and kimi-code lines all gone with the old text.
- Found: drift risk remains (two copies); backlog item 2 covers sync checks for ROLE_*/bot.json, not these files.
- Decided: —
- Next: Ivan reviews the pasted raw diff and merges bots-soul-sync. No push.
- Round 2 (Ivan): stripped Orca-only lines from repo copies (reply-header line, ## Language, ## Never) — they stay in ~/.orca SOULs only. Amended.
- Status: in_review

## 2026-11-29 15:24 · orchestration · antigravity (Gemini 4 Hydrogen Medium) · Close stale PIPE-003 entry
- Read: `docs/logs/PIPE-003.md`, `global/bots/`
- Did: Marked `PIPE-003` `done` per Ivan's cleanup (`global/bots/{dev,product,ui,ux}.md` on `main` already match `bots-soul-sync`).
- Next: —
- Status: done
