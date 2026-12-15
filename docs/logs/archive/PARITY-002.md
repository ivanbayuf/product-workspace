# PARITY-002 — Repo binding by pasted link

## 2026-12-04 · dev · claude-code · repo-link rule + SOUL cleanup
- Read: SKILL.md Rule #10, soul-template.md, souls.json, soulgen.py, repo-guard (bind, resolve_profile), docs/logs/PARITY-001.md
- Did: on branch claude/parity-002-repo-link (worktree ~/code/product-workspace-parity-002, off origin/main d8b594f):
  - SKILL.md Rule #10 + soul-template.md: when nothing is bound, ask "Paste the repo link, or say 'no repo'."; the user creates repos, bots never do; on a link + yes, clone to `~/code/<repo>` if missing, then `repo-guard bind --project <repo> --repo <link> --workdir ~/code/<repo> --set-active` (profile auto-resolves).
  - souls.json: removed the portfolio claim from meeting-transcriber (portfolio belongs to newbot2 / Portfolio Migration); general gets "no repo: never edit code, never ask for a repo link".
  - docs/dev/hermes-only.md: OpenCode credits, cron monitors, VPS checkout cleanup, `~/code` layout.
- Found: `to-do` (Orca) and `todo` (Hermes) are separate bots, not a duplicate. `~/code/<project>` is PARITY-001's intended layout, not a bug. IELTS is an app project bot, so it uses the paste-link flow, not "no repo". Non-pipeline bots (to-do, todo) render no repo rule.
- Checks: soulgen --out-dir /tmp/soulgen-check-002 OK; test_soulgen 5/5 OK; test-repo-guard 53 cases 0 failed; test-delegate-fallback ALL CASES PASS.
- Not done (needs the VPS or user): live SOUL redeploy, binding the 5 repo bots, wrong-repo canary on the VPS, VPS checkout cleanup, `~/code` layout on the VPS, no-stop-after-every-step change (waits on the 3-phase test), newbot2 → portfolio rename (later).
- Next: user reviews the diff; commit, merge and redeploy only on the user's OK.
- Status: done (committed and merged to main on user OK; not pushed)

## 2026-12-05 01:21 · dev · hermes (orchestrator) · closeout
- Read: docs/logs/PARITY-002.md, git log main, global/scripts/todo.py
- Did: appended closeout entry; verified c9ef2a2 is on main and origin/main
- Found: commit is merged and pushed; the earlier "not pushed" note is superseded
- Decided: task closed, no further work
- Next: none (closed)
- Status: done

## 2026-12-05 15:05 · dev · Claude Code (claude-opus-5-5) · close
- Did: confirmed finished (merged to main earlier; Next step already in place); closing so the digest stops listing it
- Next: none
- Status: done
