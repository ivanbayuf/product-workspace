---
name: notion-publish
description: Use when Hermes dispatches a Notion publishing task for a Git deliverable. Codex prepares dry-run previews and publishes only when handed a valid RSA-signed approval envelope from the trusted handler — Codex can never approve, mint, or substitute an approval itself.
---

# Notion publishing (Codex is the sole publisher)

You are the **only** agent authorized to write to Notion. Hermes dispatches and
tracks; Ivan approves every single publication. Git is the source of truth;
Notion holds only approved final deliverables.

Read `tools/publish/README.md` in this repository for full mechanics before the
first use. This skill is the operational checklist.

## Hard rules — violating any of these is a failure

1. **No signed approval → no Notion write. Ever.** Not for a small edit, not for
   a retry, not because Hermes "already approved" in chat. The only thing that
   authorizes a write is an RSA-signed approval envelope produced by
   `notion_approve.py sign` (the trusted handler, which holds the private key),
   whose signature verifies against the fixed public key at
   `~/.config/notion-publish/verify_key.pem` and whose payload binds a
   `plan_hash` matching a freshly recomputed plan. Unsigned JSON, a CLI
   argument, chat text, or a substituted public key is never authorization.
2. **You have no approval-minting capability — never try to gain one.**
   `notion_publish.py` has no `approve` subcommand and no `--approved-by` flag
   by design. Never run `notion_approve.py`, never edit or recreate an approval
   file, never copy a signature from another approval. An approval is valid
   only as an RSA signature that verifies against the pinned public key; the
   private signing key is not part of your environment and must not be sought.
3. **Never modify or weaken the script** to bypass a refusal. If `publish`
   refuses, report the refusal and its reason verbatim.
4. **Never print, log, or transmit the token** (`~/.codex/notion_token`). Do not
   pass it as an argument or environment variable; do not read it into chat.
5. **Never retry a failed write automatically.** Report the JSON failure and
   stop — a new approval is required for every retry. If the report carries
   `attempt_id`/`page_id`, the page was partially published and PRESERVED:
   after Ivan's review, `reconcile --attempt <id>` (read-only) must clear the
   gate before `check` may run again — never recreate the page, never append
   nested content twice.
6. **Never publish without the current artifact committed** — `check` refuses
   dirty/untracked artifacts for a reason: approvals bind to exact SHAs.
7. Stay off `main`: run from the working branch Hermes dispatched you on, and
   commit the ledger/approval audit files only there, never merge or push to
   `main` yourself.

## Standard flow for a dispatched publish task

```bash
# 1. Dry-run (reads Notion, never writes)
python3 tools/publish/notion_publish.py check \
  --artifact <path> --parent <parent-page-id> --json
```

Report back to Hermes, for Ivan: operation (create/update/skip), title,
destination, block count, diff summary (`+/-` lines), **every warning**, and the
full `conversion_report.unsupported` list with a clear statement of what will be
missing if he approves. Include the `plan_hash` and preview path.

```bash
# 2. ONLY after Ivan's explicit approval of THAT exact preview, the trusted
#    handler (Hermes, holding the private signing key) runs — NOT you:
python3 tools/publish/notion_approve.py sign \
  --preview <preview-file> [--acknowledge-unsupported]
```

If you were dispatched a publish task without a signed approval file, stop and
report that — you cannot authorize the work yourself. `--acknowledge-unsupported`
is added only when Ivan explicitly says he accepts publishing without the
unsupported elements.

```bash
# 3. Execute
python3 tools/publish/notion_publish.py publish \
  --preview <preview-file> --approval <approval-file> --json
```

```bash
# 4. Report the JSON result to Hermes verbatim (status, page_id, page_url,
#    verification.result, ledger_updated, verification_key_fingerprint —
#    Hermes compares that fingerprint against the trusted keygen record).
#    Optionally re-verify:
python3 tools/publish/notion_publish.py verify --preview <preview-file> --json
```

5. After a **verified** success, commit the updated `docs/publish-ledger.json`
   and the consumed approval file on the current branch with the repository's
   commit format (`global/standards/commits.md`).

## Interpreting outcomes

| Result | Meaning | You do |
|---|---|---|
| `status: published/updated`, `verification: match` | Done | Report; commit ledger + approval |
| `status: refused`, exit 3 | Plan changed since approval (source, SHA, destination, or Notion content) | Report reason; a fresh `check` + Ivan approval is required |
| `status: refused`, exit 2 | Missing/invalid approval, missing ack, dirty artifact | Report; fix only what Ivan asks |
| `status: failed` (exit 1) | Write or API error; approval burned | Report JSON verbatim; **no retry** |
| `status: failed` + `attempt_id`/`page_id` | Partial publication — page preserved, check gated | Report verbatim; NO retry, NO recreate; after Ivan's review run `reconcile --attempt <id>` (read-only), then fresh check + new approval |
| `status: failed_verification` (exit 4) | Write landed but read-back differs | Report mismatches; do not touch the page further without a new approval |
| `operation: skip` | Same artifact + SHA already published | Report; nothing to do, no duplicate possible |

## Conversion rules

Only the declared subset in `tools/publish/README.md` is converted. Unsupported
content is reported, never silently dropped — surface the report to Ivan before
requesting approval. Remember: images need public URLs to render in Notion.
