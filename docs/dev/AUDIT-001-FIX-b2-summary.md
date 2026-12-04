Running the full `test-notion-update-page.py` suite and checking `git status` — waiting for the background run to finish.
### Files Changed

- [notion-update-page](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/bin/notion-update-page): fixed `apply_notion`/`resolve_op`/`cmd_update` (`op.get("old_ids", [])`, `after_id`/`parent_id` + `position: start` on `blocks/<parent>/children`, and `apply_notion` inside `try ... except (SystemExit, Exception)` for `rollback_notion`), skipped `draft_txt` presence checks for `delete` in `verify_readback`, reverted `git_base..HEAD` and checked `git add`/`commit`/`push` in `cmd_revert`, chunked `rollback_notion` by 100 blocks, added `verify_draft_tip` to `die("draft branch <name> not found")` in `cmd_update`/`cmd_create`, and guarded the regex match in `md_inline`.
- [test-notion-update-page.py](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/bin/tests/test-notion-update-page.py): updated `FakeNotion.handle` to honor `after` and `position.type == "start"` on `PATCH blocks/<id>/children`, and added 6 offline tests (one per fix).

### Verification

Baseline before edits: `rtk bypass python3 -m pytest global/bin/tests/test-notion-update-page.py -q` passed `13 passed in 6.70s`.

Repro before fixes (using `FakeNotion` / `build_env` from [test-notion-update-page.py](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/bin/tests/test-notion-update-page.py)):
```text
BLOCKED: read-back mismatch: new text not found on page: 'Old paragraph text.'
REPRO 1a (insert_after): KeyError 'old_ids'
REPRO 1b (non-in-place replace): KeyError 'after_id' (blocks 3 -> 2)
REPRO 2 (delete verify_readback): SystemExit 1
REPRO 3 (cmd_revert): code= 0 NOTION_BASELINE in md= True (only Commit 2 reverted)
REPRO 4 (rollback_notion >100): patch chunk sizes= [150]
REPRO 5 (missing draft branch): AttributeError 'NoneType' object has no attribute 'startswith'
REPRO 6 (md_inline unclosed): AttributeError 'NoneType' object has no attribute 'group'
```

Rerun after fixes:
```text
AFTER 1a (insert_after): OK, blocks= 4
AFTER 1b (non-in-place replace): OK, blocks= 4
AFTER 2 (delete verify_readback): OK
AFTER 3 (cmd_revert): code= 0 NOTION_BASELINE in md= False
Notion rolled back from backup /Users/ivanbayu/code/product-workspace-audit-fix/.scratch/repro-audit-001-after/backup150.json (block ids changed)
AFTER 4 (rollback_notion >100): patch chunk sizes= [100, 50]
AFTER 5 (missing draft branch): code= 1 err= BLOCKED: draft branch no-such-branch not found
AFTER 6 (md_inline unclosed): [text](url
```

Full test suite (`rtk bypass python3 -m pytest global/bin/tests/test-notion-update-page.py -q`):
```text
...................                                                      [100%]
19 passed in 9.93s
```

### Open / Notes

- Skipped live Notion API calls and other repo test suites; all checks ran offline against `FakeNotion` and throwaway git repos.
- Risk: `FakeNotion` was adjusted to model Notion `after` and `position: start` placement, so real Notion API error/validation edge cases on `PATCH blocks/<id>/children` remain unverified against live Notion.
