### Files changed

- [global/bin/notion-update-page](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/bin/notion-update-page): restored from `origin/main` and applied the 5 requested fixes: guarded `md_inline` link regex match ([L189-L194](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/bin/notion-update-page#L189-L194)), checked missing `--from-draft` tip in `cmd_update` ([L800-L801](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/bin/notion-update-page#L800-L801)) and `cmd_create` ([L1086-L1087](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/bin/notion-update-page#L1086-L1087)), skipped `draft_txt` presence check for `delete` ops in `verify_readback` ([L742-L757](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/bin/notion-update-page#L742-L757)), chunked `rollback_notion` backup restores in groups of 100 ([L723-L733](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/bin/notion-update-page#L723-L733)), used `op.get("old_ids", [])` in `apply_notion` ([L710](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/bin/notion-update-page#L710)), and moved `apply_notion` inside `cmd_update`'s `BaseException` rollback `try` with stderr warning on rollback failure ([L828-L837](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/bin/notion-update-page#L828-L837)).
- [global/bin/tests/test-notion-update-page.py](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/bin/tests/test-notion-update-page.py): restored from `origin/main` and added 5 unit tests covering each fix offline via `FakeNotion` ([L682-L775](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/bin/tests/test-notion-update-page.py#L682-L775)).

### Verification

Ran `python3 -m pytest global/bin/tests/test-notion-update-page.py -q` (via `rtk bypass`, since the `rtk` hook fails on `pytest` with `No such file or directory`):

```text
..................                                                       [100%]
18 passed in 8.83s
```

### Open / skipped

Skipped `cmd_revert`, `replace`/`insert_after` positioning, and the later `commit_and_push` rollback block in `cmd_update` per scope; no live Notion API calls were run, and `FakeNotion` does not validate real Notion payload limits beyond chunking.
