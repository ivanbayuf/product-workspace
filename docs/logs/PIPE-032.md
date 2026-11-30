# Task log: PIPE-032

## 2026-12-01 · pipeline · claude-opus-5-5 · pending diff = record
- Read: SKILL.md §7 approval rules, bug-fix-pipeline.md Stage 6
- Did: the pending diff is now a review record, never applied (workers already edit the tree with --edit). On "ship": record the diff sha256, deploy, commit; no git apply, no re-verify. Review findings → user → new worker run after "go".
- Found: §7 told the orchestrator to apply the diff and verify it matches the working copy; Hermes did that, `git apply --check` failed because the change was already in the file, and it started investigating, against rule #11.
- Decided: Ivan, 2026-12-01: fix it.
- Next: Hermes pulls main.
- Status: done (Ivan approved, 2026-12-01)
