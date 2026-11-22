# Commit and Branch Standard

## Branches

```text
main                 approved, integrated state
├── hermes/work      shared working branch for Hermes workers
├── muse/<topic>     independent Muse proposals
└── claude/<topic>   independent Claude Code work
```

- **`main`:** no agent commits directly to it. The only exception is Claude Code's user-authorized direct-`main` mode, which requires explicit user authorization for that specific change and cannot be triggered by a worker or an implicit instruction.
- **`hermes/work`:** Hermes workers may push task-scoped commits automatically. Never force-pushed.
- **`muse/*`:** Muse only. The user reviews before Hermes integrates — Muse never merges to `hermes/work` or `main` itself.
- **`claude/*`:** Claude Code independent work, integrated through PR review.

## Commit format

Small and task-specific, with a meaningful subject and metadata (task, agent/role, reason, changed files):

```text
[UX] Update emotion intensity research

Task: UX-014
Agent: UX
Reason: Incorporate reviewed research findings
Files:
- projects/<slug>/ux/research/emotion-intensity.md
```

## Rules

- No force-push from automated workflows; preserve commit history and unfinished work.
- Never discard, silently overwrite, or rewrite another contributor's work.
- Never push stale work over a newer `main` — synchronize first (see `handoffs.md`).
- One active editor per file at a time; Git remains the final conflict detector.

## Merging to `main` (user's standing convention, 2026-11-23)

1. Open a PR from `hermes/work` (or an integration branch).
2. Present to the user **in chat**: PR diff summary, changed-files list, and check results.
3. **Wait for the user's explicit approval — every merge.** A worker's "done" or passing checks are not approval.
4. For large or risky changes the user may review and merge locally on their Mac instead.
5. Check results: while no CI is configured (open item), this means locally run validations (YAML parse, link/structure checks) plus whatever checks GitHub reports on the PR.
