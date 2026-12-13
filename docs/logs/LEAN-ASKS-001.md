# Task log: LEAN-ASKS-001

## 2026-12-13 · Dev · Claude Code (Duet thread)
- Status: in review
- Ask: Ivan, "too many ceremony, ask for my permission, safety checks"; "make the pipeline leaner".
- Changed: delegate --edit from the product-workspace main checkout no longer stops. It runs in the --in files' repo when they all live in one other repo, otherwise in the task's worktree (../.wt-<task>, branch claude/<task>), made if missing. G1: a request that says merge/push/deploy is the approval; routine steps (package installs, builds, tests, retries) never ask. Pre-flight skipped for light work (1-3). Workers log once at task start and end; delegate/critique log their own calls.
- Kept: merge gate, Notion push gate, delete/uninstall gate, cross-family code review, main-checkout dirty check.
- Tests: test-delegate-fallback case 66 (11/11), test-stage1-efficiency (85/85), test-orca-after-pull pass.

## 2026-12-13 · Dev · Claude Code (Duet thread) · worker split
- Status: in review
- Ask: Ivan, after BENCH-001 rounds 1-2: "i want quality"; conserve Agy, Codex and Claude quota where the bench allows; "every project is personal".
- Changed: step tiers product, ux, ui, dev, review and gather in models.env. Product and UI: gem-app then agy. UX: muse-app then agy. Dev: agy, agy-neon, codex. Review: muse-app, gem-app, agy-sonnet, codex. A read-only product/ux/ui/review step with no --in runs the gather tier (Agy) first and passes its context file as --in (DELEGATE_NO_GATHER=1 turns it off). gem-app with nothing attached and muse-app when it may not run are dropped with a note on step tiers. MUSE_PERSONAL_REPOS="*" with MUSE_NOT_PERSONAL="*whiteboard*" (the app Ivan plans to sell stays off Muse).
- Kept: Muse never a formal G6 reviewer; MUSE_SENSITIVE_DATA blocks Muse; repos with no origin stay off Muse; size tiers and star unchanged.
- Open: round 3 (gem-app-hydrogen) failed UX and Dev like neon; may swap gem-app for hydrogen on a step after grading.
- Tests: test-stage2-pipeline 206/206 (new section 14 step tiers, section 13 Muse list).

## 2026-12-13: Gem app streams, first on UX and Dev planning (GEM-STREAM-001)
- Ask: Ivan wants Gem app on UX and Dev; "gem app is good just need find the cause why it failed".
- Cause: on long answers Gemini writes the whole answer but never sends its done signal. gemini-app-cli (0.1.4 and 0.1.10) then ends with NATIVE_TURN_TIMEOUT after its idle wait (15s after output), and with --no-stream it throws the answer away. Raising the idle wait to 90s did not help (136s, still failed); a --stream run kept the full 8,850-byte UX answer (graded 5/5).
- Did: gem-app runs with --stream and is asked to end with a GEMINI_ANSWER_END line. A failed run counts only if that line is in the last 3 lines of the answer; the marker and citation markers are stripped. Otherwise it fails and falls back as before.
- Did: TIER_UX_READ = gem-app, muse-app, agy. TIER_DEV_READ (planning) = gem-app, agy, agy-neon, codex; TIER_DEV_EDIT unchanged (agy, agy-neon, codex), so code changes and tests stay on Agy. Read-only dev steps with no --in now run the gather step first.
- Tests: stage2 207/207 (new: dev read starts with gem-app, dev edit runs on Agy), stage1 85/85, war-room ok, fallback 500/1 (case 33, sandbox git URL rewrite, unrelated). Stub check: complete streamed answer kept, cut-off answer fails.
- Open: one real Dev step on Ivan's Mac to grade Gem app's Dev plan.
