# Commands and re-entry prompt syntax

Moved from SKILL.md §8 Commands. Routing and approval rules remain in `SKILL.md §8`.

- `status`: all steps per phase: done / stale / parked / not run, last model, last run.
- `run <phase> <step>`: run that single step, then stop.
- `run <phase> from <step>`: run to the end of the phase; stop only at approvals and fallbacks.
- `back <phase> <step> "note"`: rerun that step with the note added to its input, list the dependent steps that are now stale.
- `fix <file> "change"`: targeted fix outside the pipeline. Change only what was asked, show the diff, user approves or rejects (model routing: `SKILL.md §8 Commands` / `Bug triage`).
- `next`: run the suggested next step.

When the user describes a problem without a command, use `references/re-entry-maps.md` to propose an entry point:

```
[Re-entry] <what was found>
Proposed: <phase> step <#> (<model>) → then <steps / items>
1) proposed   2) <alternative entry>   3) fix only, no reruns   4) type a step
```
