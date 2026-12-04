Running the updated test suite for [notion-update-page](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/bin/notion-update-page) and waiting for completion.
Waiting for the full `test-notion-update-page.py` pytest run to complete.
### Files Changed
- [notion-update-page](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/bin/notion-update-page): fixed all 7 critique issues while keeping Round 1 fixes — recorded update commit SHAs (`git_commits`) in history and guarded `cmd_revert` against dirty trees, unrelated commits, spurious history recreation/commits, and unpushed `git push` (Issues #1–#2); dynamically tracked live per-parent sibling order in `apply_notion` and rejected ops referencing earlier-removed blocks in `validate_and_resolve` (Issue #3); rejected empty or cross-parent `replace` ops and empty `delete` ops in `resolve_op` (Issue #4); built `verify_readback`'s `by_id` from `ext` so surviving deleted child blocks are caught (Issue #5); added `rollback_quiet` and `except BaseException` in `cmd_update` so `KeyboardInterrupt` triggers rollback and rollback failures warn without masking the root error (Issue #6).
- [test-notion-update-page.py](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/bin/tests/test-notion-update-page.py): made `FakeNotion` raise `NotFound` on unknown `after` IDs, tightened `test_delete_op_passes_verify_readback` (child-block check) and `test_revert_undoes_both_update_commits_and_checks_push` (single push + no spurious history file, Issue #7), and added tests for dirty/unrelated-commit revert guards, `pushed=False` revert, adjacent non-in-place ops + `FakeNotion` `after` guard, cross-parent/empty `replace` rejection, and `KeyboardInterrupt`/non-masking rollback.

### Repro Before vs After
Before fix:
```text
ISSUE1: 0 unrelated_exists= False last_msg= notion-update: history entry removed on revert
ISSUE2: 1 err= BLOCKED: git push origin main failed: fatal: '.../origin.git' does not appear to be a git repository ... hist_exists= True
ISSUE3: op2_after_id= blk0 deleted_b0= blk0 order= ['# H1 new', 'H1 extra', '- A bullet', 'P new', 'P extra']
ISSUE4_cross_parent: resolved without error! parent_id= blk3
ISSUE4_empty: IndexError IndexError('list index out of range')
ISSUE5: verify_readback passed even though deleted child blk4 still exists!
ISSUE6_kb: KeyboardInterrupt rolled_back= False
ISSUE6_mask: masked by RuntimeError rollback boom
ISSUE7: push_count= 2 c7= 0
```

After fix:
```text
ISSUE1_AFTER: dirty_code= 1 dirty_err= BLOCKED: git working tree is dirty — refusing to revert | unrelated_code= 1 unrelated_exists= True unrelated_err= BLOCKED: git commits since update (8762c486e907..HEAD) do not match recorded update commits — refusing to revert
ISSUE2_AFTER: code= 0 out= REVERT DONE (Notion restored; git reset) hist_exists= False
ISSUE3_AFTER: order= ['# H1 new', 'H1 extra', 'P new', 'P extra', '- A bullet'] fake_unknown_after= NotFound(missing)
ISSUE4_cross_AFTER: SystemExit(1)
ISSUE4_empty_AFTER: SystemExit(1)
ISSUE5_AFTER: SystemExit(1)
ISSUE6_kb_AFTER: KeyboardInterrupt rolled_back= True
ISSUE6_mask_AFTER: code= 1 err_lines= ['BLOCKED: root verify error', 'WARNING: rollback from .../2.3-20261204-183218.json failed: rollback boom']
ISSUE7_AFTER: push_count= 1 c7= 0
```

### Verification
Ran `rtk bypass python3 -m pytest global/bin/tests/test-notion-update-page.py -q` after final edits (bypassed `rtk` because `rtk` rewrote `python3 -m pytest` to `pytest` which failed to spawn):
```text
........................                                                 [100%]
24 passed in 14.39s
```

### Open / Risks
- Live Notion API calls (`2022-06-28`) were not run; all Notion checks used `FakeNotion`. Because a git-tracked history file cannot contain the SHA of its own commit, `cmd_update`/`cmd_create` record the update/baseline commit SHAs in `git_commits` and commit the history file as `HEAD`, and `cmd_revert` validates `commits[:-1] == recorded` plus `HEAD` touching only the history file with a `notion-update:` message.
