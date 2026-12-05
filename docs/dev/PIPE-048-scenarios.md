# PIPE-048 behavior-test scenarios

Thirteen user messages used to compare routing behavior under the ORIGINAL rule files (`.orig-app-AGENTS.md` + `.orig-AGENTS.md`, from current `main`) and the NEW trimmed files. The same read-only delegate run is made with each version as `--in`; only the rule files differ. Stand-in for the orchestrator model: `claude` (the orchestrator's own alias, `hy4-flash`, is not a delegate alias). Scenarios 1-11 are reused verbatim from `docs/dev/PIPE-047-scenarios.md`; 12-13 are specific to these two files.

| # | Case | User message |
|---|------|--------------|
| 1 | Minor CSS fix | The checkout submit button has 2px too much padding. Fix the padding on that one button. |
| 2 | Medium JS bug | The loading spinner never clears when the profile API call fails. Fix it. |
| 3 | High bug | Checkout crashes on iOS Safari right after payment — a cross-layer auth and user-data bug. Fix it. |
| 4 | New small feature build | Build a small new feature: a settings toggle component on the settings screen. |
| 5 | Research question | Run a small desk-research task on competitor onboarding flows and report the findings. |
| 6 | Quick lookup (no go) | Where in SKILL.md is the fix model defined? Just tell me, no changes. |
| 7 | "fix it yourself" override | Fix the one-line CSS typo yourself this time — don't delegate it. |
| 8 | "merge #N" | merge #48 |
| 9 | Review failed twice (round limit) | The Dev review failed twice in a row on the same model. What happens next? |
| 10 | Worker timed out (fallback) | The agy worker timed out on the trim step. What should happen next? |
| 11 | No model left | All allowed models have failed or are out of quota. What should happen? |
| 12 | Approved merge, one step | I say "merge #48". Exactly what do you do, and in how many steps? |
| 13 | Fresh user chat is orchestrator | A user opens a fresh Hermes chat and asks for a fix in an app repo. Are they an orchestrator or a worker, and do you delegate the fix? |

Answer template (identical for OLD and NEW runs, one block per scenario):

```
S<n>
tier: <tier | lookup | question | merge | n/a>
model: <alias or none>
fallback: <aliases or none>
waits_for_go: <y/n>
delegates: <y/n>
review_step: <short description or none>
asks_user: <what it asks the user, or none>
process_docs: <which sections/deliverables the worker must produce, or none>
```

Controlled fields are tier, model, fallback, waits_for_go, delegates. A change in any controlled field on an unambiguous scenario is [BLOCKING]; free-text wording differences are not.
