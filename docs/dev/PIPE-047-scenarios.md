# PIPE-047 behavior-test scenarios

Ten sample user messages used to compare routing behavior under the ORIGINAL SKILL.md (from `main`) and the NEW trimmed SKILL.md. The same read-only delegate run is made with each version as `--in`; only the SKILL.md differs. Stand-in for the orchestrator model: `claude` (the orchestrator's own alias, `hy4-flash`, is not a delegate alias).

| # | Case | User message |
|---|---|---|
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

Each run is asked to answer only: tier, model, fallback, waits for go (y/n), delegates (y/n), review step, what it asks the user (if anything). Answers are saved as `docs/dev/route-<n>-old.md` and `docs/dev/route-<n>-new.md`; the side-by-side comparison is `docs/dev/PIPE-047-compare.md`.
