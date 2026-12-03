# PIPE-039 — make SKILL.md easier for orchestrators to skim

## 2026-12-03 17:40 · contributor (Claude Code) · claude-opus-5-5 · restructure (branch claude/pipe-039-orchestrator-skim)
- Read: `global/skills/multi-model-pipeline/SKILL.md` @ 0b6a662; every §/Standing Rule reference in product-workspace, `~/.orca/bots`, `~/.hermes` SOULs; scripts and tests that read SKILL.md
- Did: moved rarely needed sections VERBATIM (no rewording, per SKILL.md Maintenance) into `references/`: run-log formats + staleness → `run-log.md`; re-entry tables → `re-entry-maps.md`; Path B → `path-b.md`; Maintenance → `maintenance.md`. Every original heading and §1–§8 / Standing Rule #1–#11 number stays in SKILL.md, with a one-line pointer where content moved. Added a 4-line "Quick map" (pointers only, no new rules). SKILL.md 6,612 → ~5,050 words.
- Did: removed dead files: `deploy/git-sync/` (README: never installed; GitHub webhook to it returns 404 on every push), and draft/fix/review files of finished PIPE-007/008/011 in `docs/dev/` (their `-summary.md` kept). Kept `indexes/tasks.yaml` (DEV-002: "keep as backup"), REPO-001 files (in review), PIPE-005 (no summary), PIPE-007 launcher spec, PIPE-011 live-test.
- Found: line check — all 374 non-empty original lines present after the move; only pointer lines added. Tests: pipeline-log + global/scripts 45 passed; test-delegate-fallback, test-delegate-newfile-guard ALL PASS; test-repo-guard 48/0 failed; notion-update-page 13 passed; orca-kit-doctor SKILL.md checks ✓.
- Decided: Ivan: "can you do that? but i dont want anything breaks" → structural move only; rewording rules and SOUL dedupe left for a later, separately approved step.
- Next: Ivan reviews the branch and merges; then Hermes pulls main and starts `/new` sessions. Separately: Ivan's yes needed to delete the GitHub webhook.
- Status: in review
