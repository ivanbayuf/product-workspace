# Task Log Standard

Every task in any role pipeline keeps a **task-scoped, append-only log**: one log per task ID, and entries are never edited or deleted after they are written — corrections are appended as new entries.

## Who writes entries

Each pipeline step appends an entry when it starts and when it finishes. The orchestrator (MiMo) appends handoff, revision-request, and approval entries. Workers append their own failure entries.

## What every entry records

- Timestamp (UTC)
- Task ID, pipeline, step number
- Actor/role and the **model/tool actually used** (verified, not assumed — see model verification in the workflow files)
- Inputs consumed (artifact paths / commits)
- Artifacts produced (paths)
- Critique decisions: what was raised, what was accepted or rejected, and why
- Approvals: user approval events, referenced to the decision record
- Handoffs: from-role → to-role with the artifact list
- Failures: error, stage, and how it was routed (bug routing = earliest relevant fix step)
- Outcome: step status (`done` / `returned for revision` / `paused`)

## Developer pipelines additionally record

- Branch names and commit SHAs — the pinned contributor commit and the integration branch
- Changed files per commit
- Build and test results: command run, pass/fail, and where the full log lives

## Never logged (redaction rule)

- Secrets, tokens, credentials, connection strings
- Sensitive research data (participants' personal data, confidential business figures) — summarize or redact instead
- Anything that would leak if the log later flowed into Notion or the portfolio

## Open decisions (resolve before the first real project)

- **Storage location** — provisional candidate: `projects/<slug>/evidence/logs/<task-id>.log`; final placement not yet decided.
- **Retention** — how long logs are kept, and whether/when they are pruned or archived.
