## Issues

1. **Previous [BLOCKING] (one-level backup vs. deeper nesting): fixed.**
   - Evidence: `page_block_types` now calls `die("refusing to replace page with blocks nested deeper than one child level ...")` when a supported block at `depth >= 1` has `has_children`. Unsupported types at any depth are still collected and refused. Both checks run before `backup_blocks` and before the first DELETE.
   - The new test `test_from_main_refuses_grandchildren_before_delete` checks that no DELETE is sent and that the write count does not change.
   - `get_children` (line 70) follows `has_more` and `next_cursor`, so pagination is handled. `rollback_notion` (line 774) deletes the current children before it restores, so a partial write is cleared first.

2. **[FOLLOW-UP] · Rollback can fail on a block with more than 100 children.**
   - Evidence: `backup_blocks(..., include_children=True)` stores the whole `get_children` list under `b["children"]`. `rollback_notion` then sends each block with all of its children in one request: `{"children": backup[i:i + 100]}`.
   - Why it matters: Notion limits how many nested children one request can carry. So a table with more than 100 rows, or a list item with more than 100 children, would make the restore request fail. The code does not lose data silently in that case: it prints `WARNING: Notion rollback failed ...; backup at ...` and the backup file stays on disk. But the page would be left half-written until someone restores it by hand. The forward write path already splits children into batches with `kids[:100]`; rollback does not.
   - Suggested fix: in `rollback_notion`, send each block with only its first 100 children, then append the rest to the new block id in batches, the same way `cmd_from_main` does.

3. **[FOLLOW-UP] · The fixes for the previous review's two follow-ups are confirmed.**
   - The fetch now uses the explicit refspec `+refs/heads/%s:%s`, and `test_from_main_fetch_uses_explicit_refspec` unsets `remote.origin.fetch` to prove it.
   - The `rt_md` fallback only applies when `plain_text` or `href` is missing, so responses that include those fields render as before. I did not run the existing publish and revert tests to prove this.

## Keep
- The depth and unsupported-type checks run before the backup and before any DELETE.
- The fetch failure test proves the tool stops before any Notion HTTP call.
- The recursive read-only stripping is matched by the fake Notion now rejecting read-only fields, which tests it end to end.

## Confidence
High on the logic, which I checked against `get_children`, `fetch_page` and `rollback_notion` in the source. I did not run the test suite, and I can't confirm Notion's real nested-children limit beyond the 100-per-request batching the code already assumes.

VERDICT: pass
