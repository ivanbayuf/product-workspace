# tools/publish — Git → Notion publishing (Codex-only publisher)

Publishes **approved final deliverables** from Git to Notion. Git remains the
canonical source of truth; Notion is the final knowledge base only — never a
research, drafting, or intermediate workspace.

## Responsibilities

| Who | Role |
|---|---|
| **Codex** | Sole Notion publisher. Runs this script, converts content, verifies, reports. |
| **Hermes / MiMo** | Dispatcher + trusted approval handler. Dispatches publish runs, mints the signed authorization via `notion_approve.py` only after Ivan's explicit chat approval, reads JSON reports and the ledger. Never touches Notion. |
| **Product / UX / UI / Developer** | Work in Git only. Never publish to Notion. |
| **Ivan** | Approves **every individual publication** — create and update alike. |

## Workflow

```bash
# 1. Dry-run: reads Notion (duplicate detection), NEVER writes.
python3 tools/publish/notion_publish.py check \
  --artifact docs/my-doc.md --parent <notion-parent-page-id> --json
#    -> writes a preview file and prints {plan_hash, preview_path, diff_summary, ...}

# 2. Ivan reviews the preview in chat and approves THAT exact plan.
#    The trusted handler (Hermes, holding the private signing key) then mints
#    ONE signed, expiring authorization for that exact plan:
python3 tools/publish/notion_approve.py sign \
  --preview <preview-file> [--acknowledge-unsupported]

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

## Approval authentication (asymmetric signatures)

Authorization is **not** a CLI argument, a prompt instruction, or an arbitrary
JSON file. `publish` only accepts an approval whose **RSA-SHA256 signature**
verifies against a pinned public key.

- **`notion_approve.py`** — the trusted approval handler, run by Hermes only
  after Ivan's explicit approval in chat. It is the *only* component that can
  mint approvals, and it requires the private signing key
  (`~/.config/notion-publish/signing_key.pem`, mode 600, **outside every
  workspace**), created once with `notion_approve.py keygen`.
- **`notion_publish.py`** — the tool Codex runs. It has **no approval
  capability at all**: no `approve` subcommand, no `--approved-by` flag. It can
  only *verify* signatures with the public key
  (`~/.config/notion-publish/verify_key.pem`, safe to read). That path is a
  **fixed constant**: key-path environment variables do not exist in the
  publisher, so the verification anchor cannot be re-pointed at run time. Every
  publish/verify report includes `verification_key_fingerprint` for comparison
  against the fingerprint recorded at keygen.
- The signed payload binds: `plan_hash`, artifact path, commit SHA, blob SHA,
  content SHA-256, operation, mode, destination, title, unsupported-content
  acknowledgement, approver identity (`ivan`), issue time and **expiry**
  (`expires_at`, default TTL 24 h).
- `publish` refuses (exit 3) on: missing file · malformed/unsigned envelope ·
  invalid base64 · signature failure (fabricated or wrong key) · tampered
  payload · plan/field mismatch · non-Ivan identity · **expired** approval ·
  previously consumed approval.
- Consumption is recorded in **three witnesses** — the envelope's `used` flag,
  the append-only `consumed-approvals.json` registry, and the ledger history —
  and is written **before** the write attempt, so a failed write burns the
  approval: every retry requires a fresh one.
- Any change to source, commit, destination, existing Notion content, or the
  proposed payload changes the plan hash and invalidates the approval.

There is no code path from `check` or `verify` to a Notion write, and no
automatic retry anywhere.

## Trust model and residual limitations (shared OS account)

- **Guaranteed mechanically (20 tests):** without the private key no *new*
  authorization can be minted; the publisher tool contains no signing path;
  fabricated, expired, mismatched and replayed approvals are rejected.
- **Key custody = approval authority.** The private key sits under the shared
  `ubuntu` account. The workspace-write sandbox blocks *writes* outside the
  workspace-write sandbox (a dispatched Codex cannot overwrite the keys), but
  **reads are not restricted** — a Codex instance that deliberately disobeys
  its written rules could read the key file and forge approvals, and manipulating
  `HOME` or editing the script when invoking the publisher would re-point the
  anchor. These are deliberate violations of the dispatch contract (they leave
  the written rules and the git diff — detectable in review), not silent flag
  flips — the casual env-var bypass found in the previous review round has been
  removed. Same-UID filesystem separation is therefore a **policy boundary, not
  a hard OS boundary**. Closing it fully requires either a separate OS user for
  the key (not introduced — needs Ivan's explicit approval) or a
  read-restricting sandbox profile for Codex.
- **Root of trust** remains Ivan's explicit approval in chat as relayed by
  Hermes: the signature proves "the key holder asserted Ivan's approval for
  this exact plan", not Ivan's literal keystroke. Compromise of Hermes equals
  compromise of the approval channel.
- Expiry relies on the VPS clock; single-use relies on files under the shared
  account (three witnesses make silent replay non-trivial, not impossible for a
  determined same-UID attacker).
- Key creation (`notion_approve.py keygen`) runs once at Phase 3 start; the
  public-key fingerprint is reported to Ivan for the record.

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

24 tests against an in-process mock Notion API and throwaway git repos — no
network, no live writes, no real token. Covered: zero-write dry-run, uncommitted
artifact refusal, missing/tampered/missing-approval refusals, full
create→verify→ledger flow, duplicate skip, approval invalidation on content
change, update-to-same-page, unsupported acknowledgement, failed-write
approval burn + no-retry, token redaction, token permission enforcement,
verify tamper detection, search adoption, plan-hash determinism — plus the
approval-authentication suite: publisher has no approve capability, signing
impossible without the private key, fabricated/unsigned approvals rejected,
wrong-key signatures rejected, payload tampering rejected, expired approvals
rejected, replay blocked via the consumed-approvals registry even when the
envelope flag is reset — plus trust-anchor tests: public-key substitution
via environment override is refused, the publisher source contains no key-path
overrides, publish/verify reports carry `verification_key_fingerprint`, and a
documentation test pins SKILL.md/README to the enforced behavior.
