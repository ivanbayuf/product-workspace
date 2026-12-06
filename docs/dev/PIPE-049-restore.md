### Files changed
- [prd.md](file:///home/ubuntu/code/worktrees/pipe-049-process-trim/global/process/prd.md#L8) — restored the `[BLOCKING]` `prd-4` completion rule on line 8 (`**Logging:** per \`task-logs.md\`; a step isn't done until its log entry is written.`).
- [ui.md](file:///home/ubuntu/code/worktrees/pipe-049-process-trim/global/process/ui.md#L9) — restored the `[BLOCKING]` `ui-4` completion rule on line 9 (`**Logging:** per \`task-logs.md\`; a phase isn't done until its log entry is written.`).
- [PIPE-049-restore.md](file:///home/ubuntu/code/worktrees/pipe-049-process-trim/docs/dev/PIPE-049-restore.md) — recorded the two exact restored lines.

### Verification
- Read [prd.md](file:///home/ubuntu/code/worktrees/pipe-049-process-trim/global/process/prd.md#L1-L15), [ui.md](file:///home/ubuntu/code/worktrees/pipe-049-process-trim/global/process/ui.md#L1-L15), and [PIPE-049-restore.md](file:///home/ubuntu/code/worktrees/pipe-049-process-trim/docs/dev/PIPE-049-restore.md) after editing to confirm exact line numbers and text.
- Ran `git status --short` and `git diff -- global/process/prd.md global/process/ui.md` (exit code 0) to confirm no other files or trims were touched.

### Open items & what was skipped
- Re-running the read-only review ([PIPE-049-review3.md](file:///home/ubuntu/code/worktrees/pipe-049-process-trim/docs/dev/PIPE-049-review3.md)) and behavior tests, plus logging this step in [PIPE-049.md](file:///home/ubuntu/code/worktrees/pipe-049-process-trim/docs/logs/PIPE-049.md), remain with the dev pipeline orchestrator.
- Skipped recounting total words or checking `ux.md`/`dev.md` or app-repo links; risk is limited to the unverified post-edit review verdict until the next read-only check runs.
