# PIPE-011 lean live test — runbook (lean flow: preview → Go → publish; no signing)

Target: the EXISTING throwaway Notion test page ("Notion Publishing Smoke Test", created by
Hermes's earlier engine-A smoke run; its git artifact lives on origin/hermes/notion-publishing
as docs/notion-publish-test.md). Zero production pages touched.

## What Ivan does once (Mac, ~2 min)

1. Mac Notion token: put the internal-integration token Ivan wants Orca to use in a mode-600 file,
   e.g. `~/.config/notion/notion-token` (must be shared with the throwaway page + its parent in
   Notion). The engine reads it via `NOTION_UPDATE_TOKEN_FILE=$HOME/.config/notion/notion-token`.
   The token never enters git, chat, or command lines.
2. Fill PAGE_ID below with the throwaway page's Notion page id (from Hermes's ledger/Notion URL)
   and PARENT_ID with its parent page id.

## One-time artifacts (in ~/code/smoke-test, committed on a draft branch — Ivan approves)

```bash
cd ~/code/smoke-test
git checkout -b draft/smoke-test-pipe011
mkdir -p docs/define
cp ~/shared-updater-wt/docs/dev/PIPE-011-live-test/smoke-test-draft.md docs/define/smoke-test.md
git add docs/define/smoke-test.md && git commit -m "PIPE-011 live-test draft"
DRAFT_TIP=$(git rev-parse HEAD)
git push -u origin draft/smoke-test-pipe011   # or keep local; engine accepts local draft branch
```

`.notion-update.json` (repo root; this file is committed in step 2's commit or a follow-up):

```json
{
  "branch": "main",
  "token_file": "~/.config/notion/notion-token",
  "backup_dir": "~/.config/notion/backups",
  "history_file": "docs/define/update-history.json",

  "pages": [
    { "key": "smoke-test", "title": "Notion Publishing Smoke Test",
      "page_id": "PAGE_ID", "md_path": "docs/define/smoke-test.md",
      "baseline_last_edited": "FILL_FROM_NOTION", "baseline_hash": "FILL_BY_FIRST_DRY_RUN? see note",
      "changelog_toggle_id": null }
  ]
}
```

NOTE: baseline_last_edited/baseline_hash must match the page's CURRENT Notion state. Easiest:
run the updater once with `--dry-run` — if the baseline mismatches it prints the live values
in its refusal; put them in and re-run. (Or copy from Notion's page "last edited" timestamp;
the hash is computed by the tool.)

## The controlled run (every step stops for Ivan's eyes)

```bash
cd ~/code/smoke-test
export NOTION_UPDATE_TOKEN_FILE=~/.config/notion/notion-token
ENGINE=~/shared-updater-wt/global/bin/notion-update-page   # until merged: run from the branch worktree

# 1. DRY-RUN — reads Notion, writes NOTHING to Notion; shows the exact before/after
$ENGINE --project . --page smoke-test --from-draft draft/smoke-test-pipe011 \
  "publish $DRAFT_TIP smoke test update" --dry-run

#    -> Ivan reads the concise PREVIEW; nothing is written.

# 2. PUBLISH — after "Go": same request with --yes. Backup + read-back + auto-rollback:
$ENGINE --project . --page smoke-test --from-draft draft/smoke-test-pipe011 \
  "publish $DRAFT_TIP smoke test update" --yes

# 3. Verify: Notion page shows the update; git has the baseline-refresh commit.
```

Rollback if anything looks wrong: `$ENGINE --project . revert --dry-run` then without --dry-run
(restores Notion from the backup and adds a git revert commit).

## Safety rails already in the engine for this run

- draft-tip hash gate: publish refuses if the draft branch moved after review
- staleness gate: refuses if Notion changed since baseline or git is dirty
- one Go gate: dry-run preview → "Ready to publish? Go?" → --yes
- backup before write; read-back verify; auto-rollback; page preserved on failure
