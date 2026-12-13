# CEREMONY-001 · Cut unnecessary ceremonies outside the pipeline

## 2026-12-13 17:55 · dev · claude opus · Cut 7 rules
- Did: Ivan approved cutting all 7 ("Yes"). One log entry per step, 3 fields (task-logs.md); file-lock rule removed (AGENTS rule 5, tasklock.py stays as an optional tool); commit metadata, approval records and integration branches dropped; approvals/commits/handoffs/documentation folded into global/standards/workflow.md; bot template names the task itself and Language is one line; Orca Muse gateway line points to keys.env. Tests: pytest global/scripts 68 pass; stage 1 90 pass. → branch claude/cut-ceremonies
- Next: Ivan says merge; Mac and Hermes refresh bot files by themselves (soulgen in after-pull).
- Status: in progress
