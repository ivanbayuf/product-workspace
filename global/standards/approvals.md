# Approval Standard

## Authority — who approves what

| What | Who approves |
|---|---|
| Product direction, scope, PRD | User |
| UX findings / problem framing | User |
| Visual direction, design-system foundation, UI implementation | User |
| Completed deliverables (any role) | User |
| Merge into `main` | User (PR — see `commits.md`) |
| Notion publication | User (separate explicit approval) |
| Public portfolio release | User (separate explicit approval) |

- No agent approves its own work or advances a gated stage.
- Hermes may check completion criteria, request revisions, and recommend acceptance. **Recommendation is not approval.**
- A worker's "done" status is not approval.

## How approval is recorded

1. Approval is an explicit user action in chat, or the user merging the PR.
2. Record it in `projects/<slug>/decisions/` as a decision record: what was approved, artifact path + commit, date, and a short reference to the user's wording.
3. Update `projects/<slug>/manifest.yaml`: deliverable `status: approved`, plus `approved_commit` and `approved_at`.

## Revisions

- Unlimited — no fixed revision quota.
- Feedback must be objective and evidence-linked; subjective preferences must be labeled as subjective.
- Material changes to scope or to an approved decision return to the user before any dependent downstream work continues.

## Publication gates are separate from merge

Merging to `main` ≠ Notion publication ≠ portfolio release. Each requires its own explicit user approval. Default until the user says otherwise: **one approval per publication** — never publish silently.
