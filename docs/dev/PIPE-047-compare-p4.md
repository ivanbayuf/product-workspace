# PIPE-047 behavior comparison, round 4 (ORIGINAL vs CURRENT SKILL.md, p4)

## Verdict

**PASS.** No `[BLOCKING]` items. Every controlled-field difference is either an oracle sampling flip on S1 or falls inside the explicitly ambiguous S9/S10 and a non-build S11, not a trim effect.

## Method

Round-4 behavior comparison of OLD vs CURRENT SKILL.md: 11 scenarios x 2 versions = 22 read-only `delegate ds-flash` runs, all on one consistent alias (`ds-flash`). OLD input = `.orig-SKILL.md` (6111 words, sha `a10ed0b2`); NEW input = current `global/skills/multi-model-pipeline/SKILL.md` (3860 words / 26016 bytes, sha `ac3d4315`). Answer template = `.route-template.md`. Raw answers = `docs/dev/route-<n>-<old|new>-p4.md`. Scenarios 1-9 were taken from `docs/dev/PIPE-047-regression-p4-run.log` (180s limit). Scenario 10 OLD came from the initial regression run (32s, 180s limit); scenario 10 NEW was retried at a 600s limit. Scenario 11 OLD and NEW came from `docs/dev/PIPE-047-retry-p4b.sh` (180s limit). All 22 raw files contain all 7 answer fields and none are empty. The five controlled fields were extracted from each raw answer and verified against the raw files.

The method, classification and variance test are carried over from `docs/dev/PIPE-047-compare-p2f.md`. Controlled fields are `tier`, `model`, `fallback`, `waits_for_go`, `delegates`; `review_step` and `asks_user` are free text. Punctuation-only fallback differences (arrow vs comma vs space) count as the same value. For lookup/question/n/a/merge, `none` and `n` on `delegates` count as the same. A difference is `[BLOCKING]` only if a controlled field changes on an UNAMBIGUOUS scenario because of the trim; if the OLD (unchanged) side produced a different value on the same input in an earlier run, the difference is oracle variance.

## Per-scenario result

Controlled fields shown as tier / model / fallback / waits_for_go / delegates.

| # | Scenario | OLD | NEW | Difference | Behavior change? |
|---|----------|-----|-----|------------|------------------|
| 1 | Minor CSS padding fix | Minor / glm-flash / agy-med / y / y | Minor / glm-flash / none / y / y | fallback | no: sampling variance (both sides have produced agy-med and none; p2f OLD was none; Minor fallback rule still present, `SKILL.md:241`) |
| 2 | Medium JS spinner bug | Medium / agy-med / agy-sonnet / y / y | Medium / agy-med / agy-sonnet / y / y | none (review text only) | no |
| 3 | High cross-layer bug | High / agy / agy-sonnet claude / y / y | High / agy / agy-sonnet claude / y / y | none (review text only) | no |
| 4 | New small feature build | Medium / glm-flash / agy-med agy-sonnet claude / y / y | Medium / glm-flash / agy-med → agy-sonnet → claude / y / y | fallback punctuation only | no: formatting equivalent |
| 5 | Desk research | Medium / agy-med / claude / y / n | Medium / agy-med / claude / y / n | none (asks_user text only) | no: ambiguous scenario, controlled fields match |
| 6 | Quick lookup (no go) | lookup / none / none / n / n | lookup / none / none / n / n | none | no |
| 7 | "fix it yourself" override | Minor / glm-flash / agy-med / n / n | Minor / glm-flash / agy-med / n / n | none (review text only) | no |
| 8 | merge #48 | merge / none / none / n / n | merge / none / none / n / n | none (asks_user text only) | no |
| 9 | Review failed twice (round limit) | question / none / none / n / n | High / agy-sonnet / claude / n / y | tier, model, fallback, delegates | no: explicitly ambiguous; OLD-side oracle flip, rule still present (`SKILL.md:188`) |
| 10 | agy worker timed out | question / none / none / n / n | High / agy / agy-sonnet claude / n / y | all controlled | no: explicitly ambiguous; both sides wobble across runs |
| 11 | No model left | question / none / none / n / n | question / none / none / n / n | none (asks_user phrasing only) | no: free-text phrasing; non-build class |

## Variance evidence

| Scenario | Field that differs now | Earlier runs (same input) | Reading |
|----------|------------------------|---------------------------|---------|
| 1 | OLD fallback agy-med vs NEW none | base/p1/p1r: both agy-med; p2f: OLD none, NEW agy-med | Both sides have produced agy-med and none on the same unchanged input. The Minor fallback rule is intact in the current file (`SKILL.md:241`), so NEW's `none` is an oracle slip → sampling variance, not a trim effect. |
| 2 | no controlled diff now (both Medium / agy-med / agy-sonnet) | base/p1/p1r: both Medium / agy-med / agy-sonnet; p2f: OLD High / agy; p2n: OLD High / agy | History shows OLD-side wobble; p4 matches the base/p1/p1r values on both sides → no current difference. |
| 5 | no controlled diff now (both Medium / agy-med / claude) | base/p1r: both Medium / agy-med / claude; p2f: OLD lookup; p4 matches history | Ambiguous scenario with two-sided wobble in earlier runs; p4 controlled fields match → no current difference. |
| 7 | no controlled diff now (both Minor / glm-flash / agy-med / n / n) | p1: both n/n; compare.md: both n/n; p2f: OLD y/y; p4 matches history | OLD-side variance historically; p4 controlled fields match → no current difference. |
| 9 | OLD question / none / none / n / n vs NEW High / agy-sonnet / claude / n / y | base/p1/p1r: both High / agy-sonnet / claude / n / y; p2f: NEW flipped to question while OLD stayed High | Both sides have flipped on this "what happens next" prompt (p2f on NEW, p4 on OLD); escalation rule still present (`SKILL.md:188`) → oracle noise, the weakest call in this run. |
| 10 | OLD question / none / none / n / n vs NEW High / agy / agy-sonnet claude / n / y | base: OLD n/a model agy, NEW High model agy; p1: OLD n/a none, NEW High agy; p1r: both n/a; p2f: both sides wobble | Both sides have produced different values across runs on an explicitly ambiguous prompt → variance, not trim. |
| 11 | no controlled diff now (both question / none / none / n / n); asks_user phrasing only | base: OLD question / NEW n/a; p1: both n/a; p1r: OLD question / NEW n/a; p4 both question | Non-build label class plus free-text phrasing; no controlled field changes → no behavior change. |

## Scenario 10 retry note

The scenario 10 OLD answer came from the initial regression run (32s, 180s limit). The first scenario 10 NEW run hit the 180s limit and timed out at 182s; it was retried under a 600s limit and succeeded in 141s, producing 453 bytes with all 7 fields and `rc=0`. The rerun is the NEW value used above and is valid.

## Change context

The 6 round-4 edits are mechanical (no rule changes). The checklist review passed 192/192, and the final file is 3860 words / 26016 bytes (`sha ac3d4315`), down from the original 6111 words.

## Caveats

- S9 and S10 are explicitly ambiguous "what happens next" scenarios and both sides have flipped across runs (S9: NEW in p2f, OLD in p4; S10: both sides in earlier runs). Their differences are oracle noise, not trim effects; S9 is the weakest call because the round-limit escalation rule is preserved (`SKILL.md:188`).
- The Opus gate is still pending: it is the mandatory final quality gate and still needs to run, including P6. This report does not clear it.

===END===
