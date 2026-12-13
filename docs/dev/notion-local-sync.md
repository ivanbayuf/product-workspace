# Notion local sync

Notion remains canonical. `notion-local-sync` creates a private, read-only local copy; it never writes to Notion. Each machine runs it independently using its own Notion access. The existing daily Git mirror is separate.

```sh
notion-local-sync --project-config /path/to/.notion-update.json --output /private/path/notion-local/PROJECT --follow-mentioned-children --wait 120
notion-local-files --output /private/path/notion-local/PROJECT --wait 120 PAGE_ID
```

The selector copies requested files into a private task folder while holding the sync lock, then prints one absolute path per requested page. It refuses stale, incomplete, failed, missing or unlisted files. These task folders contain private content and need an agreed retention policy. Add `--asset BLOCK_ID` or `--database DATABASE_ID` to select listed attachments or database indexes and schemas. Use `--allow-partial` only after checking the manifest, establishing that inputs cover the task, and reporting the gaps; errors and stale timestamps still block selection. Pass the selected files individually to a worker with `--in`; apply the Muse data and personal-use rules before selecting its inputs. The orchestrator must select the relevant pages and assets, account for linked material, and report what the worker received. The status manifest, not the directory listing, defines the current snapshot. Those task copies remain stable while scheduled refreshes continue.

The sync fetches configured root page IDs, child pages, and one-hop page mentions. `--follow-mentioned-children` also includes their descendants, subject to the 300-page cap; second-hop mentions are reported. It paginates child blocks and database rows, writes a page per file, database indexes and schemas, and downloads Notion-hosted attachments from allowed hosts into private `assets/` (20 MiB per file). External attachments, unsupported blocks and properties, missing pages and traversal limits are reported in `status.json`. Private content stays outside Git, and output files are mode 0600 inside a mode 0700 folder. Old files are retained and flagged, never silently treated as current. Comments and ordinary links are outside scope.

Exit 0 means no detected limitations or errors, 1 means failure, and 2 means detected limitations. A complete status is not proof that inaccessible or undiscovered pages do not exist. Changes to Notion while a refresh runs can produce a mixed snapshot; the final edit list must still be checked against live Notion before the user says “push”.

**Refresh cost:** every run checks the live tree. It avoids rewriting an unchanged page and reuses a previously downloaded attachment only when its Notion block timestamp and local SHA-256 match a successfully saved asset in a completed prior run. It is not yet an incremental Notion fetch. Page timestamps alone are not yet proven sufficient to detect nested changes, so do not assume a refresh finishes within one minute. Concurrent runs are refused by a lock; the status says `running` while a refresh is in progress. If a run fails, a later task must refresh again, not use an older manifest.

## Scheduling after deployment

Configure each machine with a private token file. `NOTION_TOKEN` is used if present; otherwise `NOTION_UPDATE_TOKEN_FILE` overrides the config's `token_file` (relative paths resolve against the project config). Cron has a minimal environment, so an interactive shell's `NOTION_TOKEN` is not sufficient. Do not place secrets in cron entries or Git. Orca's existing project config token path was missing in testing; its scheduled credential path must be configured locally.

A conservative starting cron interval is every 15 minutes (replace paths with actual absolute paths):

```cron
*/15 * * * * /absolute/path/global/bin/notion-local-sync --project-config /absolute/path/.notion-update.json --output /private/path/notion-local/PROJECT --follow-mentioned-children >> /private/path/notion-local-sync.log 2>&1
```

The cron example is not installed by this change. Protect and rotate its log; do not place it in Git. Before installing a schedule, verify duration and API usage on each machine: if a full run routinely takes longer than the interval, choose a longer interval or complete and validate incremental fetching first. An immediate refresh still runs before work and after an approved Notion push. After push, a failed refresh does not undo the successful Notion write; report it and retry before using the local copy.
