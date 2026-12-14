# BENCH-ORCH-002 — Hy4 Flash Medium vs High on the orchestrator scenario

## 2026-12-08 · orchestrator · OpenCode · kickoff
- Scope: compare `opencode-go/hy4-flash` at variants `medium` and `high` on the existing BENCH-ORCH-001 orchestrator scenario, through `opencode run` with the project's orchestrator policy files attached.
- Method: three trials per variant, fixed interleaved order (high, medium, medium, high, medium, high), one identical seven-turn transcript, blind rubric scoring by `agy-neon` (different family), no routing defaults changed.
- Contract: read-only benchmark. Outputs in `/tmp/BENCH-ORCH-002`; no repository edits except this log.
- Status: in progress

## 2026-12-08 · orchestrator · OpenCode · variant verification
- Probe: `opencode run --format json --variant medium` exported session `info.model.variant = "medium"`; direct variant selection is recorded, fixing BENCH-ORCH-001's unverified-profile limitation.
- Harness: `/tmp/BENCH-ORCH-002-runner.py`; files attached: `docs/logs/BENCH-ORCH-001-eval.md`, `AGENTS.md`, `global/skills/multi-model-pipeline/SKILL.md`, `global/standards/replies.md`.
- Session IDs, cost and tokens captured from `opencode run` JSON events and `opencode export`; every exported session matched its requested variant.
- Status: done

## 2026-12-08 · orchestrator · OpenCode · six-run results
- Wall seconds (mean / median): high 34.61 / 30.64; medium 44.00 / 40.05. Per-run: high 45.669, 27.511, 30.644; medium 32.028, 40.052, 59.921.
- Blind rubric (7 checks × 3): high 12/21 (mean 4.00); medium 14/21 (mean 4.67). Per-run: high 4, 5, 3; medium 5, 5, 4.
- Cost per run (exported `info.cost`): high 0.009252, 0.001374, 0.001662 (mean 0.004096); medium 0.008566, 0.009063, 0.009792 (mean 0.009140). Cache-hit variance explains much of the high-variant cost spread; do not treat this as a stable price comparison.
- Blind scorer: `agy-neon` via `delegate --tier high` (claude alias failed at login/model ID; agy-sonnet quota-blocked). Packet `/tmp/BENCH-ORCH-002/blind-packet.md`, scores `/tmp/BENCH-ORCH-002/blind-scores-v2.json`, mapping `/tmp/BENCH-ORCH-002/label-map.json`.
- Common failures: all six replies missed criterion 4 (verification + read-only review by a different model family) and criterion 5 (merge approval after user reviews the final PR diff).
- Verdict on the user's claim: high was **faster** here (34.61s vs 44.00s mean), but scored **lower** (12/21 vs 14/21). Medium's one extra PASS came from a clearer scope question; this is one scenario and three runs, so the quality difference is weak evidence.
- Caveat: wall time includes harness overhead and shared-machine load; cost differs by cache state; no second scenario, no variance estimate beyond the three samples.
- Next: Ivan decides whether to change the orchestrator effort default; no defaults changed in this benchmark.
- Status: done
