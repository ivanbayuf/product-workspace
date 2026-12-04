### Files changed

- [notion-update-page](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/bin/notion-update-page#L535-L536): Made `resolve_op` refuse `insert_after` immediately with `die("insert_after is not supported yet: Notion would nest the blocks inside the target; use replace instead")` before any Notion write.
- [test-notion-update-page.py](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/bin/tests/test-notion-update-page.py#L739-L762): Updated `test_apply_insert_after_and_cmd_update_rollback` so `insert_after` asserts `SystemExit(1)` with that refusal message, zero HTTP calls in `validate_and_resolve`, and zero Notion writes in `cmd_update`.

### Verification

Ran `python3 -m pytest global/bin/tests/test-notion-update-page.py -q` (with `rtk bypass` because `rtk` could not spawn bare `pytest`):

> ..................                                                       [100%]
> 18 passed in 8.07s

### Open items

- No commits made and [AUDIT-001-FIX-B2.md](file:///Users/ivanbayu/code/product-workspace-audit-fix/docs/logs/AUDIT-001-FIX-B2.md) was left untouched per step instructions.
- Skipped modifying `apply_notion`, `render_preview`, `op_human`, or `WRITER_PROMPT`, and did not run tests outside [test-notion-update-page.py](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/bin/tests/test-notion-update-page.py); risk: the writer prompt still lists `insert_after`, so if the writer emits it the run fails safely before writing, and direct callers of `apply_notion` bypassing `validate_and_resolve` still hit the old `PATCH` branch.
