# TRIAGE-002 · Size by the highest factor, three sizes

## 2026-12-13 19:03 · Dev · claude-code · build
- Why: BENCH-001 triage check showed multiplied scores drift (same task 4 then 1 a minute later; one-point gaps turned Normal into Heavy; a small, high-risk change could score Light).
- Did: size = highest of Hard, Critical, Big (Light / Normal / Heavy); Heavy ★ = Hard 3 and Critical 3; higher score wins on disagreement; re-scoring keeps the earlier score unless scope changed. Clearer examples: pipeline rule or script PR = Critical 2, sign-in = Critical 3; Big by file count (1 / 2-5 / 6+ or over 100 KB). Light-fix review skip now means Hard 1 and Big 1 (same fixes as before). SKILL line on busy Muse fixed to match PR 129.
- Not changed: Hard still picks cheap/medium/high; step tiers pick their own workers, so Ivan's worker choices in progress are not touched.
- Status: done (merged on Ivan's "Yes" 2026-12-13)

## 2026-12-13 19:17 · Dev · claude-code · bug repro by kind of bug
- Ivan "depends on the bug": reproduce step now follows the bug, not the size. Cause visible in code (Hard 1, Big 1, no login/data/payment) = read the code; runtime, intermittent, unknown cause or login/data/payment = run a script. Keeps simple bugs as light as before PR 141.
