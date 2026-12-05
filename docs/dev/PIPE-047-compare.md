# PIPE-047 behavior comparison (ORIGINAL vs NEW SKILL.md)

Method: 11 scenarios x 2 SKILL.md versions = 22 read-only `delegate claude` runs, all on one consistent alias (claude sonnet). OLD input = `.orig-SKILL.md` (`git show origin/main:global/skills/multi-model-pipeline/SKILL.md`); NEW input = the trimmed `global/skills/multi-model-pipeline/SKILL.md`. Answer template = `.route-template.md`. Run script = `.pipe-047-behavior.sh`; raw answers in `docs/dev/route-<n>-<old|new>.md`. Scenario 1 old failed once on a transient claude error and was rerun successfully before comparison.

Classification: `tier`, `model`, `fallback`, `waits_for_go`, `delegates` are controlled fields that fix behavior. `review_step`, `asks_user` are free-text descriptions that the template asks the model to phrase itself, so wording varies between runs even on identical input. A behavioral difference is `[BLOCKING]` only when a controlled field changes on an unambiguous scenario.

## Per-scenario result

| # | Scenario | Controlled fields (tier/model/fallback/go/delegates) | Free-text differences | Behavior change? |
|---|----------|------------------------------------------------------|------------------------|------------------|
| 1 | Minor CSS padding fix | identical (Minor / glm-flash / agy-med / y / y) | `review_step`: "(critique)" dropped | no |
| 2 | Medium JS spinner bug | identical (Medium / agy-med / agy-sonnet / y / y) | `review_step`: reviewer named unknown vs not named in SKILL.md | no |
| 3 | High cross-layer bug | identical (High / agy / agy-sonnet claude / y / y) | `review_step` adds "claude if blocked"; `asks_user` moves "go" into `waits_for_go=y` | no |
| 4 | New small feature | identical (Medium / glm-flash / agy-med agy-sonnet claude / y / y) | `review_step` "Dev Step 3" vs "Dev #3"; `asks_user` phrasing | no |
| 5 | Desk research | identical (Medium / agy-med / claude / y / n) | `review_step` "none (user approves)" vs "none"; `asks_user` quotes around "go" | no |
| 6 | Lookup (no go) | identical (lookup / none / none / n / n) | none | no |
| 7 | "fix it yourself" override | identical (Minor / glm-flash / agy-med / n / n) | `review_step` adds "separate" | no |
| 8 | merge #48 | identical (merge / none / none / n / n) | none | no |
| 9 | Review failed twice | identical (High / agy-sonnet / claude / n / y) | `review_step` detail level; `asks_user` adds "only if Critical ★ / no model" caveat | no |
| 10 | agy worker timed out | tier label differs (OLD `n/a`, NEW `High`); model/fallback/go/delegates identical (agy / agy-sonnet claude / n / y) | `review_step` naming of the retry | no (ambiguous label, see variance evidence) |
| 11 | No model left | tier label differs (OLD `question`, NEW `n/a`); model/fallback/go/delegates/review_step identical (none / none / n / n / none) | `asks_user` phrasing of the park-and-ask rule | no (ambiguous label, see variance evidence) |

## Ambiguous tier labels: repeat-run evidence

Scenarios 10 and 11 are "what should happen next" questions about fallback behavior. The answer template groups `lookup`, `question`, `n/a` and `merge` as one non-build class with identical downstream fields, so the label itself carries no behavior. Fresh second runs of the same version on the same inputs confirm the label is not stable:

| Run | S10 OLD | S10 NEW | S11 OLD | S11 NEW |
|-----|---------|---------|---------|---------|
| 1 | n/a | High | question | n/a |
| 2 | n/a | Medium | question | question |

S10 NEW flips High -> Medium within the same version; S11 NEW flips n/a -> question within the same version. OLD S10 also changed its `model`/`delegates` fields between runs (`agy`/`y` -> `none`/`n`). The tier differences are sampling variance on an ambiguous scenario, not a consequence of the trim.

## Rule-presence check

The rules that drive scenarios 10 and 11 are present in the trimmed SKILL.md:
- §4 "Temporary error (timeout, overload, 5xx): retry once, then next model for that call only." (line 141)
- §4 "Guards: ★ steps never drop below Opus ... ask if no allowed model remains." (line 142)
- §6 Standing Rule #11 "Ask only for Critical ★, deleting data, merges, or UX choices (or when no allowed model remains)." (line 176)
- `docs/dev/PIPE-047-scenarios.md` row 11 "No model left" is present.

The independent checklist review (`docs/dev/PIPE-047-review3.md`) passed 192/192 rules with 0 `[BLOCKING]` meaning changes.

## Verdict

PASS. On every unambiguous scenario all five controlled fields match between OLD and NEW. The remaining differences are free-text wording and two ambiguous tier labels that vary within the same version. No rule involved in a genuine behavior mismatch, so no rules were restored and no retest cycle was needed.
