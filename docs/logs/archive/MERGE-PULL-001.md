# MERGE-PULL-001 — merge, pull and regenerate in one step

## 2026-12-05 13:24 · dev · Claude Code (claude-opus-5-5) · AGENTS.md Branches rule
- Read: AGENTS.md (Branches), main @ 9f48590
- Did: added one sub-bullet under `main`: after an approved merge, run gh pr merge, git pull --ff-only in the main checkout, and soulgen --platform orca + --check when souls.json or app-AGENTS.md changed → AGENTS.md
- Found: the Mac main checkout (where Orca's tools run) lags GitHub main after a PR merge; Hermes auto-pulls and regenerates every 30s, the Mac does not
- Decided: make pull + soulgen part of the merge step instead of a background job on the Mac (Ivan, 2026-12-05)
- Next: Ivan reviews the PR and approves the merge
- Status: done
