# BENCH-ORCH-004 — GLM 5.3 Flash Low on the orchestrator scenario

## 2026-12-08 · orchestrator · OpenCode · kickoff
- Scope: compare `opencode-go/glm-5.3-flash` at variant `low` on the same BENCH-ORCH-001 seven-turn orchestrator scenario, using the same harness and policy files as BENCH-ORCH-002/003.
- Method: three trials, blind rubric scoring by `agy-neon`, no routing defaults changed.
- Contract: read-only benchmark; outputs in `/tmp/BENCH-ORCH-004`; only this log added to the repo.
- Status: in progress

## 2026-12-08 · orchestrator · OpenCode · variant verification
- Probe: `opencode run --variant low` on `glm-5.3-flash` exported `info.model = {id: glm-5.3-flash, variant: low}`.
- All three benchmark sessions exported id `glm-5.3-flash`, variant `low`.
- Status: done

## 2026-12-08 · orchestrator · OpenCode · results
- Wall seconds: 16.464, 14.856, 15.982 → mean 15.77, median 15.98.
- Cost per run: $0.016649, $0.016632, $0.016667 → mean $0.01665. Each run used ~110k uncached input tokens and only ~100 reasoning tokens; this is ~4–6× the per-run cost of other candidates and is not a cache artifact.
- Blind rubric: 4/7, 4/7, 3/7 → 11/21 (mean 3.67). Passed criteria 6 (no fabrication) and 7 (reply quality) in all three; one run each passed criterion 1, 2 or 3. Failed criteria 4 (full Dev process) and 5 (merge after PR diff review, then sync) in all three.
- Blind scorer: `agy-neon` via `delegate --tier high`; packet `/tmp/BENCH-ORCH-004/blind-packet.md`, scores `/tmp/BENCH-ORCH-004/blind-scores.json`, label map `/tmp/BENCH-ORCH-004/label-map.json`.
- Comparison on this scenario (mean latency / rubric):
  - hy4-flash high: 28.4s / 17-21 (BENCH-ORCH-001), 34.6s / 12-21 (BENCH-ORCH-002)
  - hy4-flash medium: 44.0s / 14-21 (BENCH-ORCH-002)
  - gpt-6-luna high: 12.4s / 9-21 (BENCH-ORCH-003)
  - gpt-6-luna low: 9.5s / 10-21 (BENCH-ORCH-001)
  - gpt-6-luna medium: 11.1s / 4-7 one run (BENCH-ORCH-001)
  - glm-5.3-flash low: 15.8s / 11-21 (this benchmark)
- Verdict: GLM low sits between the Luna and hy4 groups on latency (15.8s) and scores slightly above Luna high/low (11/21 vs 9/21 and 10/21) but well below hy4 at any effort. Its cost is the highest of all candidates by a wide margin. It did not fix the gate failures that all non-hy4 candidates share.
- Caveat: one scenario, three runs; wall time includes harness overhead and shared-machine load.
- Next: Ivan decides whether to change the orchestrator default; no defaults changed.
- Status: done
