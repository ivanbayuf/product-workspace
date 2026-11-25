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
