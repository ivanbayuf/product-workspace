# PIPE-040 — lighter orchestrator prompts

## 2026-12-03 22:30 · contributor (Claude Code) · claude-opus-5-5 · prompts, process docs, logging scope, routing (branch claude/pipe-040-041-lighter-prompts, stacked on PIPE-039 @ 9d0d21f)
- Read: soul-template.md, souls.json, soulgen.py, SKILL.md §7/§8, bug-fix-pipeline.md, app-AGENTS.md, AGENTS.md, global/bin/fallback, delegate, test-delegate-fallback.sh; review items R1/R3/R4 relayed by Ivan
- Did: repo-guard text is Hermes-only (`{{#hermes}}` block; Orca bots skip the guard, verified in delegate via ORCA_AGENT_SESSION_ID) and trimmed to exit 0 / 2 / 3-5 with the same rules; exit-code labels now match repo-guard (3 origin, 4 duplicate, 5 toplevel). Orca line moved into an `{{#orca}}` block; soulgen keeps only the current platform's block.
- Did: bot intros say process docs are worker inputs (pass with --in on full builds; not needed to route/triage); app-AGENTS.md says the same and points to SKILL.md §3/§1 instead of pipelines.md (now a one-line pointer stub so old links work). Dev bot: build order is for new builds; bug fixes follow §8 only. Dev/UI scope line points to §8 instead of restating the triage rules.
- Did (C, Ivan approved): SKILL.md §7 Scope — pipeline-log/state.json/runs.jsonl for full phase runs and fixes to approved artifacts others depend on (tokens.json, PRD.md, ux-synthesis.md, so staleness still works); other fixes log to docs/logs + pending diff, sha256 in the task log. bug-fix-pipeline Stage 6 aligned.
- Did: §8 product-workspace routing block moved verbatim to AGENTS.md "Changing product-workspace"; §8, AGENTS rule 10 and the SOUL Never line point there. `fallback` menu no longer hardcodes its own chains (asks for the stopped alias and the next alias from the step's §3 list; codex → CODEX_FALLBACK stays automatic); test 19 inputs updated. bug-fix-pipeline High UI review notes agy is a first pass and Ivan's Design QA is the real review (Ivan's decision).
- Found: rendered SOULs — Orca dev 802→559, product 712→428, ux 841→565 words; Hermes heartbreak 788→708, dadjoke 765→685, default 836→756; no leftover `{{` markers; dadjoke `--project` extra kept. Tests: 45 passed (incl. soulgen: Orca has no repo-guard, Hermes pipeline bots do, no Orca line on Hermes); delegate-fallback, newfile-guard ALL PASS; repo-guard 48/0; doctor SKILL/pipelines checks ✓. Not done: shared Hermes bullets into the template (no change to what bots read; souls.json-only dedupe, skipped).
- Decided: Ivan: "okay do pipe 040-041".
- Next: PIPE-041 on the same branch; then review.
- Status: in review

## 2026-12-03 23:05 · contributor (Claude Code) · claude-opus-5-5 · orchestrator scope consistency
- Read: SKILL.md Standing Rule #11, souls.json scope/role bullets, app-AGENTS.md Product/UX scope, PIPE-030 log
- Did: Rule #11 gets a narrow exception (Ivan: yes): Product/UX orchestrators may fix small factual typos in docs (date, name, number, link, spelling) themselves, never substance/decisions/scope/code, logged. Orca Product/UX "Fix factual errors yourself" → that exception. UX "Verify disputed claims against the code" → send to a worker (was a Rule #11 conflict). app-AGENTS.md Product/UX scope cites Rule #11 + the exception; the Notion/git "push" flow is now its own bullet (text unchanged).
- Decided: kept Hermes Heartbreak "Pre-flight Check" bullet: restored on purpose in PIPE-030 and carries "Anything else before I start?", which the short scope line lacks.
- Found: soulgen render OK; global/scripts tests 34 passed (pipeline-log suite not affected).
- Next: review with the rest of the branch.
- Status: in review

## 2026-12-03 18:35 · contributor (Claude Code) · claude-opus-5-5 · merged to main
- Read: origin/main @ 0b6a662, claude/pipe-039-orchestrator-skim @ f615f1c
- Did: fast-forward merge into main (PIPE-039, 040, 041 together) and push origin/main; Ivan's uncommitted BENCH-001 / PIPE-036 registry entries and 2 locks were set aside and restored, still uncommitted
- Decided: Ivan, 2026-12-03 18:35: "okay merge it tomain"
- Next: Orca: soulgen --platform orca (done by Claude Code right after this entry); Hermes: pull main, soulgen --platform hermes, /new; one real task per bot to confirm behavior
- Status: done
