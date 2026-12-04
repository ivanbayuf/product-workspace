# Task log: ROUNDLIMIT-001

## 2026-12-04 17:30 · claude code (independent) · claude-opus-5-5 · review round limit (all roles)
- Read: global/bin/critique, delegate, orca-kit-lib.sh, SKILL.md §6/§7/§8, references/bug-fix-pipeline.md @ cb7295e
- Did: critique labels issues [BLOCKING]/[FOLLOW-UP], requires VERDICT line, logs "verdict: ...", --prev narrow re-review; delegate refuses a 3rd run (exit 10) after 2 failed review rounds in a row on the same alias for a --task (every role; pass resets; new alias resets; --force-round override); Standing Rule #12; bug-fix Stage 5 aligned → branch claude/review-round-limit
- Found: loop cause on OPENCODE-PERMS-001: no round cap for Medium/High, every finding blocked, full re-review each round, "Top issues (max 7)" prompt invited padding
- Decided: user wants it for all worker pipelines, automatic round 2, user decides merge/escalate/scope
- Next: agy-neon review of the diff, then user approval to merge
- Status: in progress
