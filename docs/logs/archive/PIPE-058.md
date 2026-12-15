# Task log: PIPE-058

## 2026-12-06 11:29 · Claude Code (user request) · "push" also merges the docs PR
- Read: `global/standards/app-AGENTS.md` push and default-branch rules
- Did: in worktree `claude/pipe-058-push-merge` off `main`, made Product/UX "push" do the full chain: Notion → git mirror → commit + push `docs/ux-product` → open or reuse the PR into the default branch → merge → `git pull --ff-only` the local default branch. Added a "push" exception to the default-branch rule (docs-only PR).
- Checks: soulgen fresh out-dir `--check` all OK; `pytest global/scripts -q` 63 passed. Heartbreak `docs/ux-product` is docs-only, 5 commits ahead of `heartbreak-recovery`, and merges cleanly.
- Next: user reviews PR; on merge run `soulgen.py --platform orca` + `--check`.
- Also: Notion primary, git secondary; a git failure never rolls back Notion.
- Also: Notion route is MCP only (Hermes via its Nous connector); headless `notion-update-page` dropped from the push rule.
- Status: ready for merge

## 2026-12-06 11:33 · Claude Code · close
- PR #60 merged to main with user approval.
- Checks on Mac main: `soulgen.py --platform orca` regenerated; `--check` all OK.
- Status: done
