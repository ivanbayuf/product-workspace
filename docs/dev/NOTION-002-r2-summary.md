### Files changed

- [notion-update-page](file:///home/ubuntu/code/worktrees/notion-002-fixes/global/bin/notion-update-page): kept the per-request 1-100 bound on `table_row` batches in `resolve_op()` and `apply_notion()` with messages naming the per-request limit, removed the total-table row-count rejection from `apply_notion()`, and removed the 1-100 table row-count rejection from `verify_readback()`.
- [test-notion-update-page.py](file:///home/ubuntu/code/worktrees/notion-002-fixes/global/bin/tests/test-notion-update-page.py): updated `test_table_row_bounds_on_append_and_verification` to keep the >100-row append batch rejection, verify appending past 100 total rows succeeds, and verify editing a row in a >100-row table succeeds through `apply_notion` and `verify_readback` (and taught `FakeNotion` to infer `type` when `PATCH blocks/<id>` omits `"type"` on a `table_row` payload).

### Verification

Ran `pytest global/bin/tests/test-notion-update-page.py` after the final edit:

```
Pytest: 22 passed in 1.50s
```

### Left open

- The four `[FOLLOW-UP]` items in [2026-12-05-claude.md](file:///home/ubuntu/code/worktrees/notion-002-fixes/docs/dev/critiques/2026-12-05-claude.md) were intentionally left untouched.
- Skipped live Notion API calls and did not check other scripts; `FakeNotion` does not enforce Notion's payload limits or paginate `GET` responses, so behavior against a live >100-row Notion table relies on existing `get_children` pagination.
