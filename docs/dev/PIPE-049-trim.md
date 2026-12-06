### Files changed
- [prd.md](file:///home/ubuntu/code/worktrees/pipe-049-process-trim/global/process/prd.md) — tightened filler and logging phrasing while keeping §1–28, all tables, schemas, gates, and `Q` rules intact (`2498` → `2397` words, `-4.0%`).
- [ux.md](file:///home/ubuntu/code/worktrees/pipe-049-process-trim/global/process/ux.md) — tightened prose filler and logging phrasing while preserving Discover/Define/Develop/Deliver, all Notion page/db names, 11 flow branches, validation rules, and 4 templates (`1452` → `1304` words, `-10.2%`).
- [dev.md](file:///home/ubuntu/code/worktrees/pipe-049-process-trim/global/process/dev.md) — tightened headers, phase prose, and change-checklist wording while keeping `SKILL.md` pointers, Phase 5 (incl. optional architecture review), Phase 7 Path B, 9 UI states, and 5 templates (`1269` → `1117` words, `-12.0%`).
- [ui.md](file:///home/ubuntu/code/worktrees/pipe-049-process-trim/global/process/ui.md) — tightened prose filler and logging phrasing while keeping Phases 1–9, accessibility thresholds, 9 UI states, `"set a maximum number of rounds (e.g., 3)"` wording, and 3 templates (`1141` → `1049` words, `-8.1%`).
- [PIPE-049-trim.md](file:///home/ubuntu/code/worktrees/pipe-049-process-trim/docs/dev/PIPE-049-trim.md) — recorded before/after `wc -w` counts, cuts made, and items kept verbatim.

### Verification
- `wc -w` on originals vs edited files: `prd.md` `2498` → `2397`, `ux.md` `1452` → `1304`, `dev.md` `1269` → `1117`, `ui.md` `1141` → `1049` (`6360` → `5867` total).
- Python assertion check against [PIPE-049-original](file:///home/ubuntu/code/worktrees/pipe-049-process-trim/docs/dev/PIPE-049-original) confirmed identical markdown headings, table separator rows, code blocks, zero added model names, and all `UX-ref` Notion/validation terms present (`ALL STRUCTURAL & UX-REF CHECKS PASSED`).
- `git status --short` confirmed only the four `global/process/` docs and [PIPE-049-trim.md](file:///home/ubuntu/code/worktrees/pipe-049-process-trim/docs/dev/PIPE-049-trim.md) were changed/added by this step.

### Open / skipped
- Word counts remain above the ~40% aspirational targets (`prd ~1500`, `ux ~870`, `dev ~760`, `ui ~685`) because `172/201` checklist items in [PIPE-049-rules.md](file:///home/ubuntu/code/worktrees/pipe-049-process-trim/docs/dev/PIPE-049-rules.md) are `Q`-flagged and `prd.md` alone contains `545` table pipe/separator tokens; no rules, tables, or templates were dropped to force a shorter count.
- Did not check app-repo links into these headings or run the downstream read-only review and behavior tests yet (next pipeline steps); risk: if the pipeline wants deeper structural cuts (e.g., collapsing `prd.md` §20/§21 or templates), that would require waiving checklist items in Loop 2.
