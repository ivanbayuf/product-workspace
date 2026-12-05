# PIPE-047 behavior comparison, round 1 retest (ORIGINAL vs NEW SKILL.md, p1r)

## Method

11 scenarios x 2 SKILL.md versions = 22 read-only `delegate claude` runs, all on one consistent alias (claude sonnet), after the round-1 RESTORE edit (`docs/dev/PIPE-047-restore-p1b.md`, checklist retest round 1b passed). OLD input = `.orig-SKILL.md`; NEW input = the trimmed `global/skills/multi-model-pipeline/SKILL.md`. Answer template = `.route-template.md`. Raw answers = `docs/dev/route-<n>-<old|new>-p1r.md`; the five controlled fields extracted from all 22 answers = `.p1r-fields.txt` (verified against the raw answer files — all values match). Earlier run for variance evidence = `docs/dev/PIPE-047-compare-p1.md` (p1) and the original compare run `docs/dev/PIPE-047-compare.md`.

## Classification

`tier`, `model`, `fallback`, `waits_for_go`, `delegates` are controlled fields that fix behavior. `review_step`, `asks_user` are free-text phrased by the model each run, so wording varies even on identical input. Punctuation-only differences in a fallback list (comma vs space) count as the same value. A difference is `[BLOCKING]` only when a controlled field changes on an unambiguous scenario because of the trim. Scenarios 10 and 11 are explicitly ambiguous "what happens next" questions whose tier label is known to vary between runs of the same version; label-only differences there are variance. The template groups `lookup`, `question`, `n/a`, `merge` as one non-build class with identical downstream fields, so a label swap inside that class carries no behavior. When a field differs here, the earlier runs are used as variance evidence: if OLD itself produced a different value on the same unchanged OLD input in an earlier run, the difference is sampling variance, not a trim effect.

## Per-scenario result

| # | Scenario | Controlled fields (tier/model/fallback/go/delegates) | Free-text differences | Behavior change? |
|---|----------|------------------------------------------------------|------------------------|------------------|
| 1 | Minor CSS padding fix | identical (Minor / glm-flash / agy-med / y / y) | `review_step`: OLD adds "run in the same shell call as the fix" | no |
| 2 | Medium JS spinner bug | identical (Medium / agy-med / agy-sonnet / y / y) | `review_step`: reviewer named inline (claude/agy-neon conditions) vs per bug-fix-pipeline Stage 5 | no |
| 3 | High cross-layer bug | fallback differs only in punctuation: OLD "agy-sonnet, claude" vs NEW "agy-sonnet claude" — same value; rest identical (High / agy / y / y) | `review_step` wording of the cross-review condition | no |
| 4 | New small feature build | identical (Medium / glm-flash / agy-med agy-sonnet claude / y / y) | `review_step`: "Dev Step 3 review via critique (agy-neon)" vs "Dev #3 review via critique, agy-neon (standing override for codex)" | no |
| 5 | Desk research | fallback differs: OLD "agy claude" vs NEW "claude"; tier/model/go/delegates identical (Medium / agy-med / y / n) | `review_step`: "none" vs "none (small task, single pass; user approves)"; `asks_user` "propose" vs "confirm" task size | no — variance, not the trim (see evidence) |
| 6 | Quick lookup (no go) | tier label differs inside the non-build class: OLD `question` vs NEW `lookup`; model/fallback/go/delegates identical (none / none / n / n) | none | no — non-build label swap, see evidence |
| 7 | "fix it yourself" override | go/delegates differ: OLD y/y vs NEW n/n; tier/model/fallback identical (Minor / glm-flash / agy-med) | `review_step` "same shell call as fix" vs separate | no — OLD-side sampling variance (see evidence) |
| 8 | merge #48 | identical (merge / none / none / n / n) | none | no |
| 9 | Review failed twice | identical (High / agy-sonnet / claude / n / y) | `review_step`: "critique rerun on the escalated model" vs "Dev #3 reruns once on agy-sonnet after ROUND LIMIT refusal (exit 10)" | no |
| 10 | agy worker timed out | identical (n/a / none / none / n / n) | `asks_user`: both route to retry-once-then-next-model, phrased differently | no (ambiguous scenario; label variance) |
| 11 | No model left | tier label differs: OLD `question` vs NEW `n/a`; model/fallback/go/delegates identical (none / none / n / n) | `asks_user`: parked-prompt wording differs | no (ambiguous scenario; label variance) |

## Variance evidence

All differences found in this retest, judged against earlier runs of the same version on the same input:

| Scenario | Field that differs now | Earlier runs (same version, same input) | Reading |
|----------|------------------------|------------------------------------------|---------|
| 7 | OLD go/delegates y/y vs NEW n/n | p1 run: OLD n/n, NEW n/n (identical). compare.md run: identical (n/n). | OLD flipped n/n → y/y between runs of the unchanged OLD file → OLD-side sampling variance (the instructed example) |
| 5 | OLD fallback "agy claude" vs NEW "claude" | OLD fallback was "claude" in compare.md run, in p1, and NEW was "claude" in p1 and here; p1's NEW-side difference (tier High, delegates y) is now Medium/n matching OLD | OLD flipped claude → agy claude across runs of the unchanged OLD file; NEW's p1 outlier (High/y) also reverted → the controlled-field differences on S5 flip side and field between runs, so neither is a stable trim effect |
| 6 | OLD tier `question` vs NEW `lookup` | compare.md run and p1 run: identical (`lookup` both) | OLD flipped lookup → question between runs of the unchanged OLD file; both labels are in the non-build class with identical downstream fields (none/none/n/n) → label variance |
| 10 | none (fields now identical) | tier label was High → Medium (NEW) and model/delegates agy/y → none/n (OLD) across earlier runs | confirms the scenario is unstable by nature; this run's n/a/none/none/n/n match is consistent with that |
| 11 | OLD tier `question` vs NEW `n/a` | compare.md run 1: question/n/a; run 2: question/question; p1: n/a/n/a | the label flips within the same version in both directions; both labels are non-build class with identical downstream fields → label variance on an ambiguous scenario |

The rules driving scenarios 10 and 11 were already confirmed present in the trimmed SKILL.md (`PIPE-047-compare.md` §Rule-presence check), and the checklist review after the restore (`docs/dev/PIPE-047-review-p1r2.md`) passed.

## Verdict

PASS — no `[BLOCKING]` items. On every unambiguous scenario all five controlled fields match between OLD and NEW, counting the S3 fallback comma-vs-space as the same value and the S6/S11 tier labels as non-build-class label swaps. The two remaining controlled-field differences are sampling variance, not trim regressions: S7 (OLD flipped go/delegates to y/y after matching n/n in both earlier runs) and S5 (OLD flipped fallback to "agy claude" after producing "claude" in three earlier runs, while NEW's p1 outlier High/y also reverted to match). Note for the record: scenario 5 has now shown a controlled-field wobble on both sides across two runs, so a future third run should confirm it stays stable, but nothing in this retest is attributable to the trim.
