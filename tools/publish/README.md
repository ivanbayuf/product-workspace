# tools/publish — Git → Notion publishing (Codex-only publisher)

Publishes **approved final deliverables** from Git to Notion. Git remains the
canonical source of truth; Notion is the final knowledge base only — never a
research, drafting, or intermediate workspace.

## Responsibilities

| Who | Role |
|---|---|
| **Codex** | Sole Notion publisher. Runs this script, converts content, verifies, reports. |
| **Hermes / MiMo** | Dispatcher + tracker only. Dispatches publish runs, records Ivan's approval, reads JSON reports and the ledger. Never touches Notion. |
| **Product / UX / UI / Developer** | Work in Git only. Never publish to Notion. |
| **Ivan** | Approves **every individual publication** — create and update alike. |

## Workflow

```bash
# 1. Dry-run: reads Notion (duplicate detection), NEVER writes.
python3 tools/publish/notion_publish.py check \
  --artifact docs/my-doc.md --parent <notion-parent-page-id> --json
#    -> writes a preview file and prints {plan_hash, preview_path, diff_summary, ...}

# 2. Ivan reviews the preview in chat and approves THAT exact plan.
python3 tools/publish/notion_publish.py approve \
  --preview <preview-file> --approved-by ivan [--acknowledge-unsupported]

# 3. Execute the write (refuses unless the approval matches the CURRENT plan).
python3 tools/publish/notion_publish.py publish \
  --preview <preview-file> --approval <approval-file> --json

# 4. Independent read-back check (optional; publish already verifies).
python3 tools/publish/notion_publish.py verify --preview <preview-file> --json

# 5. Inspect the ledger.
python3 tools/publish/notion_publish.py ledger
```

Exit codes: `0` ok/skip · `1` execution failure · `2` validation refusal ·
`3` plan/approval mismatch · `4` verification mismatch.

## Approval enforcement (technical, not conventional)

The approval is a file in `docs/publish-approvals/` that binds, cryptographically
via SHA-256 (`plan_hash`), to everything in the dry-run plan: artifact path, git
commit SHA, blob SHA, content SHA-256, operation (`create`/`update`), mode
(`replace`/`append`), destination page id, title, the full converted block
payload, the diff against the existing Notion page, and the conversion report.

`publish` **recomputes the plan from current state** and refuses (exit 3) unless
all of the following hold:

- the approval is present, parseable, `used: false`, and `approved_by == ivan`;
- preview hash, approval hash, and freshly-recomputed hash are all identical;
- every individual field (SHA, destination, operation, content hash…) matches;
- if the plan contains unsupported elements, the approval explicitly carries
  `acknowledge_unsupported: true` (set only via the explicit flag).

Any change after approval — source, commit, destination, existing Notion content,
or proposed payload — changes the hash and invalidates the approval.

The approval is marked `used` **before** the write attempt, so a failed write
also burns it: every retry requires a fresh approval. There is no code path from
`check` or `verify` to a Notion write, and no automatic retry anywhere.

## Duplicate prevention

1. `docs/publish-ledger.json` maps artifact → Notion page id + SHA. Same
   artifact + same SHA → `operation: skip`, nothing is written.
2. New SHA for a known artifact → `operation: update` of the **same page id**.
3. Before any create, Notion is searched by title; a hit under the target parent
   switches the plan to `update` of that page instead of creating a twin.
4. Updates always read the existing page first and put a full unified diff in
   the preview; content is appended before old blocks are archived, so a
   mid-failure never loses content.
5. The ledger is written **only after a successful read-back verification**.

## Declared Markdown subset (v1.0)

**Supported:** ATX `h1`–`h3` · paragraphs (consecutive lines merged) · inline
bold / italic / strikethrough / code / links (≤3 nesting levels) · bulleted and
ordered lists (renumbered by position) with nesting depth ≤ 2 · to-do items ·
block quotes · fenced code blocks with language · horizontal rules · standalone
images with an `http(s)` URL.

**Approximate substitutions (reported, content preserved):** `h4`–`h6` → bold
paragraph · list nesting > 2 levels → flattened · code language not in Notion's
enum → `plain text` · inline image inside a paragraph → literal text · ordered
list digits → position.

**Unsupported in v1 (dropped — reported and require
`--acknowledge-unsupported`):** tables · raw HTML · images with relative/local
paths · unclosed code fences.

Nothing is ever dropped silently: every gap appears in
`conversion_report.unsupported` / `conversion_report.substitutions` in the
preview, in the `check` output, and in the `publish` report.

## Notion API limitations

- **Images cannot be uploaded.** The API only embeds URLs, so Git-hosted images
  render in Notion only if they are reachable via a **public** URL. Local or
  relative image paths are reported as unsupported (see above).
- `rich_text` content is capped at **2000 characters per element** — long
  paragraphs are split automatically (invisible to the reader).
- Children are sent in chunks of **400 blocks** per request; calls are paced
  (~0.35 s apart) to respect rate limits.
- **Search indexing can lag**, so title search is best-effort; the ledger is the
  primary duplicate guard.
- v1 does **not rename** existing Notion pages; a changed Git title is reported
  as a warning and stays Git-side.
- Page content comparison is structural (block type + text + flags), not
  byte-exact rendering.

## Security

- Token: Notion **internal integration** secret, stored only at
  `~/.codex/notion_token`, mode `600` (the tool refuses looser permissions).
  Never in Git, Hermes config/env, command arguments, logs, or chat.
- The token is never printed; any API error message is redacted before output.
- **Shared-OS caveat (accepted):** Codex and Hermes run under the same `ubuntu`
  account, so token separation is a *policy* boundary, not a hard OS boundary.
  The Notion-side page scoping (only the Knowledge Base page is shared with the
  integration) limits the blast radius regardless.
- Notion integration capabilities are Read + Insert + Update only; Delete is off.

## Tests

```bash
python3 -m pytest tools/publish/test_notion_publish.py -v
```

14 tests against an in-process mock Notion API and throwaway git repos — no
network, no live writes, no real token. Covered: zero-write dry-run, uncommitted
artifact refusal, missing/tampered/missing-approval refusals, full
create→verify→ledger flow, duplicate skip, approval invalidation on content
change, update-to-same-page, unsupported acknowledgement, failed-write
approval burn + no-retry, token redaction, token permission enforcement,
verify tamper detection, search adoption, plan-hash determinism.
