# NOTION-LOCAL-001 — local Notion copy for gem-app and Muse

## 2026-12-14 01:19 · dev · claude-opus-5-5 (Claude Duet, cloud) · build
- Did: Ivan asked for a local copy of Notion on Orca and Hermes, Notion stays canon, one way Notion → local, "read my Notion" reads the local copy, no git step. Added global/bin/notion-pull (copies an app's Notion tree to ~/notion/<app>/, only changed pages, research pages marked), global/config/notion-roots.json (heartbreak-recovery home page), Muse guard in delegate and swarm for research files, rules in app-AGENTS.md (1, 5, 6, Facts) and SKILL.md. Tests: global/bin/tests/test-notion-pull.py 7 passed (offline fake Notion); test-stage1 91/0, test-stage2 221/0; test-delegate-fallback 429/1, the same 1 fails on main (repo-guard SCP URL), unrelated. → branch claude/notion-local-copy
- Next: Ivan reviews the PR and says "merge". After merge, on each machine run "notion-pull heartbreak-recovery --check" then "notion-pull heartbreak-recovery"; if the key is missing, put it in ~/.config/orca-kit/notion-token (chmod 600). Not tested against live Notion from the cloud.
- Status: in progress
