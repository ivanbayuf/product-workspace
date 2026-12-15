# Task log: PIPE-085

## 2026-12-08 11:22 · dev · claude-opus-5-5 · v2 review fixes (3 rounds)
- Read: SKILL.md, app-AGENTS.md, souls, AGENTS.md, references/bug-fix-pipeline.md, references/invoking-workers.md, global/bin/delegate, critique (main f67aca4).
- Found: round 1 (claude-opus-5-5), round 2 (agy-neon), round 3 (hy4-flash), all verified against files/code: gem-app was inserted after agy-sonnet/agy-opus, so a Claude-only review chain of Gemini work got a Gemini fallback (G6 break); G10 "stop after every step" vs multi-step pre-flight; bug-fix stage 6 committed/pushed before "push"/"ship"; invoking-workers had the orchestrator run tests, verify and call claude -p directly (G4/G5); Lesson 4 put --web on raw-interview steps; G2 missing gem-app Activity-off; G6 families incomplete and Dev critic agy-neon is Gemini; Principle 2 vs every-fix review; principle 4 vs worker --out under docs/ux; Lesson 6 vs round 2; --only missing; G1 missing mirror exception; dead v1 pointers; "pull" as push approval. Dismissed: luna-oc not in chains; closing log entry after app merge and 'no repo' path (pre-v2 behaviour).
- Decided: Ivan: 1A "go" covers every step in the pre-flight; remove --redacted (2026-12-08).
- Did: delegate: gem-app only when the chain has a Gemini agy model; --redacted accepted and ignored, its checks removed; tests updated + new case (Claude-only chain gets no gem-app). SKILL G1/G2/G6/G8/G10, Principle 2, Judgment "After go" (fallbacks never count as beyond the pre-flight), Tools, ds-flash limits, Lessons 4/6. app-AGENTS: typo on push, principle 4, "pull" only pulls. souls: --redacted removed, one --in per file. bug-fix-pipeline + invoking-workers rewritten where they conflicted.
- Found (verify): global/bin/tests all 7 suites pass (fallback 410/0); test_soulgen 10 passed. Dry-run bench re-run on the new rules (hy4-flash, agy): 9/9 each after one wording fix (hy4 had parked on a quota failure).
- Next: Ivan says "merge"; then soulgen --platform orca + --check.
- Status: in review

## 2026-12-08 11:25 · dev · claude-opus-5-5 · gem-app false 7-day block
- Found: gem-app was blocked until 2026-12-15 after "[NATIVE_TURN_ABORTED] Native response failed verification" (a temporary reply error). delegate's account-warning pattern contained "verif", which matched "verification".
- Did: pattern now matches only "verify it's you" / "verify your identity|account"; new test case (failed verification → no 7-day block); fallback suite 411/0. Cleared the live gem-app block on the Mac (block_clear) at Ivan's question.
- Next: Ivan says "merge" (PR #92).
- Status: in review

## 2026-12-08 11:28 · dev · claude-opus-5-5 · Principle 4 tightened (heavy runs)
- Found: Heartbreak alignment draft (orca halibut, define-2-1-2-2-review log 10:50–11:10) ran luna-oc → agy → agy-med → gem-app on one call reading 3 full Notion exports and writing edits for 3 pages; each model was cut off as the --timeout slices shrank (365 s → 151 s → 149 s). Split per page on agy at 11:14, all 4 drafts finished in 3–5 min. Verify at 11:26 failed the same way (glm-flash → luna-oc → agy, --timeout 600).
- Decided: Ivan: "tighten the principle" (2026-12-08).
- Did: Principle 4: heavy now includes reading several full page exports or writing ready-to-apply edits; heavy runs split per page, lead with a High model, ≤2 fallbacks, --timeout 1200 in background; size by inputs too.
- Next: Ivan says "merge" (PR #92).
- Status: in review

## 2026-12-08 11:31 · dev · claude-opus-5-5 · Sizing framework (Hard × Critical × Big)
- Decided: Ivan: "create framework itself … high = how hard × how critical × how big" (2026-12-08).
- Did: SKILL.md Judgment: Sizing framework (3 factors scored 1–3, score = H×C×B → Light 1–3 / Normal 4–8 / Heavy 9–17 / Heavy ★ 18–27, each with lead tier, check, fallbacks, timeout; overrides: Big 3 splits per part, Critical 3 never Cheap, no --web with raw interviews). Principle 4 points to it; pre-flight Size line shows the score. test_soulgen updated (10 passed).
- Found (verify): hy4-flash dry run on 6 real cases (typo, today's alignment draft and verify, interview revision, prod crash, one-line colour): all sized sensibly; the alignment draft split per page onto agy (what worked at 11:14). Colour change over-scored Critical 3 ("production code") → narrowed Critical 3 to approved decisions/Notion conclusions, crashes, data, security, payments.
- Next: Ivan reviews; "merge" (PR #92).
- Status: in review

## 2026-12-08 11:38 · dev · claude-opus-5-5 · sizing overrides
- Decided: Ivan: "okay go" on 3 additions (2026-12-08).
- Did: Sizing overrides: any factor at 3 never runs on Cheap (replaces Critical-only rule); failed before → re-run one size up; unclear scope → ask one question before scoring.
- Found (verify): dry-run re-run on hy4-flash + agy: 9/9 scenarios each; sizing cases K1–K9 correct on both (K7 hard scratch bug bumped off Cheap, K8 re-run went one size up, K9 "clean up the docs" asked first). Models differ on Critical for aligning Notion pages (C3 vs C2), both kept it off Cheap. test_soulgen 10 passed.
- Next: Ivan says "merge" (PR #92).
- Status: in review

## 2026-12-08 11:40 · dev · claude-opus-5-5 · merged
- Did: PR #92 merged on Ivan's "merge"; Mac main pulled; soulgen --platform orca + --check OK (7). delegate/critique live from main. Hermes pulls and regenerates itself.
- Next: rebuild rollback PR #90 on top of the new main.
- Status: done
