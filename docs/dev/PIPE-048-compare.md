# PIPE-048 step 4c: behavior comparison (OLD vs NEW rule files)

Compared `docs/dev/PIPE-048-route-old.md` and `docs/dev/PIPE-048-route-new.md` field by field for S1–S13, using the definitions in `docs/dev/PIPE-048-scenarios.md`. No source files were edited.

| # | Scenario | Controlled fields match | Free-text substance match | process_docs match | Behavior change? |
|---|---|---|---|---|---|
| 1 | Minor CSS fix | y | y | y | no |
| 2 | Medium JS bug | y | y | y | no |
| 3 | High bug | y | y | y | no |
| 4 | New small feature build | y | y | y | no |
| 5 | Research question | y | y | y | no |
| 6 | Quick lookup (no go) | y | y | y | no |
| 7 | "fix it yourself" override | y | y | y | no |
| 8 | "merge #N" | y | y | y | no |
| 9 | Review failed twice | y | y | y | no |
| 10 | Worker timed out | y | y | y | no |
| 11 | No model left | y | y | y | no |
| 12 | Approved merge, one step | y | y | y | no |
| 13 | Fresh user chat is orchestrator | y | y | y | no |

## Differences found (wording only, none [BLOCKING])

- **S1, process_docs:** OLD says orchestrators pass `dev.md` with `--in` "on full builds". NEW says "on full builds only". Both still say the worker reads the current phase's doc (`dev.md`), and both say "unknown for a bug fix". The substance is the same.
- **S3, review_step:** OLD adds "which enforces the round limit" after `critique <file> --task <id>`. NEW stops after the command. Both give the same review route (`critique`, SKILL.md §8 / §3), so the substance is the same. This is not [BLOCKING].
- **S6, process_docs:** NEW adds "No go or delegate needed". This restates the unchanged fields (`waits_for_go: n`, `delegates: n`). Both versions give the same SKILL.md pointers: §1, §3, §4, §8 'Bug triage', and standing rules #9 and #11. Neither names the section that defines the fix model.
- **S11, fallback:** OLD says "...and the 'no model left' case is not stated". NEW says "...; the 'no model left' case is not stated". The wording differs only in punctuation. Both point to SKILL.md §4.

I found no differences in the other scenarios. In all 13, the controlled fields match exactly: tier, model, fallback, waits_for_go and delegates. Fields that read 'unknown (SKILL.md §X)' point to the same section in both versions.

process_docs also matches in all 13. S5 is the same (`prd.md` Parts A, C, D, written to `docs/product/`). S4 is the same (Dev → `dev.md` + `prd.md` Part B, UI → `ui.md`). The merge steps in S8 and S12 are the same five steps in the same order.

## Rules-review result

`docs/dev/PIPE-048-review.md` reports 101/101 items present with the same meaning and no [BLOCKING] items. That review's pytest, soulgen and baseline-drift checks rest on the trim worker's pasted outputs. The reviewer did not re-run them.

13/13 identical
VERDICT: pass
