# Task log: CODEX-RELOGIN-001

## 2026-12-13 · dev · claude-code (opus 5.5) · Auto device login when Codex is logged out
- Read: VPS ~/.codex (no auth.json since ~Nov 30; Hermes noted the expiry but never told Ivan), ~/.codex/log/codex-login.log, global/bin/delegate, hermes send --help
- Did: new global/bin/codex-relogin (device login + `hermes send` link/code, lock so one login at a time, "Codex is back" on success; no hermes → prints the command); delegate calls it when a codex call fails with 401/not logged in and reports "codex is not logged in"; war-room.md fallback codex-luna -> gem-app-hydrogen (plain codex shares the same login)
- Found: tests pass (test-codex-relogin 5/5, test-war-room-round 31/31, test-delegate-fallback); live VPS run with stub codex delivered the Telegram messages (code TEST-00000)
- Decided: on-failure trigger instead of a daily cron (Ivan, 2026-12-13)
- Next: Ivan reviews PR; merge → Hermes pulls itself
- Status: review

## 2026-12-13 · dev · claude-code (opus 5.5) · merged + deployed
- Did: PR #125 merged (37fc390); pulled Mac + VPS; linked codex-relogin into ~/.local/bin on both (delegate finds helpers via dirname $0, like orca-kit-clean). No souls/skills change: no soulgen/skills-link.
- Next: first real Codex logout confirms end to end
- Status: done
