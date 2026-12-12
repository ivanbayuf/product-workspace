# Task log: CLEANUP-003

## 2026-12-13 01:00 · dev · claude (Claude Code) · light fixes: tests stand in for review; CI on pushes to main
- Read: main `56920c9`; SKILL.md Principle 2 and Bug fixes playbook; references/bug-fix-pipeline.md; references/invoking-workers.md; .github/workflows/tests.yml
- Did: Ivan chose (2026-12-12) to let a passing test run stand in for review on small fixes, keeping review for login, data and payments, and to run tests on direct pushes to main. Light fixes (score 1–3) now skip the model review when the pasted test run passed and the diff touches no login, user data or payment code (Principle 2, Bug fixes playbook, bug-fix-pipeline.md Stage 5, invoking-workers.md). tests.yml also runs on push to main, except pushes that only change `indexes/todos.md` or `docs/logs/`.
- Found: no code or test enforces review on fixes; this is rules only. No SOUL input changed (souls.json, soul-template.md, app-AGENTS.md untouched), so soulgen is not needed after merge.
- Decided: normal and heavy fixes keep review; no test run or doubt means review.
- Next: Ivan reviews and merges.
- Status: in review
