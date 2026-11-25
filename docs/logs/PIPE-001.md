# Task log: PIPE-001

## 2026-11-25 03:45 · orchestration (owner session) · opencode · Reconcile pipelines.md into SKILL.md
- Read: ~/pipeline-compare-orca.md (6 conflicts), ~/pipeline-audit-orca.md, both files in full
- Did: Ivan approved picks a–f. Backed up working-tree pipelines.md + global/bots/*.md + AGENTS.md to ~/pipeline-backup-20261125/. Created worktree ~/pipeline-reconcile-wt, branch pipeline-reconcile from main (57fb7fa). Claimed 9 files via tasklock (shared registry).
- Found: SKILL.md reconciled per picks: (a) swarm = base pair + optional third, runtime cap decides (SWARM_MAX_WORKERS in models.env, Orca=3), Product 1 / UX 2 = ds-flash+luna-oc+glm-flash, UI 6 = ds-flash+glm-flash+luna-oc, Dev 1 unchanged, failure → park and ask with "continue with fewer workers"; (b) agnes/nemotron listable only where runtime has a call path, example prompt no longer recommends Nemotron; (c) Claude-limit → recommend Luna (luna-oc when codex is out); (d,e) staleness/refs = SKILL version, changed-line matching gone with pipelines.md body; (f) aliases in all examples/state. Moved P-only content in: UI rules subsection (font source, contrast), Data rule (incl. public desk research → agy), Across roles, state.json-is-a-cache, reset-time flip + unknown wording, skip-on-solo, batching phase note, no-model-is-down, log-records-model, ★ legend, artifact line. Version → 1.1.0.
- pipelines.md rewritten as 11-line pointer (kept mapping + artifact lines). bots/*.md + AGENTS.md repointed to SKILL.md §3. orca-kit-doctor: SKILL.md check + pointer check + SWARM_MAX_WORKERS warning.
- Decided: kimi-code removed from the UI SOUL fix list (post-merge SOUL step); ~/.orca/bots/*/SOUL.md NOT touched (separate step after merge).
- Next: luna-oc review of full diff, save ~/pipeline-reconcile.diff. No merge, no push — Ivan reviews.
- Status: in progress

## 2026-11-25 03:52 · orchestration (owner session) · opencode · pipeline-log tests
- Read: global/skills/multi-model-pipeline/test_pipeline_log.py
- Did: pytest (installed --user for python3.9; no pytest existed) in the skill folder, then removed .pytest_cache/ + __pycache__/ per SKILL.md §7.
- Found: 11 passed in 0.55s — ACTUAL count 11.
- Decided: —
- Next: luna-oc review of full diff; save ~/pipeline-reconcile.diff; no merge/push.
- Status: in progress
