# PIPE-039 — make SKILL.md easier for orchestrators to skim

## 2026-12-03 17:40 · contributor (Claude Code) · claude-opus-5-5 · restructure (branch claude/pipe-039-orchestrator-skim)
- Read: `global/skills/multi-model-pipeline/SKILL.md` @ 0b6a662; every §/Standing Rule reference in product-workspace, `~/.orca/bots`, `~/.hermes` SOULs; scripts and tests that read SKILL.md
- Did: moved rarely needed sections VERBATIM (no rewording, per SKILL.md Maintenance) into `references/`: run-log formats + staleness → `run-log.md`; re-entry tables → `re-entry-maps.md`; Path B → `path-b.md`; Maintenance → `maintenance.md`. Every original heading and §1–§8 / Standing Rule #1–#11 number stays in SKILL.md, with a one-line pointer where content moved. Added a 4-line "Quick map" (pointers only, no new rules). SKILL.md 6,612 → ~5,050 words.
- Did: removed dead files: `deploy/git-sync/` (README: never installed; GitHub webhook to it returns 404 on every push), and draft/fix/review files of finished PIPE-007/008/011 in `docs/dev/` (their `-summary.md` kept). Kept `indexes/tasks.yaml` (DEV-002: "keep as backup"), REPO-001 files (in review), PIPE-005 (no summary), PIPE-007 launcher spec, PIPE-011 live-test.
- Found: line check — all 374 non-empty original lines present after the move; only pointer lines added. Tests: pipeline-log + global/scripts 45 passed; test-delegate-fallback, test-delegate-newfile-guard ALL PASS; test-repo-guard 48/0 failed; notion-update-page 13 passed; orca-kit-doctor SKILL.md checks ✓.
- Decided: Ivan: "can you do that? but i dont want anything breaks" → structural move only; rewording rules and SOUL dedupe left for a later, separately approved step.
- Next: Ivan reviews the branch and merges; then Hermes pulls main and starts `/new` sessions. Separately: Ivan's yes needed to delete the GitHub webhook.
- Status: in review

## 2026-12-03 18:05 · contributor (Claude Code) · claude-opus-5-5 · SOUL dedupe (souls.json)
- Read: `global/bots/soul-template.md`, `global/bots/souls.json` (one source for all 5 Orca + 8 Hermes SOULs); `soulgen --check` → live Orca SOULs match HEAD
- Did: removed only lines repeated inside the same SOUL: "Never edit source files directly… (Standing Rule #9)" from scope_line (11 bots; the fuller line stays in ## Never) and the app-AGENTS commit/push/Notion clause from 3 role bullets (product/ux/ui; the ## Never line covers it, incl. merge). Template untouched.
- Found: rendered to scratch (`soulgen --out-dir`), each SOUL still has Rule #9 once and the app-AGENTS line once; test_soulgen OK; dev 802→788, ui 949→912 words. Kept repo-guard text in SOUL on purpose (SKILL.md loads only on pipeline tasks; SOUL is the only every-session prompt).
- Decided: no rewording of repo-guard or Language blocks without Ivan's approval of exact text.
- Next: after merge, Orca: `python3 global/scripts/soulgen.py --platform orca`; Hermes: pull main, `python3 global/scripts/soulgen.py --platform hermes`, then `/new`.
- Status: in review

## 2026-12-03 18:40 · contributor (Claude Code) · claude-opus-5-5 · reword §4, Standing Rule #10, §8 Bug triage
- Read: SKILL.md @ 8722338
- Did: reformatted the three sections into labelled bullets; same rules, same quoted phrases, commands, numbers. Prompt-format block, triage table, one-shell-call example and triage-line templates copied verbatim.
- Found: token check (every backticked command, quoted phrase, number, model alias and never/always/only word in the old sections) → 0 missing in Rule #10 and Bug triage; §4 only reports the verbatim code block (regex artifact). Words: 5,033 → 4,931; the rules are the words, so rewording alone cannot reach ~1,500.
- Decided: Ivan: "rewording is fine as long as the rules stays intact".
- Next: Ivan reviews `git diff 8722338` on branch claude/pipe-039-orchestrator-skim.
- Status: in review
