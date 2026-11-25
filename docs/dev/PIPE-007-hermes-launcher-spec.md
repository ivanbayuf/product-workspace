# PIPE-007 spec: fallback + return for the Hermes worker launcher

This is the same requirement already implemented in `global/bin/delegate`, written for Hermes's
worker launcher. It is a behavioural spec, not code.

## Inputs

Every dispatched step carries:

- **step**: the task id, role and prompt (as today).
- **primary alias**: the model the step would normally run on.
- **ordered fallback list**: a list of aliases, first entry = first fallback. It must be copied from
  the step's §3 table by the caller. The launcher must never hardcode, reorder or invent a list. An
  empty list means "no automatic switching" and the step simply fails as it does today.
- **star flag**: true when the step is a ★ step.
- **redaction flag**: true only when the inputs contain no raw research data or participant details
  (the same flag as AGENTS.md rule 7 / delegate's `--redacted`).

## Failure classes

For each attempt, read the model's error text and its exit status.

- **Quota or usage limit**: the error mentions a quota, usage/rate limit, too many requests,
  HTTP 429, insufficient quota, a reached limit, an exceeded allowance, a reset, or "try again
  after". The step is not retried on the same model.
- **Temporary**: a timeout (including the launcher killing a step at its time limit), overload,
  any 5xx, and any error that does not match the quota class. Also a non-answer (empty output, or
  the model saying it could not read or access its inputs).
- Anything unreadable defaults to temporary.

For a quota failure, parse a reset time from the error text. Accept an ISO date-time (with or
without `Z`/offset), a bare date (midnight UTC), or a bare `HH:MM UTC`. If the text also gives only
a time already in the past, treat it as the next day. If no reset time can be parsed, the block
expires six hours after the failure.

## Blocked-until store

Keep a runtime store outside the repository, one record per model alias:

- key: the alias.
- value: the reset time as an instant, plus the alias that took over (or "none").

Mark a model blocked on a quota failure with the parsed or 6-hour deadline. A model is skipped
whenever its deadline is still in the future. Records are runtime state only and are never committed.
A record counts when its leading epoch parses; a malformed tail does not invalidate it. Expired
records are ignored and cleaned up on the model's next success.

## Switching

- Start at the primary, then walk the ordered fallback list, skipping duplicates.
- On a quota failure: write the record, then move to the next allowed model.
- On a temporary failure: retry the same model once. If it fails again, move to the next allowed
  model for this call only and write no record.
- Never switch a step that is not carrying a caller-supplied list.

## Automatic return

The queue always starts with the primary. When a model's recorded deadline has passed, the primary
is tried first again. If it succeeds, delete its record and report the return (who handed back to
whom). A blocked fallback model that is no longer blocked should be tried again on a later call in
the same way.

## Guards (never violated)

1. If the redaction flag is not set, exclude every free model (agy, nemotron, agnes) from all
   automatic switching. Skipping them is not a failure; continue the list.
2. If the star flag is set and the primary is claude-opus, the step never switches. On a quota
   failure, record it and park; on a temporary failure, retry once and then park.
3. If no allowed model remains (all excluded or all blocked, whether at the start or mid-run),
   park the step.

## Park condition

"Park" means: write the task-log entry, print the primary and the fallback list, say that nothing
was switched and that the user must choose the next model, and exit non-zero. Never degrade
silently to an unlisted or disallowed model.

## Logging and reporting

Every switch in either direction is appended to the task log and echoed in the reply: the model
handed away from, the model taking over, the failure class, and the blocked-until time for quota
failures. Returns are logged the same way. No approval prompts are issued in the automatic path;
the user is informed, not asked.
