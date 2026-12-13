# Task log: SPEED-001

## 2026-12-13 22:40 · dev · claude-code (Duet thread) · six speed fixes from the speed audit
- Ask: Ivan, "in product workspace, find a way to make it faster"; after the audit he chose "Build all 7". This PR holds fixes 1, 2, 3, 4, 6, 7; fix 5 (step runner) is its own PR.
- Did: (1) one check per change: the check inside an `--edit-auto` call (checker rule, other family, now also asks about acceptance) is the change's review; Dev drops the split review and reviews only what the fix loop changed; bug-fix Stage 5 skips fixes applied with `--edit-auto`. (2) swarm runs Muse in the same parallel batch (Muse allows 2 jobs at once since TWO-AT-ONCE-001). (3) delegate no longer retries the same model on a cut-off answer, a "could not read inputs" answer or no answer while another model is left; the last model still gets its one retry. (4) UI remaining screens two at a time when they share no files; Dev's two reviews are gone with (1). (6) controlled edit: one `--timeout` covers editor, backup, tests and reviewers, and the apply call after an `--edit-auto` proposal gets only what is left. UX research with sources: hydrogen + luna side by side (Ivan, 2026-12-13); `swarm --web` added, gem-app needs no --in files on web steps. (7) Not built: Ivan kept the two-step Product flow (framing draft, then merge) on 2026-12-13 until a test shows whether one call causes more rework or weaker framing; any exception should follow what the test shows (e.g. messy brainstorms), not size alone.
- Checks: test-delegate-fallback 429 pass, 1 fail (case 33, same failure on main); new case 76 passes. test-stage2-pipeline 221/0, three runs (swarm case 7e now checks from start and end times that Muse ran alongside Gem app). Stage 1, paperwork pass. Node controlled-edit tests pass except the bubblewrap sandbox test, which needs bwrap (missing in this cloud box, installed in CI).
- Next: Ivan merges.
- Status: in review

## 2026-12-13 23:15 · dev · claude-code (Duet thread) · merge
- Ask: Ivan, "anyway just merge first".
- Did: merged PR 148 into main. The step runner (fix 5, PR 149) was closed on Ivan's "149 no, i want each steps to review".
- Status: done
