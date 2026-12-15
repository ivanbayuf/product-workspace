# Workflow Standard

One page for who approves what, branches, commits, parallel work and where docs live. Replaces `approvals.md`, `commits.md`, `handoffs.md` and `documentation.md`.

## Ivan approves
- Product direction, scope, PRD, UX findings, visual direction and finished deliverables.
- Two words: **"push" = write to Notion**, **"merge" = put work on `main`** (or the repo's default branch). Passing checks or a worker's "done" are not approval. The merged PR is the record; nothing else needs writing.
- Saving work needs no OK: commit to a work branch, push the branch and open the PR yourself once its checks pass. Only "merge" reaches `main`.
- Pre-approved merges: docs-only Notion mirror PRs (`app-AGENTS.md`) and `indexes/todos.md` via `todo.py --sync`.
- Notion writes need "push", after review (`app-AGENTS.md`). Public releases and portfolio deploys need a separate explicit OK; merging is not releasing.
- UI: Ivan reviews screens himself; no model critique on UI design. UI code gets a cross-family code review via `CHECK_ORDER` (`SKILL.md` Principle 2 / §4).
- No agent approves its own work or moves a gated stage forward. An orchestrator may recommend; that is not approval.
- A change to scope or to an approved decision goes back to Ivan before dependent work continues.

## Branches
- `main` (or the repo's default branch): no agent commits to it directly. Exceptions: `indexes/todos.md` via `todo.py --sync`; docs-only Notion mirror PRs; Claude Code when Ivan authorizes that specific change.
- `hermes/work`: shared Hermes branch. `claude/<topic>`: independent work, merged through a PR on Ivan's "merge".
- Don't edit another contributor's branch or unfinished work; open your own branch or PR instead.
- Never force-push, never rewrite history, never push stale work over a newer `main` (pull first).

## Commits
- Small and task-specific, with a clear subject line. Task, agent and file details live in the task log, not in the commit.

## Parallel work
- Distinct files can be worked on in parallel. If two contributors change the same file, Git shows the conflict; resolve it without discarding either side, and ask Ivan when the meaning conflicts (scope, approved content, unclear ownership).
- Hermes pulls `main` itself before new work and never pushes stale work over it.

## Where docs live
- Notion is the canonical source for app Product and UX documentation (mirrored into Git under `<app>/docs/` per `app-AGENTS.md`). Git holds all documentation and is the canonical source for code, workspace/process docs, task logs, and decisions. Figma holds design-system docs and key screens.
- Each app keeps docs in its own repo under `<app>/docs/` (`app-AGENTS.md`).
- Every material claim links to its evidence. No invented metrics. Label unfinished work `draft`. Lowercase-kebab file names; one file per artifact, history in Git.
- Never commit credentials, private user data or unapproved sensitive evidence.
