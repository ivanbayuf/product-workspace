# Task log: PIPE-076

## 2026-12-07 · dev · claude-opus-5-5 · review is never a quick lookup
- Read: orchestrator chat transcript (Define 2.1 → 2.2 review request); app-AGENTS.md:38 "Orchestrator scope".
- Found: orchestrator went back and forth on whether "review X with me, report first, change nothing" is a chat answer or a delegated review: "review" is on the never-do-yourself list, but "quick lookups ... get a normal answer" pulled the other way.
- Did: app-AGENTS.md:38 lookup definition now ends "; never a review" (2 words, Ivan asked for minimal wording); test_soulgen.py phrase updated. Tests 9/0.
- Decided: Ivan: short wording, no new clause; "merge" = approval to merge.
- Status: in review

## 2026-12-07 · dev · claude-opus-5-5 · merged
- Did: PR #82 merged on Ivan's "merge"; Mac main pulled; soulgen --platform orca regenerated, --check clean. Hermes pulls/regenerates itself.
- Status: done
