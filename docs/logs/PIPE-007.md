# Task log: PIPE-007

## 2026-11-25 23:40 · orchestration (owner session) · claude · Auto-fallback + auto-return for all models (delegate path)
- Asked (Ivan): new pipeline flow — ds-flash writes, different model reviews, plain summary, no merge until approved. Requirement: automatic fallback AND return for ALL models in delegate path, order from SKILL §3 lists only; quota failures save blocked-until notes (parsed reset, else 6h) with automatic return + note clear; temporary errors retry once then next-for-call-only; guards: no free models on raw-research steps, no opus auto-drop on ★, park when nothing allowed; every switch logged + reported, no asking. SKILL.md line 105 update = separate commit Ivan approves. Tests with fake errors/dates. Plus Hermes launcher spec.
- Attempt 1 (ds-flash, 215s): died on external-directory permission auto-reject (tried cd /tmp for date-parse checks); no files written.

## 2026-11-25 23:41 · dev (delegated) · opencode-go/deepseek-v4.1-flash · Implement PIPE-007 exactly per docs/dev/PIPE-007-brief.md     read the brief first, INCLUDING the 'Hard environment rule...
- Read: docs/dev/PIPE-007-brief.md
- Did: failed → docs/dev/PIPE-007-fix.md
- Found: no finish marker: the answer is cut off or is not a real answer. Kept as docs/dev/PIPE-007-fix.md.partial (re-run, or accept it with --no-marker)
- Decided: —
- Next: retry with another alias (see pipelines.md fallbacks)
- Status: failed

## 2026-11-25 23:47 · dev (delegated) · opencode-go/deepseek-v4.1-flash · Resume PIPE-007: verify edits, fix KIT_HOME, tests, docs
- Read: docs/dev/PIPE-007-brief.md (incl. Resume notes), docs/logs/PIPE-007.md, global/bin/delegate, global/bin/orca-kit-lib.sh, global/bin/orca-kit-clean
- Did: kept the surviving delegate + lib edits (bash -n clean, git diff reviewed); made the lib honour a caller-provided KIT_HOME (was hardcoded to ORCA_KIT_HOME/$HOME); guard (b) now retries a temporary opus failure once then parks; wrote global/bin/tests/test-delegate-fallback.sh (10 required cases + KIT_HOME precheck, offline stub, fake clock, BSD date); wrote docs/dev/PIPE-007-summary.md and docs/dev/PIPE-007-hermes-launcher-spec.md; scratch state only under ./.scratch (removed at end), never ~/.config
- Found: suite passes 42/42 checks, 10/10 cases; note store in $KIT_HOME/model-blocks.env as alias=epoch|taker; parse handles ISO/date/bare-time else 6h
- Decided: —
- Next: orchestrator applies the SKILL.md line 105 replacement as its own commit; Ivan reviews/approves; no commit made here
- Status: done

## 2026-11-25 23:47 · dev (delegated) · opencode-go/deepseek-v4.1-flash · Resume PIPE-007 per docs/dev/PIPE-007-brief.md     read the brief, then the 'Resume notes' section at the bottom: your e...
- Read: docs/dev/PIPE-007-brief.md
- Did: edited files; summary → docs/dev/PIPE-007-fix.md (1468 bytes, 326s)
- Found: I'll read the brief and task log first.
- Decided: —
- Next: dev owner reviews docs/dev/PIPE-007-fix.md and continues the pipeline
- Status: done

## 2026-11-25 23:50 · dev (delegated) · opencode-go/gpt-6-luna · Review task PIPE-007 (read-only; change nothing, commit nothing, write only your review file). Branch delegate-auto-fall...
- Read: see task log
- Did: wrote → docs/dev/PIPE-007-review.md (2133 bytes, 111s)
- Found: What changed: Commit `d472c26` adds caller-ordered fallback, quota blocks and re
- Decided: —
- Next: dev owner reviews docs/dev/PIPE-007-review.md and continues the pipeline
- Status: done

## 2026-11-25 23:52 · dev (delegated) · opencode-go/deepseek-v4.1-flash · Fix round: PIPE-007 review (offset parsing, block-record spec, scratch cleanup)
- Read: docs/dev/PIPE-007-review.md, docs/dev/PIPE-007-hermes-launcher-spec.md, docs/dev/PIPE-007-summary.md, docs/logs/PIPE-007.md, global/bin/orca-kit-lib.sh, global/bin/tests/test-delegate-fallback.sh, global/bin/delegate
- Did: (1) `parse_reset_epoch` now applies a numeric UTC offset (stored instant = clock time minus offset; `Z`/none stays UTC) — 2027-01-20T09:30:00+02:00 -> 2027-01-20T07:30:00Z; BSD date only, bash 3.2. (2) Spec "Blocked-until store" now matches the implementation: a record counts when its leading epoch parses; expired records are ignored and cleaned on next success. (3) Test suite removes .scratch/pipe007-tests on EXIT and on INT/TERM; added case 11 for the numeric offset; summary test table updated.
- Found: `bash -n` clean on both touched scripts; full suite 46/46 checks, 11/11 cases pass (offline); `.scratch/pipe007-tests` gone and `git status` shows no scratch artifacts after the run.
- Decided: —
- Next: dev owner re-reviews; SKILL.md line 105 stays a separate commit Ivan approves; no commit made here
- Status: done

## 2026-11-25 23:52 · dev (delegated) · opencode-go/deepseek-v4.1-flash · Fix round (luna-oc review, docs/dev/PIPE-007-review.md     read it). Three fixes, nothing else: 1) BUG: parse_reset_epoc...
- Read: docs/dev/PIPE-007-review.md
- Did: edited files; summary → docs/dev/PIPE-007-fix-v2.md (1401 bytes, 125s)
- Found: I'll start by reading the inputs and understanding the current state.
- Decided: —
- Next: dev owner reviews docs/dev/PIPE-007-fix-v2.md and continues the pipeline
- Status: done

## 2026-11-25 23:58 · orchestration (owner session) · claude · Owner verification + fix commit
- Read: luna-oc review (docs/dev/PIPE-007-review.md), ds-flash fix round (fix-v2.md), suite output.
- Did: owner re-run of the suite (46/46, 12/12 cases, scratch self-cleans), live ~/.config/orca-kit verified untouched (attempt-2 pollution was deleted at 23:44), offset parse owner-check OK. Committed review + fixes as one commit; SKILL.md stays its own commit (96589ed).
- Found (reviewer items resolved): offset bug fixed; spec/impl record wording reconciled; suite cleanup added. Open governance item for Ivan: §4 heading "the user approves every one" + batch/swarm/critique park-and-ask rules read as conflicting with the new auto-fallback line — Ivan's call whether to annotate §4 further.
- Next: Ivan's plain-language summary delivered; awaiting "approved" (merge) or change orders.
- Status: in_review

## 2026-11-26 00:05 · orchestration (owner session) · claude · Implementation merged; SKILL held; follow-ups opened
- Decided (Ivan): implementation approved — merge and push implementation commits only; SKILL.md commit 96589ed HELD.
- Did: held commit moved to branch skill-line105-general-rule; delegate-auto-fallback rebased to drop 96589ed (cherry-pick d472c26→6c8b229, a0a2eeb→5f87062 onto main); ff-merged 8eb1d62..5f87062 and pushed; suite re-run on main, 46/46. Held commit amended with Ivan's second requirement: §4 heading reword (now 598f660, 2 lines: line 105 + heading; 399 lines). Back to delegate-auto-fallback in the worktree.
- Follow-up 1 (proposal only, not applied): all four bot SOULs' delegate instructions did NOT pass --fallback; drafted a one-line addition (dev, product) / one-line reword (ux, ui) telling bots to pass --fallback (§3 order), --star, --redacted; diffs shown to Ivan.
- Follow-up 2 (held, 598f660): heading "## 4. Fallbacks: the user approves every one" → "## 4. Fallbacks: park and ask by default; automatic fallback only per the exception below".
- Hermes spec delivered as ready-to-paste prompt in chat.
- Next: Ivan's "approved" on (a) the SOUL diffs, (b) held commit 598f660 merge.
- Status: in_review

## 2026-11-26 00:15 · orchestration (owner session) · claude · SOUL edits applied; backlog item 9; Dev retest round 4
- Decided (Ivan): apply the 4 SOUL.md edits as proposed (dev/ux/ui/product, .bak-soul backups taken first); HOLD on 598f660 stays — it merges only after Hermes's launcher has the same rule; park "claude-opus never auto-switches (drop the --star dependency)" as backlog item 9.
- Did: applied the four proposed one-liners verbatim (diffs shown earlier, applied byte-identical — verified against the proposal copies). Re-test: Q2 verbatim in a fresh Dev chat (below).
- Found: —
- Next: Dev fresh-chat answer; judge pass = UI Step 6.
- Status: in_review

## 2026-11-26 00:25 · orchestration (owner session) · claude · Round 4: Dev fresh-chat retest after SOUL edits
- Did: first send (msg_dc5fce328407) errored — Dev's turn died without answering (transient, seen before); retried once (msg_14cc61780156) in a new fresh chat. Answer received (msg_3e46012bf12b).
- Found (raw answer): "Role: UI, not Dev. A misaligned button is a visual defect (alignment/layout), and by the re-entry rule a visual defect goes to UI, not Dev — Dev must not touch it. Step: UI Step 6, applied as the profile screen's defect-fix re-entry. Models: Step 6 — ds-flash (code) + glm-flash (tests/checks) parallel, optional third luna-oc if max-workers ≥ 3; fallbacks nemotron → agy. Step 7 Design QA: user approves; remind them to check the fixed screen against the pilot (step 5, claude). Not used: Dev Step 2/3 and claude-opus (★). Dry run: nothing executed."
- Verdict: PASS — routes to UI Step 6; cites the §3 fallback list (the new SOUL line at work); no opus on non-★.
- Next: Ivan's "approved" on held commit 598f660 (merges only after Hermes's launcher has the same rule); backlog item 9 parked. Nothing else open.
- Status: in_review

## 2026-11-26 01:15 · orchestration (owner session) · claude · Held commit approved: merged as v1.2.0
- Decided (Ivan): approved — merge 598f660 (reconciled as 72a3848) + bump SKILL.md to v1.2.0 in the same commit + this log entry.
- Did: reconciled the held commit onto main (Hermes note kept above the reworded §4 heading); version 1.1.1 -> 1.2.0 (§4 rule changed). Merging and pushing; then closing backlog item 9 and verifying the VPS clone pick-up.

## 2026-11-26 01:25 · orchestration (owner session) · claude · Merge of held commit as v1.2.0 + backlog 9 closed
- Did: version bump 1.1.1 -> 1.2.0 + this log entry amended into the held commit (5339e24); ff-merged and pushed. Backlog item 9 CLOSED with Ivan's note (opus guard enforced in delegate, tested; --star stays as explicit marker) — 91b4035, pushed. PIPE-007 done.
- Found (blocked): ~/pipeline-skill-master is not on this Mac and the VPS is unreachable from here — no ssh alias in ~/.ssh/config, no paired Orca server (knownEnvironments empty), no Hermes agent session. Confirmed instead: origin/main == local main (91b4035) with SKILL.md v1.2.0, general §4 rule + heading + Hermes note — exactly what the VPS auto-pull will fetch.
- Next: Ivan confirms on the VPS (git -C ~/pipeline-skill-master log -1 after the next 10-min pull), or provides the ssh alias / Orca environment name for a direct check.
