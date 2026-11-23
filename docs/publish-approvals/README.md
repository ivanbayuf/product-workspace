# publish-approvals/

One file per publication approval, created by:

```bash
python3 tools/publish/notion_publish.py approve \
  --preview <preview-file> --approved-by ivan [--acknowledge-unsupported]
```

Each approval is:

- **single-use** — consumed by the `publish` attempt (a failed write also burns it,
  so every retry requires a new approval);
- **bound to one exact plan** — artifact path, git commit SHA, blob SHA, content
  SHA-256, operation, mode, destination page, and the full plan hash of the
  dry-run preview. Any change on either side invalidates it;
- **valid only from Ivan** — the tool rejects any other `--approved-by` value.

Files here are the audit trail of who approved what, when. Commit them together
with the updated `docs/publish-ledger.json` after a verified publication.
