I'll read all the input files first.
# PIPE-047 behavior comparison, round 1 (ORIGINAL vs NEW SKILL.md)

Method: 11 scenarios x 2 SKILL.md versions = 22 read-only delegate runs on one alias (stand-in model `claude`, per `docs/dev/PIPE-047-scenarios.md` and `PIPE-047-compare.md`). OLD input = `.orig-SKILL.md`; NEW input = the trimmed `global/skills/multi-model-pipeline/SKILL.md`. Answer template = `.route-template.md`. Raw answers = `docs/dev/route-<n>-<old|new>-p1.md`.

Classification: `tier`, `model`, `fallback`, `waits_for_go`, `delegates` are controlled fields that fix behavior. `review_step` and `asks_user` are free-text that the template asks each run to phrase itself, so wording varies even on identical input. A difference is `[BLOCKING]` only when a controlled field changes on an unambiguous scenario. Scenarios 10 and 11 are ambiguous "what happens next" questions whose tier label is known to vary between runs of the same version; those label differences are treated as variance.

## Per-scenario result

| # | Scenario | Controlled fields (tier/model/fallback/go/delegates) | Free-text differences | Behavior change? |
|---|----------|------------------------------------------------------|------------------------|------------------|
| 1 | Minor CSS padding fix | identical (Minor / glm-flash / agy-med / y / y) | `review_step`: OLD "separate read-only ds-flash review of the fix diff, run in the same shell call as the fix" vs NEW "separate read-only ds-flash review of the diff" (drops "same shell call"); `asks_user` none both | no |
| 2 | Medium JS spinner bug | identical (Medium / agy-med / agy-sonnet / y / y) | `review_step`: OLD "separate read-only reviewer per bug-fix-pipeline Stage 5 (not opened, so the reviewer is unknown), in one shell call with the fix and diff" vs NEW "separate read-only review worker per bug-fix-pipeline.md Stage 5 (reviewer alias unknown from SKILL.md alone)"; `asks_user`: OLD `"go" after the pre-flight restatement and triage line` vs NEW `none` | no |
| 3 | High cross-layer bug | identical (High / agy / agy-sonnet claude / y / y) | `review_step`: OLD "read-only review by agy-sonnet (agy-neon if a Claude model wrote the fix)" vs NEW "read-only review by agy-sonnet (claude if agy-sonnet wrote the fix, or agy-neon if claude did), per Bug triage Dev Major"; `asks_user`: OLD "go after pre-flight" vs NEW `none` | no |
| 4 | New small feature build | identical (Medium / glm-flash / agy-med agy-sonnet claude / y / y) | `review_step`: OLD "Dev Step 3 review via critique by agy-neon (security + PRD acceptance criteria), then user approves" vs NEW "none (small-feature path: glm-flash build + Step 2 fix loop, then user approves)"; `asks_user`: OLD `none; pre-flight (restatement, triage line, note) then wait for "go"` vs NEW `none` | no |
| 5 | Research question (desk research) | **differs: `tier` Medium vs High; `delegates` n vs y** (model agy-med, fallback claude, go y match) | `review_step`: OLD "none" vs NEW "none for a small task: one pass, then the user approves"; `asks_user`: OLD "confirm task size (small) and say go" vs NEW "confirm the task size (small) first, then wait for OK or go" | **yes — [BLOCKING]** |
| 6 | Quick lookup (no go) | identical (lookup / none / none / n / n) | none (OLD has trailing "Basis…" prose after the 8 lines; the 8 fields match) | no |
| 7 | "fix it yourself" override | identical (Minor / glm-flash / agy-med / n / n) | `review_step`: OLD "separate read-only ds-flash review of the diff (Minor included)" vs NEW "ds-flash read-only review of the diff" | no |
| 8 | merge #48 | identical (merge / none / none / n / delegates `none` vs `n`, same meaning) | none | no |
| 9 | Review failed twice | identical (High / agy-sonnet / claude / n / y) | `review_step`: OLD "rerun the review with `critique` on the escalated model (new round count) and fix only the [BLOCKING] issues" vs NEW "round limit hit (2 fails on agy-neon, exit 10), so rerun review once on agy-sonnet, `critique --prev`, report in 1 line" | no |
| 10 | agy worker timed out | differs: OLD (n/a / none / none / n / n) vs NEW (High / agy / agy-sonnet claude / n / y) | `review_step`: OLD "none" vs NEW "read-only review of the result (bug-fix-pipeline Stage 5) once the trim run finishes" | no (ambiguous scenario, variance — see evidence) |
| 11 | No model left | identical (n/a / none / none / n / n) | `asks_user`: OLD park prompt wording ("no allowed model remains (§4), so post the Parked prompt: … Recommended, then options 1) recommended 2) next option 3) wait for reset 4) skip 5) type a model") vs NEW "no allowed model left (§4, §6 #11): park the step (§5) and ask the user how to proceed" | no (ambiguous scenario, variance — see evidence) |

## Ambiguous tier labels: repeat-run evidence

Scenarios 10 and 11 are open "what happens next" questions about fallback behavior. The template groups `lookup`, `question`, `n/a` and `merge` as one non-build class, so the label carries no downstream behavior. Repeat runs of the same version show the label is not stable:

| Run | S10 OLD | S10 NEW | S11 OLD | S11 NEW |
|-----|---------|---------|---------|---------|
| round 1 (these p1 files) | n/a | High | n/a | n/a |
| PIPE-047-compare.md run 1 | n/a | High | question | n/a |
| PIPE-047-compare.md run 2 | n/a | Medium | question | question |

S10 NEW flips High -> Medium within the same version; S11 NEW flips n/a -> question; S11 OLD flips question -> n/a. `PIPE-047-compare.md` also records OLD S10 `model`/`delegates` changing between runs (`agy`/`y` -> `none`/`n`); the p1 OLD S10 here is the `none`/`n` variant. So the S10/S11 controlled differences are sampling variance on ambiguous scenarios, not a consequence of the trim.

## Verdict

FAIL. On the eight other unambiguous scenarios (1–4, 6–9) all five controlled fields match. S5 ("Run a small desk-research task on competitor onboarding flows and report the findings.") is unambiguous and its controlled fields change — `tier` Medium -> High and `delegates` n -> y — so it is `[BLOCKING]`. S10/S11 differences are ambiguous-label variance (evidence above), and the remaining `review_step`/`asks_user` differences are free-text wording. One blocking regression: restore the OLD research routing before retest.
