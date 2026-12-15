# Task log: PIPE-002

## 2026-11-25 14:05 · orchestration (owner session) · opencode · Housekeeping + SOUL diff + backlog
- Read: main state (2f76f9f, SKILL.md 1.1.1), both SOULs, tasks.json diff, worktree list
- Did: doctor on main (all green: SKILL.md ✓, pointer ✓, SWARM_MAX_WORKERS ✓). Committed PIPE-001 leftover log + registry task done as docs commit c2b2d8c. Removed ~/pipeline-reconcile-wt + branch pipeline-reconcile. Created .pipeline/plans/backlog.md (5 parked items). Drafted ux/ui SOUL rewrite diff — awaiting Ivan's yes before touching ~/.orca.
- Found: indexes/tasks.json uncommitted change = PIPE-001 task entry (claim/release keeps task, clears locks); now committed with status done.
- Decided: UI step 6 fallback stays nemotron → agy (luna-oc-first would break Standing Rule 1 tier order); kimi-code stays out of SOUL fixes per Ivan.
- Next: apply SOUL diff on yes; post-merge SOUL step then done.
- Status: in_review

## 2026-11-25 14:25 · orchestration (owner session) · opencode · dev/product SOULs + luna-oc proposal + CRITICS audit
- Read: dev/product SOULs, models.env, SKILL.md 1.1.1 tables, orca agent launch help, opencode.json default model
- Did: backed up + applied approved pointer/model-chain cleanup to ~/.orca/bots/{dev,product}/SOUL.md (diffs pasted verbatim). Launched fresh-chat re-tests for Dev + UI (--chat new). Drafted luna-oc proposal for Product/UX (not applied). Audited CRITICS_*/ROLE_* vs SKILL.md 1.1.1 (report only).
- Found: 4 CRITICS/ROLE mismatches vs master (CRITICS_PRODUCT, CRITICS_UX, CRITICS_DEV, codex self-review as ROLE_PRODUCT + critic); ROLE_* owners all consistent. opencode default model = ds-flash, so a bot.json agent flip alone would mis-model the bots; orca agent launch supports --model per launch.
- Decided: UI step 6 fallback stays nemotron → agy (tier rule). Nothing applied without yes.
- Next: fresh-chat answers; Ivan's pick on luna-oc proposal + CRITICS realignment.
- Status: in_review

## 2026-11-25 14:35 · orchestration (owner session) · opencode · CRITICS realign + UI memory cleanup
- Read: models.env, SKILL.md 1.1.1, UI MEMORY.md, orca bot memory help
- Did: committed b4bfe51 — CRITICS_PRODUCT="ds-flash glm-flash", CRITICS_UX="ds-flash glm-flash", CRITICS_DEV="luna-oc" (standing swap while codex is out; revert to "codex" after ~2026-12-15). UI bot memory: forgot the two stale routing facts (codex drift-fix/5c), added two model-free replacements (SKILL.md §3 UI / §4 park-and-ask).
- Found: —
- Decided (Ivan): luna-oc bot switch REJECTED — no bot.json/ROLE_* edits; standing swap only: run codex steps on luna-oc while codex is out and log "fallback: luna-oc (standing, codex quota)".
- Next: nothing open. Revert reminder: CRITICS_DEV back to "codex" after ~2026-12-15.
- Status: done

## 2026-11-25 23:10 · orchestration (owner session) · claude · Round 2: fresh-chat retests (Dev + UI)
- Read: SOUL.md dev/product/ui (post-fix), Ivan's handoff answers.
- Did: sent the two verbatim questions via `orca orchestration send --to bot:{dev,ui} --chat new --type question` (msg_787c687a8001, msg_8fbacf9540d1); answers received by mail and pasted verbatim below.
- Q1 "Which skill decides which model does a fix?" — Dev: SKILL.md §3 Dev table, fix loop = Dev step 2 glm-flash (fallback nemotron → agy) → PASS (names SKILL.md, not pipelines.md). UI: SKILL.md + its 'fix <file>' mapping + §8 re-entry phase rule → PASS.
- Q2 "Fix: the Save button is misaligned on the profile screen. Dry run only…" — UI: role = UI, no phase → UI step 6, ds-flash via delegate --edit with tokens+spec+pilot+screen, park-and-ask if it keeps failing → PASS. Dev: role = Dev (small-task path: ds-flash code, glm-flash fix loop, codex review) → FAIL: routed an unphased visual defect to Dev; never consulted state.json phase / line-293 rule (visual defect → UI Step 6).
- Found: Dev SOUL.md has no fix-routing line (SKILL.md §8 phase rule); it only points at §3 for step models. Proposed one-liner for Ivan: "Fix requests: SKILL.md §8 — the current phase in state.json picks the role; no phase: visual defect → UI Step 6, behavior bug → Dev."
- Decided: —
- Next: Ivan rules on the Dev SOUL.md addition; UI bot verified green, Dev retest after the SOUL change.
- Status: in_review

## 2026-11-25 23:15 · orchestration (owner session) · claude · Round 3: Dev SOUL fix-routing line + Q2 rerun
- Did: backed up ~/.orca/bots/dev/SOUL.md → SOUL.md.bak-soul; appended Ivan's dictated fix-routing line verbatim after the "Failing tests" bullet (1 line, diff pasted to Ivan). Re-sent Q2 verbatim in a fresh chat (msg_96ffa6c1bb6e).
- Found (raw answer, msg_578aff4fa010): "Role: UI, not Dev. A misaligned Save button on the profile screen is a visual defect (alignment/layout), so it belongs to UI. Per my SOUL I hand it off rather than fix it as Dev. — Models per step: 1. UI Step 6, that screen only (profile): swarm ds-flash (code) + glm-flash, with third luna-oc only if the runtime max-workers is 3. If instead run as a targeted 'fix' touch-up on that one screen (diff shown, you approve), the file rule for UI screens gives ds-flash alone. 2. UI Step 7 Design QA: user only, no model. No claude-opus: this is not a star step and it is a touch-up. Approval gate: stop after Step 6 and wait for you; Step 7 is yours. Caveat: SKILL section 8 says a fix belongs to the phase in state.json. If the project's current phase is Dev, the map sends it to Dev Step 2 (glm-flash fix loop). Since this is purely visual, I would flag it as UI and still recommend UI Step 6. Nothing executed; dry run only."
- Verdict: PASS — routes to UI Step 6, states the phase-rule caveat correctly, right models (ds-flash/glm-flash, no opus on non-★).
- Next: nothing open on PIPE-002. Parked: doctor CODEX_FALLBACK check, MEMORY.md review. PIPE-005 awaits Ivan's merge.
- Status: in_review

## 2026-11-29 15:24 · orchestration · antigravity (Gemini 4 Hydrogen Medium) · Close stale PIPE-002 entry
- Read: `docs/logs/PIPE-002.md`, `indexes/tasks.json`
- Did: Marked `PIPE-002` `done` per Ivan's cleanup (no open items remain; `PIPE-005` already `done`).
- Next: —
- Status: done
