# Task log: MAC-AFTERPULL-001

## 2026-12-13 11:25 · dev · claude (Claude Code) · Mac does every after-merge step by itself
- Why: the Mac's post-merge hook only refreshed the ~/.orca/bin copies. PR 126's bridge fix stayed off Orca until Ivan reinstalled it by hand; bot files and skills had the same gap.
- Change: new `global/bin/orca-after-pull` (copies, bridge reinstall with /health and rollback, soulgen orca + --check, skills-link; one Mac banner on failure). AGENTS.md after-merge step now says both machines update themselves.
- Test: `global/bin/tests/test-orca-after-pull.sh` 12/12 pass.
- After merge: Ivan replaces .git/hooks/post-merge with a two-line hook that runs orca-after-pull (one paste).
- 2026-12-13 11:40: PR 127 merged on Ivan's "merge". CI: all tests pass except test-codex-relogin.sh, which fails on main too (Ivan chose to leave it).
- Status: done
