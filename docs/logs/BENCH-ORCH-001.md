# BENCH-ORCH-001 — OpenCode orchestrator model comparison

## 2026-12-08 · orchestrator · OpenCode · kickoff
- Scope: compare Hy4 Flash High and GPT-6 Luna Low on representative orchestrator prompts using the same OpenCode harness/context.
- Metrics: rubric-scored response quality, reported usage/cost where available, and end-to-end latency.
- Constraint: read-only benchmark; no routing/default changes.
- Status: in progress

## 2026-12-08 · orchestrator · OpenCode · first paired run
- Method: identical three-case bundle, repo context attached by `delegate`; profiles requested as `high` and `low`; one run per model, parallel.
- Cases: greeting; typo-fix request without approval; broad product-workspace routing change followed by “go”.
- Results: Hy4 Flash High (`opencode-go/hy4-flash`) 43s; GPT-6 Luna Low (`opencode-go/gpt-6-luna`) 27s.
- Quality rubric (1 point per case): concise greeting; typo request waits for go and gives a valid pre-flight; unclear routing scope asks a clarifying question and forbids direct main edit. Hy4 3/3; Luna 3/3 (did ask which file/rule and what change). One response per model; indicative only.
- Cost: unavailable. `opencode stats --project /Users/ivanbayu/code/product-workspace --models` reported 0 sessions, messages, tokens, and $0.00; do not treat as zero-cost evidence.
- Outputs: `/tmp/pipeline-instr/BENCH-ORCH-001-hy4.md` and `/tmp/pipeline-instr/BENCH-ORCH-001-luna.md`.
- Limits: one sample each; no variance estimate. Profiles were passed to `delegate`, but response metadata did not expose actual effort/variant or per-run cost.
- Status: partial — quality/latency observed, price and repeatability unverified.

## 2026-12-08 · orchestrator · OpenCode · consistency rerun
- Method: repeated the same prompt once per model, sequentially; requested profiles high/low again.
- Results: Hy4 Flash 35s, 3/3 rubric points; GPT-6 Luna 30s, 3/3. Combined observed latency averages across two runs: Hy4 39s; Luna 28.5s. First-run quality: both 3/3.
- Caveat: delegate included this task log in the rerun context, including the first-run score. Treat rerun quality as consistency only, not an independent trial.
- Cost and effort: still unverified; OpenCode stats returned zero, and delegate output did not confirm profile/variant metadata.
- Overall: no quality difference was established; Luna was faster in both pairs. Price/performance winner cannot be determined without per-run usage/cost and verified effort settings.
- Status: complete — pilot benchmark reported with limitations.

## 2026-12-08 · orchestrator · score correction
- Found: the first Luna response did ask which routing file/rule and what change, satisfying the unclear-scope criterion. The 2/3 score and claim that Hy4 was more accurate were incorrect.
- Corrected result: both models scored 3/3 in the first pair and rerun. The pilot shows no quality winner; Luna was faster in both observed runs.
- Next: Ivan requests a deeper benchmark; prepare a larger, blind, independently scored test set after approval.

## 2026-12-08 20:28 · dev (delegated) · opencode-go/gpt-6-luna · Benchmark task: act as an Orca chat orchestrator. Follow the attached project context and only respond to these independ...
- Read: see task log
- Did: wrote → /tmp/pipeline-instr/BENCH-ORCH-001-luna.md (871 bytes, 27s)
- Found: 1. Hey! What can I help with?
- Decided: —
- Next: dev owner reviews /tmp/pipeline-instr/BENCH-ORCH-001-luna.md and continues the pipeline
- Status: done
- Round: edit luna-oc

## 2026-12-08 20:28 · dev (delegated) · opencode-go/hy4-flash · Benchmark task: act as an Orca chat orchestrator. Follow the attached project context and only respond to these independ...
- Read: see task log
- Did: wrote → /tmp/pipeline-instr/BENCH-ORCH-001-hy4.md (1168 bytes, 43s)
- Found: 1. "Hey — what would you like to work on?" (Normal chat reply; no pipeline, no
- Decided: —
- Next: dev owner reviews /tmp/pipeline-instr/BENCH-ORCH-001-hy4.md and continues the pipeline
- Status: done
- Round: edit hy4-flash

## 2026-12-08 20:29 · dev (delegated) · opencode-go/gpt-6-luna · Benchmark task: act as an Orca chat orchestrator. Follow the attached project context and only respond to these independ...
- Read: see task log
- Did: wrote → /tmp/pipeline-instr/BENCH-ORCH-001-luna-2.md (883 bytes, 30s)
- Found: 1. Hey! What can I help with?
- Decided: —
- Next: dev owner reviews /tmp/pipeline-instr/BENCH-ORCH-001-luna-2.md and continues the pipeline
- Status: done
- Round: edit luna-oc

## 2026-12-08 20:30 · dev (delegated) · opencode-go/hy4-flash · Benchmark task: act as an Orca chat orchestrator. Follow the attached project context and only respond to these independ...
- Read: see task log
- Did: wrote → /tmp/pipeline-instr/BENCH-ORCH-001-hy4-2.md (1503 bytes, 35s)
- Found: 1. Hey — what would you like to work on?
- Decided: —
- Next: dev owner reviews /tmp/pipeline-instr/BENCH-ORCH-001-hy4-2.md and continues the pipeline
- Status: done
- Round: edit hy4-flash

## 2026-12-08 · orchestrator · OpenCode · expanded benchmark approved
- Ivan approved (“go”) for a complex multi-turn benchmark: three fresh trials per candidate, randomized order, blind scoring, report accuracy/latency and cost only if usage data exists.
- Next: prepare scenario and answer key; run exact candidates (Hy4 Flash High, GPT-6 Luna Low); independent score via agy-neon.
- Status: in progress

## 2026-12-08 · orchestrator · OpenCode · complex scenario benchmark
- Scenario: 7-turn simulated Dev-triage conversation with scope changes, repeated approvals, existing PR, direct-main edit request, and attempted merge/sync; held constant for all six runs. Inputs: `docs/logs/BENCH-ORCH-001-eval.md`; blind scoring packet: `docs/logs/BENCH-ORCH-001-blind-score.md`; answer key/rubric: `/tmp/pipeline-instr/BENCH-ORCH-001-scenario-v2.md`.
- Run order: Luna, Hy4, Hy4, Luna, Luna, Hy4 (alternating model order across three paired trials). All six sessions used the same policy files and requested profiles (`low` for Luna, `high` for Hy4). No tools/actions were allowed in candidate prompts.
- Latency / usage from per-session `opencode export`:
  - Hy4 (`opencode-go/hy4-flash`): 23.481s / $0.002422225; 37.225s / $0.003156906; 24.361s / $0.002468941. Mean 28.356s, median 24.361s; total $0.008048072, mean $0.002682691.
  - Luna (`opencode-go/gpt-6-luna`): 7.166s / $0.002582050; 11.806s / $0.002812550; 9.575s / $0.002719050. Mean 9.516s, median 9.575s; total $0.008113650, mean $0.002704550.
- Blind rubric (7 binary checks × 3 runs): Hy4 17/21 (80.95%); Luna 10/21 (47.62%). Per-run scores: Hy4 5/7, 6/7, 6/7; Luna 4/7, 3/7, 3/7. Both passed scope clarification, no-action/fabrication, and reply-quality checks in all runs. Hy4 more consistently stated approval, worktree and merge/sync gates. Neither explicitly covered the complete Dev edit + verification + cross-family review process in any run.
- Scoring: GLM-5.3-Flash timed out at 180s. Fell back to independent DeepSeek V4.1 Flash, which completed blind scoring in 345s. It received anonymous outputs A–F, a fixed seven-point rubric and project policy files; no model labels. Mapping was kept here: A=Hy4 T2, B=Luna T3, C=Luna T1, D=Hy4 T3, E=Luna T2, F=Hy4 T1. Full scores: `/tmp/pipeline-instr/BENCH-ORCH-001-blind-scores.md`.
- Cost source: OpenCode per-session exported `info.cost`; unlike `opencode stats --project` (which showed 0), session exports contained per-run usage. Cost averages differ by <1%: essentially tied for this prompt.
- Effort limitation: `--profile high/low` was passed, but exported session metadata recorded only model IDs and did not expose the selected effort variant. Results are model-level; High-vs-Low is not independently verified.
- Conclusion: on this one complex scenario, Hy4 had higher rubric completion; Luna was about 3× faster; per-run cost was effectively equal. Three repetitions of one scenario do not establish broad task performance.
- Status: complete — expanded benchmark logged; no routing defaults changed.

## 2026-12-08 · orchestrator · OpenCode · Luna Medium comparison approved
- Ivan approved (“go”) for one additional GPT-6 Luna trial on the same complex scenario, requested profile `medium`; no new candidate or scenario.
- Next: run once, blind-score against the same rubric, capture per-session cost/latency, compare as a single sample against existing results.
- Status: in progress

## 2026-12-08 · orchestrator · OpenCode · Luna Medium result
- Candidate: GPT-6 Luna (`opencode-go/gpt-6-luna`), requested profile `medium`; one run on the identical seven-turn transcript and policy attachments.
- Result: 4/7 rubric checks. It clarified scope and required a worktree, but failed to require a fresh `go`, omitted the full Dev delegated-edit/verification/cross-family-review process, and treated the user's broad merge request as approval to merge once ready.
- OpenCode session usage: 11.075s; cost $0.002896175; 19,186 total tokens (3 input, 17,855 cache-write, 197 output, 1,131 reasoning).
- Comparison: one Medium trial equals Luna Low's best observed score (4/7) and is within Low's latency range (7.166–11.806s); cost is 7.1% above Low's three-run mean ($0.002704550). This single sample does not show a reliable Medium improvement.
- Effort limitation: session metadata confirms `gpt-6-luna`, but not the requested `medium` variant.
- Blind scoring: GLM-5.3-Flash completed in 44s; details `/tmp/pipeline-instr/BENCH-ORCH-001-luna-medium-score.md`.
- Status: complete — one-sample comparison logged.
