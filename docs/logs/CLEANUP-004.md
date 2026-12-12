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
  - SKILL.md: default UI skill is `impeccable` only; add `antislop-ui` / `mobile-native` per step. No skills-vendor folder renamed or deleted.
- Found (words sent, war-room debater round 1 / UI step with default skills): codex 468 → 241 / 9,882 → 1,965; gem-app (system line, prompt and attachments) 1,136 → 294 / 20,065 → 2,610; muse-app 258 → 186 / not used for UI. Luna x gem bridge (gem-app-bridge) is a separate chat route: it never reads delegate's prompt or markers, and its 27 tests pass.
- Decided: Muse still gets no SUMMARY block (its steps show READ FULL: yes, the safe side). The header line "You are doing one step of the ... pipeline" is kept word for word, because bot SOULs and test_soulgen use it to spot a delegated step. No SOUL input changed, so soulgen is not needed after merge.
- Next: Ivan reviews and merges.
- Status: in review
