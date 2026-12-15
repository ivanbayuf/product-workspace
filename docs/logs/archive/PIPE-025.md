# Task log: PIPE-025

## 2026-11-30 · dev · claude-opus-5-5 · delegate runner: task-log stub, optional process doc, timing on failures
- Read: global/bin/delegate, global/bin/critique, global/bin/orca-kit-lib.sh, global/bin/tests/test-delegate-fallback.sh, ~/.config/orca-kit/runs/20261130-133723-7828-glm-flash.err, 20261130-134903-11478-glm-flash.err, heartbreak-recovery docs/logs/hb-vbump.md
- Did: delegate creates docs/logs/<id>.md (append_log's "# Task log: <id>" header) after the repo guard, before the model runs; prompt marks the process doc "only if phase rules are unclear"; failed/parked/fallback log lines carry ${A_SECS}s; critique logs elapsed seconds on done/failed; test case 39 (fails without the fix, passes with it).
- Found: hb-fix-slider wasted reads on a missing log + ui.md; hb-vbump's edit landed but was marked failed (suspect=yes) because its summary said the log did not exist. Timeout retry change dropped: 0 real exit-142 events in runs/ (grep hits were workers reading delegate's source).
- Decided: —
- Next: Ivan reviews claude/pipeline-runner and merges; then Step 2 (rule drift: app-AGENTS.md / bots/*.md say agy* is free and fallback "agy", SKILL.md PIPE-024 says otherwise).
- Status: done — test-delegate-fallback.sh 175/175, test-repo-guard.sh 48/48
