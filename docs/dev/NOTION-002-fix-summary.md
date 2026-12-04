### Files changed
- [global/bin/notion-update-page](file:///home/ubuntu/code/worktrees/notion-002-fixes/global/bin/notion-update-page):
  - `block_md()` now renders one-level nested children (2-space indented) for non-toggle, non-table blocks with `has_children`, while `child_entries()` and `fetch_page_ext()` keep the writer block list deduplicated (parent entry holds only its own markdown, child entries hold each child's markdown).
  - `op_human()` now states `block type changes from <old> to <new>` in the plain-language review view for non-in-place replaces that change block type.
  - `resolve_op()`, `apply_notion()`, and `verify_readback()` now reject `table_row` batches/tables outside 1-100 rows on append and read-back verification, and `rollback_notion()` strips read-only `plain_text` and `href` fields before re-uploading backed-up blocks.
- [global/bin/tests/test-notion-update-page.py](file:///home/ubuntu/code/worktrees/notion-002-fixes/global/bin/tests/test-notion-update-page.py):
  - `FakeNotion` now rejects payloads carrying read-only `plain_text` or `href` on `POST /pages`, `PATCH /blocks/<id>/children`, and `PATCH /blocks/<id>`.
  - Added focused tests for non-toggle nested child rendering without writer duplication, review-view block type change reporting, `table_row` 1-100 bounds on append and verification, and `FakeNotion` read-only field rejection.

### Verification
- Baseline before edits (`pytest global/bin/tests/test-notion-update-page.py`):
  `Pytest: 18 passed in 1.56s`
- After final edit (`pytest global/bin/tests/test-notion-update-page.py`):
  `Pytest: 22 passed in 1.85s`

### Open items
- None (no live Notion API calls were run; all checks ran against `FakeNotion`).
