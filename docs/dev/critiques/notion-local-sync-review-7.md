# Code Review: `notion-local-sync` (NOTION-LOCAL-007)

## Verdict

No blocking security vulnerabilities or silent data loss issues found. Every unexported block, property, attachment, mention cap, stale file, and API error degrades `status['complete']` to `false` and exits non-zero (`1` for errors, `2` for limitations). There is one missing unit test for `--follow-mentioned-children` and three minor status-reporting edge cases worth tightening.

## Findings by Area

### 1. Mention-Child Opt-In Propagation (`--follow-mentioned-children`)
- **Propagation logic is sound:** `page(..., mentioned=mentioned)` passes `mentioned=True` through `children_to_visit` to both `child_page` descendants and `child_database` rows. Because `page_mentions` routes discoveries to `nested_mentions` whenever `mentioned` is `True`, mentions found inside a mentioned page or its followed descendants remain bounded to one hop and are reported as `nested_mention_not_followed` rather than expanding mention depth.
- **Non-blocking — Missing test coverage (`global/bin/tests/test-notion-local-sync.py`):** None of the 14 tests exercise `--follow-mentioned-children` or `mentioned_page_child_not_followed`. Add one test covering both default skip/limitation behavior and opt-in descendant traversal (including 1-hop mention bounding on those descendants).
- **Non-blocking — False `partial` status on overlapping references (`global/bin/notion-local-sync`, `blocks()`):** Without `--follow-mentioned-children`, encountering a `child_page` or `child_database` on a mentioned page appends `mentioned_page_child_not_followed` immediately using raw `b['id']`. Unlike `nested_mention_not_followed` (which subtracts `visited` at the end), if that child is also a configured root or a direct 1-hop mention, it gets exported yet still marks the snapshot `partial` (exit `2`). Collecting unfollowed child IDs in a set and emitting `sorted(unfollowed - visited - visited_databases)` after traversal avoids false limitations.
- **Non-blocking — Stale `status['scope']` description (`main()`):** `status['scope']` hardcodes `'configured roots and child pages, plus one-hop page mentions; comments and ordinary links are not fetched'` even when `--follow-mentioned-children` is set.

### 2. Bounded Scope
- **Bounds enforced:** `MAX_TOTAL_PAGES = 300` is checked before adding any page to `visited`, `MAX_MENTION_PAGES = 200` caps the 1-hop mention loop, `active_blocks` detects cyclic `synced_block` references, `visited_databases` prevents duplicate database exports, and failed page IDs stay in `visited` without an entry in `status['pages']` so subsequent references raise `'Page previously failed in this sync'` instead of silently succeeding.
- **Non-blocking — Limit escalation on mentioned descendants:** Hitting `MAX_MENTION_PAGES` or hitting `MAX_TOTAL_PAGES` on a 1-hop mentioned page records a limitation (`result: 'partial'`, exit `2`). With `--follow-mentioned-children`, hitting `MAX_TOTAL_PAGES` on a descendant `child_page` or `database_row` is caught by the hard-error handler (`status['errors']`), failing the entire run (`result: 'failed'`, exit `1`) even if all configured roots succeeded.

### 3. Attachment Handling
- **Security and integrity verified:** `download_attachment` restricts URLs to `https` on `NOTION_FILE_HOSTS` without credentials or non-443 ports, strips control characters, passes the URL via `curl --config -` on stdin rather than argv, disables redirects (`--write-out '%{http_code}'` requiring `'200'`), enforces `MAX_ATTACHMENT_BYTES` (20 MiB), rejects symlinked `assets/` directories, sanitizes extensions to `\.[a-z0-9]{1,8}` (falling back to `.bin`), and atomically replaces `assets/<norm_id>.<ext>` with `0600` permissions.
- **Loud degradation on failures:** External attachments (`type != 'file'`) emit `[<kind> unavailable]` and log `attachment_not_downloaded` in `status['limitations']` (exit `2`); failed Notion-hosted file downloads emit `[<kind> unavailable]` and log `attachment_not_downloaded` in `status['errors']` (exit `1`).

### 4. Failure Status & Data Integrity
- **Atomic status and exit codes:** `status.json` is written atomically at start (`result: 'running'`), on normal completion (`complete` -> `0`, `partial` -> `2`, `failed` -> `1`), and on uncaught exceptions (`result: 'failed'`, `unexpected_sync_failure`). Multi-column layouts (`column_list` / `column`) still recurse via `if b.get('has_children'):` even when the container block itself is logged as unrepresented, preventing silent loss of nested column content.
- **Pre-lock startup failures:** Config, token, git-worktree, and `.lock` errors raise before `status.json` is initialized, leaving any prior `status.json` untouched on disk while exiting `1` on stderr.

Skipped / not checked: `AGENTS.md`, `global/process/dev.md`, `docs/logs/NOTION-LOCAL-007.md`, and `notion-local-sync.md` were not included in the prompt inputs and could not be opened in this tool-disabled environment. Risk: if Notion serves `file.notion.so` attachments via a `302` redirect or regional S3 host outside `NOTION_FILE_HOSTS`, attachment downloads will fail loudly with exit `1` rather than following the redirect.
