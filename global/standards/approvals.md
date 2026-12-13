# Approval Standard

## Authority — who approves what

| What | Who approves |
|---|---|
| Product direction, scope, PRD | User |
| UX findings / problem framing | User |
| Visual direction, design-system foundation, UI implementation | User |
| Completed deliverables (any role) | User |
| Merge into `main` (or repo's default branch) | User (PR — see `commits.md`) |
| Notion publication | See `global/standards/app-AGENTS.md` (synced on user's `"push"` after review; merges & public releases stay User-gated) |
| Public portfolio release | User (separate explicit approval) |

- No agent approves its own work or advances a gated stage.
- Hermes may check completion criteria, request revisions, and recommend acceptance. **Recommendation is not approval.**
- A worker's "done" status is not approval.

## How approval is recorded

1. Approval is an explicit user action in chat, or the user merging the PR. A request that already says "merge", "push" or "deploy" counts: don't ask again.
2. Record it in the app repo's `docs/decisions/log.md`: what was approved, artifact path + commit, date, and a short reference to the user's wording; link it from the task log's approval entry (`task-logs.md`).

## Revisions

- Unlimited — no fixed revision quota.
- Feedback must be objective and evidence-linked; subjective preferences must be labeled as subjective.
- Material changes to scope or to an approved decision return to the user before any dependent downstream work continues.

## Publication gates are separate from merge

Merging to `main` (or the repo's default branch) ≠ Notion publication ≠ portfolio release. Default-branch merges and public portfolio releases always require explicit user approval, except the docs-only Product/UX mirror (daily job or `"sync git"`). Notion is written on the user's `"push"` after review per `global/standards/app-AGENTS.md` (never before review).
