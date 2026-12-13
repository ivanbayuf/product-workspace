# Task log: CLEANUP-004

## 2026-12-13 02:20 · dev · claude (Claude Code) · shorter worker prompts from delegate
- Read: main `7a36db2`; global/bin/delegate (prompt wrapper, Muse header, gem-app call); global/bin/orca-kit-lib.sh headless_cmd gem-app; global/bin/war-room-round; SKILL.md Skills line; global/ai-connect/gem-app-bridge (Luna x gem)
- Did: Ivan asked (2026-12-12) to cut the words delegate sends every worker. One wrapper serves every worker, so the trim covers all steps:
  - Wrapper reworded shorter; same rules: no edits on read steps, never invent facts, read-or-fail, ===FAILED=== / ===END=== last line, no code fences, SUMMARY block.
  - `--inline` steps (worker opens no files) no longer get the repo / AGENTS.md / process doc / task log pointers.
  - New `--no-summary`: skips the SUMMARY block for callers that read the whole answer. War Room uses it.
  - gem-app no longer gets inlined inputs a second time as attached files.
  - War Room: debater and critic rules merged (same meaning); the challenge rule only in rounds 2+; no ponytail skill or plugin for debates; repeated "read only your files" lines dropped (delegate --inline already says it).
  - Muse header: added "Never invent facts" (it was missing), shorter marker sentence.
- Found (words sent, war-room debater round 1 / UI step with the default skills): codex 468 → 241 / 9,882 → 9,804; gem-app (system line, prompt and attachments) 1,136 → 294 / 20,065 → 10,449; muse-app 258 → 186 / not used for UI. Luna x gem bridge (gem-app-bridge) is a separate chat route: it never reads delegate's prompt or markers, and its 27 tests pass.
- Decided: Muse still gets no SUMMARY block (its steps show READ FULL: yes, the safe side). The header line "You are doing one step of the ... pipeline" is kept word for word, because bot SOULs and test_soulgen use it to spot a delegated step. No SOUL input changed, so soulgen is not needed after merge.
- Next: Ivan reviews and merges.
- Status: in review

## 2026-12-13 09:00 · dev · claude (Claude Code) · UI skill default kept
- Did: Ivan (2026-12-13) asked to keep workers' context and to benchmark first. The UI skill default change (impeccable only) is taken out of this PR; UI steps still get impeccable, antislop-ui and mobile-native for screens. No live model benchmark yet: Ivan runs a War Room round on this branch on his Mac and compares it with the 2026-12-12 cats-vs-dogs run.
- Status: in review

## 2026-12-13 09:05 · dev · claude (Claude Code) · UI skill default: impeccable + antislop-ui
- Did: Ivan (2026-12-13): "Ui worker is fine without the skill, keep impeccable and antislop, emil and the other can run on call". SKILL.md UI default is now `impeccable antislop-ui`; `mobile-native`, `emil-design-eng` and `ask-emil` only on a step that names them. No skills-vendor folder renamed or deleted.
- Status: in review
