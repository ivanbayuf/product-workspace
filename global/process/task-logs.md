# Task Log Standard

Each task keeps one append-only log, `docs/logs/<task-id>.md`, so any model or new session can pick the task up. Entries are never edited; corrections are new entries.

## When to write
- One entry when a step ends (finished, failed or paused). A fallback model that takes over adds one line saying from which model and why.
- Task id: a short name you make up from the request, like `UX-014` or `onboarding-001`. Ask Ivan only if the task is unclear. One log can hold every role's entries.
- Logs are committed with the step's work.

## Entry format
```
## <YYYY-MM-DD HH:MM> · <role> · <model actually used> · <step>
- Did: <one line> → <output path, branch or commit>
- Next: <the exact next action and who does it>
- Status: done | in progress | returned for revision | paused | failed
```
Keep it to paths and one-line summaries; full output lives in its own file. Dev entries name the branch, commit and test result in "Did". Use real time (`date "+%Y-%m-%d %H:%M"`).

## Reading
- Continuing a task: read the latest entry first, then the files it points to.

## Never logged
- Secrets, tokens, credentials, connection strings.
- Personal or sensitive research data: summarize or redact.

## Retention
- Logs stay in Git. Finished logs may move to `docs/logs/archive/`; never delete them.
