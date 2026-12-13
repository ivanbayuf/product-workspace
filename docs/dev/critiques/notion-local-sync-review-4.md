# Review: `notion-local-sync` and Test Suite

**Verdict:** Pass — no regressions, no blocking data loss issues, and no security vulnerabilities found.

## 1. Regressions
- **None found.** Core snapshot behavior, pagination (`collect`), atomic writes (`atomic` via `mkstemp` + `os.replace`), lock acquisition (`fcntl.flock`), stale-file detection (`stale_files_present` -> exit `2`), and error exit status (`1`) remain intact.
- Duplicate `child_database` blocks on a page are deduplicated via `visited_databases`, avoiding duplicate index files and redundant database queries.

## 2. Nested Rich Text Limitations
- **Handled and verified.** `rich_limitations()` recursively traverses nested lists and dicts, detecting `type == 'mention'` (with `'plain_text'`) as `mention_target_not_followed` and non-default `annotations.color` as `rich_text_formatting_not_preserved`.
- It is invoked across page `properties`, block payloads (`v`, covering `rich_text` and `caption`), and fetched `table` rows (`cells` nested list-of-lists), with unit coverage in `test_nested_mentions_and_color_are_reported`.
- **Minor edge cases (non-blocking):**
  - `node.get('annotations', {}).get('color', 'default')` will raise `AttributeError` if a payload ever contains `'annotations': None` instead of omitting the key; `(node.get('annotations') or {})` is safer.
  - Block-level `color` (e.g. `callout` or `paragraph` background colors on `v['color']`) is not checked, only rich-text `annotations.color`.
  - In `page()`, `if prop.get('type') == 'title': continue` skips the `prop.get('has_more')` check on page titles with >25 rich-text spans.

## 3. Failed Page References
- **Tracked and reported accurately.**
  - `visited` records normalized `pid` before `request('pages/' + pid)`, while `status['pages']` only records pages that complete without error. If a failed page is referenced a second time (as a `child_page`, database row, or duplicate root entry), `page()` raises `RuntimeError('Page previously failed in this sync')` rather than silently skipping it.
  - Failed database rows record `{'id': row_id, 'type': 'database_row', 'error': ...}` in `status['errors']`, emit `- <Title> (unavailable)` in `database-<id>.md`, and allow sibling rows to continue exporting.
  - Failed `synced_block` targets discard the failed source ID from `active_blocks`, emit `[Synced content unavailable]`, record `{'id': b['id'], 'type': 'synced_block', 'error': ...}`, and continue exporting the rest of the page.
  - Unsupported `link_to_page` references are explicitly marked `[Not represented: link_to_page; block <id>]` and recorded in `status['limitations']`.
- **Minor gaps (non-blocking):**
  - When a `child_page` fails during `children_to_visit`, `status['errors']` records it and the run exits `1`, but the already-written parent `.md` keeps `[Child page: Title](<id>.md)` pointing to a missing (or stale) file, unlike failed database rows which render `(unavailable)`.
  - If a `child_database` fails on `databases/<id>/query`, `visited_databases.add(ident)` runs before `collect()`, so a second reference to that same failed database is silently skipped via `continue` rather than reporting a second error.
  - `test-notion-local-sync.py` tests failed database rows and failed `synced_block` sources, but has no direct test case for a failed `child_page` or the `Page previously failed in this sync` branch.

## 4. Data Loss & Security
- **Read-only Notion access:** Only `GET` (`pages/`, `blocks/.../children`) and read-only `POST` (`databases/.../query`) are used; no write/delete endpoints exist.
- **Credential handling:** Token is passed to `curl` via stdin (`--config -`), control characters (`< 32` or `127`) are rejected before building the curl config, and curl/HTTP errors emit only exit/status codes without leaking stderr or headers.
- **Local filesystem safety:** Output paths are resolved (`root.resolve()`) and blocked if inside a git worktree or `.git` dir; directory permissions are enforced at `0o700`; files are written atomically via `mkstemp` (`0o600`) + `os.replace`; existing `.md` files are never deleted on failed/partial runs.

Skipped live Notion API calls and did not inspect external files (`AGENTS.md`, `dev.md`, `NOTION-LOCAL-004.md`) since full target files were provided inline. Risk to know: if a `child_page` fails after a prior successful sync, an older `<child_id>.md` from the previous run will remain on disk (flagged in `stale_files_present`) and still be linked from the updated parent `.md`.
