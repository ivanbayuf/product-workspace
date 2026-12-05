### Files changed
- [ux.md](file:///home/ubuntu/code/worktrees/pipe-049-process-trim/global/process/ux.md) — fixed `[BLOCKING]` `ux-25` by restoring `; record the scoring rule; record any business override separately from evidence.` as two separate statements, and trimmed prose filler (`1304` → `1239` words; `-14.7%` vs `1452` baseline).
- [prd.md](file:///home/ubuntu/code/worktrees/pipe-049-process-trim/global/process/prd.md) — tightened phrasing in header, §1, §3, §5, §7–8, §10–19, §22, and §27 while keeping §1–28 headings, `#### Traceability`, tables, schemas, and gates (`2397` → `2356` words; `-5.7%` vs `2498` baseline).
- [dev.md](file:///home/ubuntu/code/worktrees/pipe-049-process-trim/global/process/dev.md) — tightened phase and checklist phrasing while keeping `SKILL.md` pointers, Phase 5 (including optional architecture review), Phase 7 Path B, 9 UI states, and 5 templates (`1117` → `1080` words; `-14.9%` vs `1269` baseline).
- [ui.md](file:///home/ubuntu/code/worktrees/pipe-049-process-trim/global/process/ui.md) — tightened prose filler while keeping Phases 1–9, accessibility thresholds, 9 UI states, `set a maximum number of rounds (e.g., 3)`, and 3 templates (`1049` → `1011` words; `-11.4%` vs `1141` baseline).
- [PIPE-049-trim2.md](file:///home/ubuntu/code/worktrees/pipe-049-process-trim/docs/dev/PIPE-049-trim2.md) — recorded Loop 2 before/after `wc -w` counts, cuts made, and confirmation that `ux-25` was restored.

### Verification
- `wc -w` on [PIPE-049-original](file:///home/ubuntu/code/worktrees/pipe-049-process-trim/docs/dev/PIPE-049-original) vs `global/process/` confirmed `6360` → `5686` total words (`-10.6%` vs baseline, `-3.1%` vs Loop 1's `5867`).
- Python verification scripts confirmed identical headings, table headers/separators/row counts (`TABLE_ROW_COUNTS_OK`), identical code blocks, zero added model names, restored `ux-25` wording, all `UX-ref` Notion names, and all cross-file traps (`ALL CHECKS PASSED`).
- `git status --short` confirmed only the four `global/process/` files and [PIPE-049-trim2.md](file:///home/ubuntu/code/worktrees/pipe-049-process-trim/docs/dev/PIPE-049-trim2.md) were modified/added by this step.

### Open / skipped
- Skipped cutting tables, templates, or `Q`-flagged rule clauses to force a ~40% word-count drop (stopped at `-10.6%` total so all 201 checklist items in [PIPE-049-rules.md](file:///home/ubuntu/code/worktrees/pipe-049-process-trim/docs/dev/PIPE-049-rules.md) keep exact meaning); did not check app-repo links or run the downstream Loop 2 review and behavior tests, which remain for the next pipeline steps.
