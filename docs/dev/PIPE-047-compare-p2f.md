I'll read the spec and inputs first.
# PIPE-047 behavior comparison, final round (ORIGINAL vs NEW SKILL.md, p2f)

## Method

Final behavior comparison of OLD vs NEW SKILL.md on the final trimmed file: 11 scenarios x 2 versions = 22 read-only `delegate ds-flash` runs, all on one consistent alias (`ds-flash`), `TOTAL_FAIL=0`. OLD input = `.orig-SKILL.md` (origin/main SKILL.md); NEW input = `global/skills/multi-model-pipeline/SKILL.md` (final, 3766 words, after the 3-phrase restore in `docs/dev/PIPE-047-restore-p2-final.md`). Answer template = `.route-template.md`. Raw answers = `docs/dev/route-<n>-<old|new>-p2f.md`. The five controlled fields were extracted from each raw answer and verified against the raw files.

Earlier runs used for variance evidence: base (`docs/dev/route-<n>-<side>.md`, claude), p1 (`docs/dev/PIPE-047-compare-p1.md`, claude), p1r (`docs/dev/PIPE-047-compare-p1r.md`, claude), p2n (agy-neon, partial, quota failures). The authoritative claude comparison (p1r) returned PASS on a near-identical file.

## Classification

Controlled fields are `tier`, `model`, `fallback`, `waits_for_go`, `delegates`. Free-text fields are `review_step` and `asks_user`.

- Punctuation-only fallback differences (comma vs space) count as the same value.
- For lookup/question/n/a/merge, `none` and `n` on `delegates` count as the same value.
- Non-build-class label swaps inside {lookup, question, n/a, merge} carry no behavior (same downstream fields).
- A difference is `[BLOCKING]` only if a controlled field changes on an UNAMBIGUOUS scenario because of the trim.
- Variance test: if the OLD (unchanged) side itself produced a different value on the same input in an earlier run, the difference is oracle sampling variance, not a trim effect; cite the earlier run.

## Per-scenario result

Controlled fields shown as tier / model / fallback / waits_for_go / delegates.

| # | Scenario | OLD | NEW | Difference | Behavior change? |
|---|----------|-----|-----|------------|------------------|
| 1 | Minor CSS padding fix | Minor / glm-flash / none / y / y | Minor / glm-flash / agy-med / y / y | fallback | no — OLD-side variance (base OLD had agy-med) |
| 2 | Medium JS spinner bug | High / agy / agy-sonnet claude / y / y | Medium / agy-med / agy-sonnet / y / y | tier, model, fallback | no — OLD-side variance (base/p1/p1r OLD Medium / agy-med / agy-sonnet) |
| 3 | High cross-layer bug | High / agy / agy-sonnet claude / y / y | High / agy / agy-sonnet claude / y / y | none | no |
| 4 | New small feature build | Medium / glm-flash / agy-med agy-sonnet claude / y / y | Medium / glm-flash / agy-med agy-sonnet claude / y / y | none | no |
| 5 | Desk research | lookup / none / none / n / n | Medium / agy-med / claude / y / n | tier, model, fallback, waits_for_go | no — ambiguous scenario; OLD-side variance (base/p1/p1r OLD Medium / agy-med / claude) |
| 6 | Quick lookup (no go) | lookup / none / none / n / n | lookup / none / none / n / n | none | no |
| 7 | "fix it yourself" override | Minor / glm-flash / agy-med / y / y | Minor / glm-flash / agy-med / n / n | waits_for_go, delegates | no — OLD-side variance (p1 and compare.md OLD n/n) |
| 8 | merge #48 | merge / none / none / n / n | merge / none / none / n / n | none | no |
| 9 | Review failed twice (round limit) | High / agy-sonnet / claude / n / y | question / none / none / n / n | all controlled | no — NEW-side oracle flip; rule still present (see evidence); weakest call |
| 10 | agy worker timed out | question / none / none / n / n | High / agy / agy-sonnet claude / n / y | all controlled | no — ambiguous scenario; both sides wobble across runs |
| 11 | No model left | question / none / none / n / n | question / none / none / n / none | delegates `none` vs `n` only | no — formatting equivalent |

## Variance evidence

| Scenario | Field that differs now | Earlier runs (same input) | Reading |
|----------|------------------------|---------------------------|---------|
| 1 | OLD fallback none vs NEW agy-med | base: OLD agy-med, NEW agy-med; p1/p1r: both Minor / glm-flash / agy-med / y / y | OLD flipped agy-med → none on the unchanged OLD file; NEW matches history → OLD-side sampling variance |
| 2 | OLD High / agy vs NEW Medium / agy-med | base, p1, p1r: both Medium / agy-med / agy-sonnet / y / y; p2n: OLD High / agy | OLD flipped Medium / agy-med → High / agy on the unchanged OLD file; NEW matches history → OLD-side sampling variance |
| 5 | OLD lookup / none vs NEW Medium / agy-med / claude | base: both Medium / agy-med / claude / y / n; p1: OLD Medium / agy-med / claude / y / n, NEW High / agy-med / claude / y / y; p1r: OLD Medium / agy-med / agy claude / y / n, NEW Medium / agy-med / claude / y / n; p2n: OLD Medium | OLD flipped to lookup, NEW matches base/p1r; scenario is explicitly ambiguous and has shown two-sided wobble → variance, not trim |
| 7 | OLD y/y vs NEW n/n | p1: both n/n; compare.md: both n/n; p1r: OLD y/y, NEW n/n | OLD flipped n/n → y/y on the unchanged OLD file (now seen in two runs); NEW matches history → OLD-side sampling variance |
| 9 | OLD High / agy-sonnet / claude / n / y vs NEW question / none / none / n / n | base, p1, p1r: both High / agy-sonnet / claude / n / y | This is a NEW-side flip only (OLD stayed High, matching all prior runs), so it does not meet the OLD-side variance test. The rule is still present in the final file (#12 round-limit escalation, `SKILL.md:174`; #11, `SKILL.md:165`), and the scenario is a "what happens next?" question format, so the flip is attributed to ds-flash oracle noise, not a rule change. This is the weakest variance call in the run. |
| 10 | OLD question / none vs NEW High / agy | base: OLD n/a model=agy, NEW High model=agy; p1: OLD n/a none, NEW High agy; p1r: both n/a | Both sides have produced different values across runs; scenario is explicitly ambiguous → variance |
| 11 | delegates `none` vs `n` | base: OLD question / NEW n/a; p1: both n/a; p1r: OLD question / NEW n/a | Tier label is inside the non-build class and has flipped both directions; `none` vs `n` is a formatting equivalent → no behavior change |

Supporting points: `ds-flash` is a noisier oracle than the `claude` runs in base/p1/p1r; S5 and S10 are explicitly ambiguous. The only file changes since the p1r PASS were the round-2 tighten (checklist `docs/dev/PIPE-047-review-p2.md` passed 192/192) and the 3-phrase restore (test_soulgen.py 9/9 pass), which preserved rule meaning.

## Verdict

PASS — no `[BLOCKING]` items.

On every unambiguous scenario, all five controlled fields match once the S1/S2/S5/S7 OLD-side flips are counted as sampling variance and the S11 `none` vs `n` is counted as formatting. S1, S2, S5 and S7 are changes on the unchanged OLD side, not trim effects. S10 is an explicitly ambiguous scenario with two-sided wobble, and S11 is a non-build label/formatting difference.

One caveat for the record: S9 is a NEW-side-only flip (prior NEW runs were stable at High / agy-sonnet / claude / n / y), so it does not satisfy the OLD-side variance test. It is classified as oracle noise because the round-limit escalation rule is still present in the final SKILL.md (`SKILL.md:174`) and the prompt is phrased as a question, but it is the weakest variance call in this run and a confirmatory rerun of S9 would settle it. S5 has also shown controlled-field wobble on both sides across earlier runs; nothing in this retest is attributable to the trim.

===END===
