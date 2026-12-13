# Task log: WORKER-SPLIT-001

## 2026-12-13 · Dev · Claude Code (Duet thread) · worker split (split out of LEAN-ASKS-001 on Ivan's word: keep the lean cuts for later)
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

## 2026-12-13 GATHER-FAST-001: list-then-copy gathering
- Why: in Ivan's test, Agy writing the whole context file ran out of its ~2 minutes, saved nothing, and the step fell back to Agy alone after ~4 minutes of gathering (Agy alone: UX 107s, Dev 120s, both graded 5).
- Change: the gather worker only lists `path:START-END` parts (max 20, ~800 lines, up to 10 NOTE lines); new `global/bin/gather-copy` copies the exact numbered lines (refuses paths outside the repo, .git, secret-like files and binaries; redacts inline secrets; 80 KB cap). Gather tier is now `codex agy`, with Codex on `gpt-6-luna` (M_GATHER_CODEX) so Agy quota is used only when luna fails. 180s limit. orca-after-pull copies gather-copy to ~/.orca/bin.
- Tests: stage 2 210/0 (new: exact lines copied, notes kept, uncopyable list = failed gather); orca-after-pull pass.
- Open: one test on Ivan's Mac against the Agy-alone answers before any merge.

## 2026-12-13 Test results on Ivan's Mac (GATHER-FAST-001)
- Gem app Dev plan graded: neon 4/5 in 121s (gathered files incomplete, it guessed); hydrogen 3/5 in 49s. Agy alone: Dev 5/5 in 120s, UX 5/5 in 107s.
- Fast gathering test: UX gathering failed (luna's list had no end line; backups Agy, Claude, Agy sonnet ran out of time), so Agy did UX alone in 113s, 297s total. Dev: luna listed the files on its second try (83s), Gem app answered in 100s, 185s total against 120s for Agy alone.
- Found: the end-line and "could not read inputs" checks don't fit a file list, and the quota-pool padding added Claude to the gather chain, against Ivan's goal of saving Claude quota.
- Open: Ivan to decide whether to remove gathering (Agy for steps that read the repo, Gem app first when material is attached) or keep fixing it. Luna as Agy's solo backup is untested.

## 2026-12-13 09:12 UTC: final worker list, no file gathering
- Ivan (08:13, "it's not ready remove it"; 09:06 "if you think that worker can read repo is better then use it"): file gathering removed (gather tier, gather-copy, its tests). Benchmark: Agy alone 5/5 on Dev in 120s vs luna gathering + Gem app 185s; UX gathering failed.
- Rule (Ivan's framework: at least 4/5, then quality, speed, cost equally): Product gem-app neon > codex (luna) > agy; UX gem-app-hydrogen > muse-app > codex > agy; UI gem-app-hydrogen > codex > agy; Dev planning muse-app > gem-app > codex > agy; edits codex > agy; Review gem-app-hydrogen > agy-sonnet > claude ("luna is not good for reviewer").
- Important repo work (Critical 3) runs on agy, then claude (Ivan: "use agy or claude whenever need to read repo, but only if it's important"); star keeps Agy opus > Claude opus.
- Writing code with known files: muse-app first, gem-app backup (PR 132), then the edit tier. Whiteboard app starts with gem-app.
- Tests: Stage 2 205/205; orca-after-pull pass.

## 2026-12-13 09:15 UTC: hand controlled edits back to PR 132
- CI on e1c34fd failed: muse-phase3 expected reviewer `claude`, PR 129 still had an older `--edit-auto` with Codex (luna) as the edit reviewer. Ivan: luna is not a reviewer.
- Removed PR 129's own `--edit-auto` and Codex reviewer; delegate's controlled-edit block is main's again. PR 132 owns `--edit-auto`, Muse > Gem app editor backup and the agy-sonnet reviewer. Merge PR 132 first: SKILL.md's step-tier rule names `--edit-auto`.
- Removed the leftover `gather` tier from delegate's usage and tier check.
- Ivan: Muse is not a Gemini model, so Gem app hydrogen may review Muse's code. Muse's family stays unverified in code (no formal G6 review by Muse).
- Tests: Stage 2 205/205; muse-phase3 passes (local bwrap sandbox test can't run here, needs bwrap).

## 2026-12-13 18:40 · Dev · claude-code · Muse fallback
- Ivan's "yes do it": a failed Muse call now moves the step to the next model (Muse > Gem app > luna), never retrying Muse. Account problems block Muse (quota until reset, others 7 days); setup problems (exit 78) block nothing. Muse alone still stops. War Room unchanged.
- Tests: Stage 2 216/216, Stage 1 90/90, War Room 31/31, pytest 91. test-delegate-fallback has 1 failure (SCP origin slug) that also fails on main.
