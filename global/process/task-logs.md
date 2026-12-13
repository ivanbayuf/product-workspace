# Task Log Standard

Every task keeps a **task-scoped, append-only log**: one file per task ID. Entries are never edited or deleted; corrections are appended as new entries.

Purpose: no context is lost. Any model, fallback, or new session can continue a task by reading the log.

## Where logs live
- `docs/logs/<task-id>.md` in the app repo the task belongs to.
- Task ID format: `<ROLE>-<number>` for single-role work (e.g., `UX-014`), or `<feature>-<number>` for work that spans roles (e.g., `onboarding-001`). One task log can hold entries from every role that works on it.
- Logs are committed together with the step's approved work.

## Who writes entries
- **Every worker** (Product, UX, UI, Dev): one entry when the task starts and one when it ends. Each `delegate` and `critique` call logs itself, so don't add entries for those.
- **Every critic:** one entry per critique.
- **Fallback models:** one entry when taking over: from which model, and why (limit hit, looping, drifting).
- **Independent contributors** (Muse, Claude Code): one entry per pushed branch: what changed and why.
- **User approvals:** the worker who presented the work appends the approval entry after the user approves, and links the decision-log entry.

## Entry format
```
## <YYYY-MM-DD HH:MM> · <role> · <model/tool actually used> · <phase / step>
- Read: <paths + commit>
- Did: <one line> → <output path>
- Found: <key points, one line each>        (critiques, reviews, tests)
- Decided: <what was accepted/rejected and why, or "—">
- Next: <the exact next action and who does it>
- Status: done | in progress | returned for revision | paused | failed
```

Keep entries short: paths and one-line summaries. Full output lives in its own file, never pasted into the log.

## What entries must record
- The **model actually used**, as shown by the tool, not as intended.
- Inputs consumed and outputs produced (paths, commits).
- Critique decisions: what was raised, accepted, or rejected, and why.
- Handoffs: from role → to role, with the artifact list.
- Failures: what failed, at which step, and where it was routed.
- **Next:** always filled in. This is what the next session continues from.

## Dev entries additionally record
- Branch names and commit SHAs (pinned contributor commit, integration branch).
- Changed files.
- Build/test command, pass/fail, and where the full output lives.

## Reading logs
- A new session, fallback, or handoff reads **only the latest entry** of its task log first, then the files it points to. Read older entries only if the latest one is unclear.
- If the previous step has no end entry, flag it to the user before continuing.

## Never logged (redaction)
- Secrets, tokens, credentials, connection strings.
- Personal or sensitive research data (participants' details, confidential figures): summarize or redact.
- Anything that would leak if the log later flowed into Notion or a portfolio.

## Retention
- Logs stay in Git for the life of the project.
- After a release, finished task logs may move to `docs/logs/archive/`. Never delete them.
