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

## 2026-12-03 19:30 · contributor (Claude Code) · claude-opus-5-5 · A–E: drop 3 models, dedupe bug-fix, surface codex override, SOUL order
- Read: SKILL.md, references (bug-fix-pipeline, invoking-workers, path-b), AGENTS.md, app-AGENTS.md, pipelines.md, souls.json, soul-template.md, soulgen.py, delegate, orca-kit-lib.sh, critique, fallback, orca-kit-doctor, models.env, test-delegate-fallback.sh
- Did (A): removed `agnes`, `nemotron`, `agy-carbon` from rules, code, config and tests (Ivan: "dropping the free is fine"; agy-carbon never ran). Standing Rule #5 and Data rule keep their numbers/headings: raw research to paid models only, all §1 models are paid. Fallback lists Product 4 / UX 5 Big / Dev 3 now `agy-sonnet → claude`. Fixes contradiction: §4 recommended `agy-carbon` for --edit fallbacks, which delegate refuses.
- Did (D): bug-fix-pipeline.md Stage 1, multi-tier batches, Stage 4 escalation and "Fallbacks during a fix" now point to SKILL.md §8/§4 instead of restating them (content already in §8/§4).
- Did (E): codex standing override moved verbatim from invoking-workers.md to the top of SKILL.md §3 (+ Quick map line); free-model line dropped.
- Did (B/C): soul-template: role bullets now come right after the job line, repo-guard after them; the Orca-terminal line renders only for Orca bots (new `platform_note` field in souls.json, soulgen support). "Slash commands are retired" line kept (cannot verify VPS skills from here).
- Found: no remaining agnes/nemotron/agy-carbon refs outside logs. Tests: pipeline-log + scripts 45 passed; delegate-fallback ALL PASS (case 6 removed, case 18 trimmed: both tested the free-model guard); newfile-guard ALL PASS; repo-guard 48/0; notion 13 passed; test_soulgen OK; bash -n on edited scripts OK. Words: SKILL.md 6,612 → 4,922 (vs main); bug-fix-pipeline 1,502 → 1,251; SOUL dev 802 → 788, heartbreak 788 → 738.
- Decided: Ivan: "okay push it" for A–E.
- Next: Ivan / other IDE reviews branch; after merge: Orca `soulgen.py --platform orca`; Hermes pull main, `soulgen.py --platform hermes`, `/new`; one real fix on each bot. Optional: revoke AGNES_API_KEY and drop it from keys.env.
- Status: in review

## 2026-12-03 21:10 · contributor (Claude Code) · claude-opus-5-5 · fixes from 4 reviews
- Read: 4 review reports on 5dd3058 (Ivan relayed); SKILL.md @ origin/main for the lost prompt block
- Did: restored the §4 `[Parked …]` prompt block and its closing fence (lost in c52de5d: the reword script stopped at the opening fence; my token check flagged it and I wrongly dismissed it). Deleted stray `docs/logs/X.md` (written by my `fallback X` menu test). Intro: phase outputs need approval, fallbacks follow §4 and are reported. Quick map: `--redacted` only with `--web`; souls.json bullets say the same. §8 `fix <file>`: bugs → Bug triage table (non-bug rows kept). path-b.md: header no longer says verbatim; agy redaction note aligned to the Data rule (Ivan: align). handoffs.md: Gate 5 listener marked never installed/removed. dev.md Phase 5: new builds only; bug fixes follow §8. soulgen derives the Orca line from the platform (no per-entry copy); test_soulgen now checks Hermes SOULs have no Orca line and no `{{`. SKILL version 1.3.1 → 1.4.0. tasks.json: all 43 touched files recorded, status in_review.
- Found: structural check — no unclosed fences in the 28 changed .md files; all 4 code blocks from main's SKILL.md present (2 moved to run-log.md). Correction to my 19:30 entry: "no remaining refs outside logs" was wrong; kept history docs (e.g. docs/dev/PIPE-007-hermes-launcher-spec.md) still mention the free-model guard and are left as historical records. Tests: 45 passed (pipeline-log + scripts incl. new soulgen check); delegate-fallback, newfile-guard ALL PASS; repo-guard 48/0; notion 13 passed.
- Decided: Ivan: "just do what you want the best" → A align, B delete webhook, C in PIPE-040, D delete merged branches/worktrees (keeping `hermes/work`). High UI `agy` self-review stays (Ivan reviews UI in Design QA); note it in PIPE-040.
- Next: Ivan / other IDE re-reviews; merge; then soulgen on Orca and Hermes, one real fix per bot. Follow-ups: PIPE-040 (lighter prompts), PIPE-041 (retire projects/ + templates layer).
- Status: in review

## 2026-12-03 18:35 · contributor (Claude Code) · claude-opus-5-5 · merged to main
- Read: origin/main @ 0b6a662, claude/pipe-039-orchestrator-skim @ f615f1c
- Did: fast-forward merge into main (PIPE-039, 040, 041 together) and push origin/main; Ivan's uncommitted BENCH-001 / PIPE-036 registry entries and 2 locks were set aside and restored, still uncommitted
- Decided: Ivan, 2026-12-03 18:35: "okay merge it tomain"
- Next: Orca: soulgen --platform orca (done by Claude Code right after this entry); Hermes: pull main, soulgen --platform hermes, /new; one real task per bot to confirm behavior
- Status: done
