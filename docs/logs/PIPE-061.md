# Task log: PIPE-061

## 2026-12-06 12:26 · Claude Code (user request) · Product/UX "push" = Notion only; git mirrors Notion daily
- Read: `app-AGENTS.md`, `AGENTS.md` Rule 4, `documentation.md`, `approvals.md`, `prd.md`
- Did:
  - "push" writes Notion only, with no git. The git copy of Product/UX `docs/` is updated by a daily Hermes job or on "sync git" (also before UI/Dev handoffs). It exports Notion pages edited since the last mirror commit, commits pending `docs/logs/` and worker outputs, then commits, pushes and merges the docs-only PR and pulls.
  - Workers get a fresh Notion export as `--in`.
  - Session-start sync autostashes when the only changes are logs or worker outputs.
  - Rule 4 exception: the Notion `## Log` counts until the mirror runs.
  - The default-branch exception moved from "push" to the mirror job and "sync git".
  - `documentation.md` states the split: Notion = Product/UX, Figma = design, Git = code and everything else.
- Checks: soulgen `--check` OK; pytest 86 passed.
- Next: user merges; then set up the Hermes daily mirror job (paste message given in chat).
- Status: ready for merge

## 2026-12-06 12:26 · Claude Code · close
- PR #63 merged to main with user approval; Mac main pulled; `soulgen.py --platform orca` regenerated (app-AGENTS.md changed); `--check` all OK.
- Next: user sets up the Hermes daily mirror job (paste message in chat).
- Status: done
