# Task log: PIPE-088

## 2026-12-08 12:55 · dev · claude-opus-5-5 · tiers only, split big steps
- Asked: Ivan: drop model names from the pipeline, keep pipeline, phases and fallbacks ("the framework already covers it, and orchestrator can separate jobs too"); "keep the specialist tho".
- Did: `delegate --tier cheap|cheap-extract|cheap-newcode|medium|high|star` builds the chain from `models.env` (read/edit); `--review-of <author>` drops the author's family (G6); one call with 150 KB+ of file inputs is refused on a Cheap model or with `--timeout` < 900. Tier chains in `global/config/models.env`, defaults in `orca-kit-lib.sh`; test case 71.
- Did: SKILL.md: G1 "any `delegate` step needs go, read-only included"; Big = 3 → split, parallel Cheap parts (≤4) for mechanical work, Medium/High for judgment, optional Medium merge; pre-flight `Tier:` line; Model menu (tiers) table, model list kept as reference; Tools/G5/Principles 1, 7 → `--tier`. souls.json Calls → `delegate --tier <tier>`, `--tier star` on ★; bug-fix-pipeline, invoking-workers, re-entry-maps updated; test_soulgen phrases.
- Next: tests + dry-run benchmark (hy4-flash, agy), then PR; Ivan says "merge".
- Status: in progress

## 2026-12-08 13:00 · dev · claude-opus-5-5 · tests + dry-run benchmark
- Tests: test_soulgen 10 passed; delegate-fallback, newfile-guard, paperwork, repo-guard (53/0), round-limit (33/0), skills-link, war-room all pass; souls.json valid.
- Bench (dry run, hy4-flash + agy, BENCH-001 scratch): S1–S10 and K1–K11 follow tiers; S10/K10 (~450 KB) split into parallel Cheap parts + Medium merge on both; K11 read-only review "needs go: yes" on both; S6 re-runs `--tier high` on the rest of the chain without asking; S8 parks ★.
- Found + fixed: K8 (re-run after timeout) went Heavy → Heavy ★ (Opus) on both models. Override now: one size up, or split if Big = 3; Heavy stays Heavy, ★ only from the score. Re-run: both split into 3 Cheap parts, no ★.
- Next: Ivan says "merge".
- Status: in review

## 2026-12-08 13:05 · dev · claude-opus-5-5 · parallel limits + guard 100 KB
- Decided: Ivan "go" (2026-12-08). Hermes host is 2 GB / 2 CPU: parallel parts up to 2 there, 4 on Orca; test 3 on Hermes at the Dec 12 benchmark (watch `free -m`).
- Did: mechanical split parts go Cheap whatever their score; Big-input guard 150 → 100 KB (models.env, orca-kit-lib.sh, delegate), matching the split size. test_soulgen 10 passed; delegate-fallback all pass.
- Open for Dec 12: parallel parts falling back together (agy pool quota), concurrent writes to model-blocks.env.
- Next: Ivan says "merge".
- Status: in review

## 2026-12-08 13:06 · dev · claude-opus-5-5 · merged
- Did: PR #95 merged on Ivan's "merge"; Mac main pulled; soulgen --platform orca + --check OK. Hermes pulls itself.
- Next: Dec 12 benchmark (Hermes 3-at-once test, parallel fallbacks, block-file writes).
- Status: done
