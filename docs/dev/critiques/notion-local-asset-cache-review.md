# Notion Asset Cache Re-Review

**Verdict: No blocking bugs found.** The asset cache implementation in `global/bin/notion-local-sync` safely reuses valid attachments across finished runs and fails closed on corrupt state, version/hash mismatches, symlinks, and oversized files.

## Verification Checklist

- **Reuse from completed, partial, and failed runs:** `main()` loads `asset_versions` only when `status.json` has a truthy `finished_at` and `result in ('complete', 'partial', 'failed')`. Runs interrupted mid-flight (`result == 'running'` without `finished_at`) are ignored. Attachments downloaded before an error or unhandled exception are recorded in `status['asset_versions']` (written in both the normal finish path and the top-level `except Exception` handler), while failed downloads are omitted so they retry on the next run.
- **Malformed status:** Corrupt JSON, invalid UTF-8, non-dict top-level values, non-dict `asset_versions`, and malformed per-block entries are caught or rejected by type/schema checks (`isinstance(..., dict)`, strict regex `assets/<uuid>.<ext>`), falling back cleanly to a fresh download.
- **Block version:** `reusable_asset()` requires a truthy `last_edited_time` on the block and an exact match against `entry.get('last_edited')`. If an attachment block is edited or its file extension changes, the cache misses, downloads the new file, and flags the old file under `stale_files_present`.
- **File hash:** `reusable_asset()` computes `hashlib.sha256` over the on-disk file and requires an exact match against `entry.get('sha256')` before reusing.
- **Symlinks:** `reusable_asset()` rejects symlinks on both `assets/` (`path.parent.is_symlink()`) and the target asset (`path.is_symlink()`), and requires `path.is_file()` (excluding FIFOs, sockets, and directories). `download_attachment()` refuses if `assets/` is a symlink and uses `mkstemp` + `os.replace` so any file-level symlink planted after the check is atomically replaced rather than followed.
- **Resource limits:** `reusable_asset()` checks `path.stat().st_size > MAX_ATTACHMENT_BYTES` (20 MiB) before calling `path.read_bytes()`, preventing memory exhaustion from oversized local files. `download_attachment()` enforces `--max-filesize`, `--max-time 60`, and a post-download size check before `os.replace`.

## Non-Blocking Observations

- **Test coverage gaps:** `global/bin/tests/test-notion-local-sync.py` unit-tests `reusable_asset()` directly, but lacks an end-to-end `main()` test covering multi-run reuse after `partial`/`failed` runs, symlink rejection, oversized file rejection, and malformed `status.json` recovery.
- **No cumulative cache budget:** Downloads and hashes are bounded per attachment (20 MiB) and by page count (`MAX_TOTAL_PAGES = 300`), with no aggregate byte or attachment count cap across a single run.
- **Duplicate synced blocks in one run:** If the same attachment block appears twice via `synced_block` in a single run, the second occurrence checks `previous_assets` rather than the current run's `status['asset_versions']` and re-downloads it once.

Skipped executing tests or reading unattached repo docs (`AGENTS.md`, `docs/logs/NOTION-LOCAL-011.md`) per tool restrictions; main residual risk is untested end-to-end reuse/symlink recovery paths in `test-notion-local-sync.py`.
