# publish-approvals/

One file per publication approval, created by the **trusted approval
handler** (Hermes, holding the private signing key) after Ivan's explicit
approval in chat:

```bash
python3 tools/publish/notion_approve.py sign \
  --preview <preview-file> [--acknowledge-unsupported]
```

Each approval file is an envelope `{payload, signature, used, consumed_at}`:
the payload is RSA-SHA256-signed, so nothing inside it can be edited without
breaking verification. The publisher (`notion_publish.py`) verifies with the
public key and has no command that can create one of these files.

Each approval is:

- **single-use** — consumed by the `publish` attempt (a failed write also burns it,
  so every retry requires a new approval);
- **bound to one exact plan** — artifact path, git commit SHA, blob SHA, content
  SHA-256, operation, mode, destination page, and the full plan hash of the
  dry-run preview. Any change on either side invalidates it;
- **time-limited** — carries a signed `expires_at` (default 24 h); expired
  approvals are rejected;
- **identity-bound** — `approved_by: ivan` is inside the signed payload, fixed
  by the handler; no CLI flag can set it.

This directory also holds `consumed-approvals.json`, the append-only registry
of used approval ids — written by `publish` **before** the Notion write, along
with the envelope's `used` flag; ledger history is checked pre-write but only
recorded after verified success. These are repository files under the shared
account: they make replay tamper-*evident* (cross-checked + git history), not
tamper-proof against a process that can edit or restore them — see the README
trust model.

Files here are the audit trail of who approved what, when. Commit them together
with the updated `docs/publish-ledger.json` after a verified publication.
