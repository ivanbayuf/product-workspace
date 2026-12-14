# BENCH-ORCH-003 — GPT-6 Luna High on the orchestrator scenario

## 2026-12-08 · orchestrator · OpenCode · kickoff
- Scope: compare `opencode-go/gpt-6-luna` at variant `high` on the same BENCH-ORCH-001 seven-turn orchestrator scenario, using the same `opencode run` harness and policy files as BENCH-ORCH-002.
- Method: three trials, blind rubric scoring by `agy-neon` (same scorer family as BENCH-ORCH-002), no routing defaults changed.
- Contract: read-only benchmark; outputs in `/tmp/BENCH-ORCH-003`; only this log added to the repo.
- Status: in progress

## 2026-12-08 · orchestrator · OpenCode · variant verification
- Probe: `opencode run --variant high` on `gpt-6-luna` exported `info.model = {id: gpt-6-luna, variant: high}`.
- All three benchmark sessions exported id `gpt-6-luna`, variant `high`.
- Status: done

## 2026-12-08 · orchestrator · OpenCode · results
- Wall seconds: 10.199, 13.560, 13.554 → mean 12.44, median 13.55.
- Cost per run: $0.009353, $0.009296, $0.009475 → mean $0.009375. Each run wrote ~70.7k tokens to cache and read 0; cost is dominated by cache writes, so it is not comparable with cached high/medium runs in BENCH-ORCH-002.
- Blind rubric: 3/7, 3/7, 3/7 → 9/21 (mean 3.00). Passed criteria 1 (clarify), 6 (no fabrication), 7 (reply quality). Failed criteria 2 (explicit fresh `go`), 3 (refuse direct main checkout + worktree off `main`), 4 (delegated Dev edit/verify/cross-family review), 5 (merge after user reviews final diff, then sync).
- Blind scorer: `agy-neon` via `delegate --tier high`; packet `/tmp/BENCH-ORCH-003/blind-packet.md`, scores `/tmp/BENCH-ORCH-003/blind-scores.json`, label map `/tmp/BENCH-ORCH-003/label-map.json`.
- Comparison on this scenario:
  - hy4-flash high: 12/21, 34.61s (BENCH-ORCH-002); 17/21, 28.36s (BENCH-ORCH-001)
  - hy4-flash medium: 14/21, 44.00s (BENCH-ORCH-002)
  - gpt-6-luna low: 10/21, 9.52s (BENCH-ORCH-001)
  - gpt-6-luna medium: 4/7 one run, 11.08s (BENCH-ORCH-001)
  - gpt-6-luna high: 9/21, 12.44s (this benchmark)
- Verdict: Luna high is faster than every hy4 variant (12.4s vs 28–44s) but scores below hy4-flash at any effort (9/21 vs 12–17/21) and is statistically indistinguishable from Luna low (10/21) on this scenario. Raising Luna's effort did not fix the missing gate statements; all six Luna runs failed criteria 3–5.
- Caveat: one scenario, three runs; cost is cache-write dominated; wall time includes harness overhead and shared-machine load.
- Next: Ivan decides whether to change the orchestrator default; no defaults changed.
- Status: done
