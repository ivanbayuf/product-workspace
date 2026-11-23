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
- Replay protection cross-checks three records, written at **different times**:
  **before** the Notion write, `publish` sets the envelope's `used` flag and
  appends to `consumed-approvals.json` (those two are written pre-write, so a
  failed write still burns the approval and every retry needs a fresh one); the
  **ledger history** is *checked* before the write but only *recorded* after
  successful read-back verification. Nothing claims three pre-write records.
- Any change to source, commit, destination, existing Notion content, or the
  proposed payload changes the plan hash and invalidates the approval.

There is no code path from `check` or `verify` to a Notion write, and no
automatic retry anywhere.

## Trust model and residual limitations (shared OS account)

- **Guaranteed mechanically (25 tests):** without the private key no *new*
  authorization can be minted; the publisher tool contains no signing path;
  fabricated, expired, mismatched and replayed approvals are rejected.
- **What the signature actually proves:** that the holder of the private key
  signed this exact plan payload — nothing more. It does **not** prove Ivan
  approved it in chat. The link "Ivan approves in chat → the handler signs" is
  maintained by process only: Hermes runs `notion_approve.py sign` solely after
  Ivan's explicit approval, and the key stays in Hermes's custody. Those are
  process guarantees, not cryptographic ones; they fail together if Hermes or
  the key is compromised.
- **Key custody = approval authority.** The private key sits under the shared
  `ubuntu` account. The workspace-write sandbox blocks *writes* outside the
  workspace (a dispatched Codex cannot overwrite the keys), but **reads are not
  restricted** — a Codex instance that deliberately disobeys its written rules
  could read the key file and forge approvals. These are deliberate violations
  of the dispatch contract (they leave the written rules and the git diff —
  detectable in review), not silent flag flips: the casual env-var bypasses
  found in earlier review rounds have been removed. Same-UID filesystem
  separation is therefore a **policy boundary, not a hard OS boundary**.
- **`HOME` selects the trusted key.** Key paths resolve through `Path.home()`,
  so whoever controls the `HOME` variable of a publish process controls which
  public key the publisher trusts. `verification_key_fingerprint` only helps
  *detect* such a change when compared against a **separately recorded,
  trusted** fingerprint — a fingerprint generated and compared within the same
  run proves nothing. Concrete hardening for this deployment: (1) at keygen,
  record the public-key fingerprint outside Codex's reach — in Ivan's chat
  history and in a Git-committed record, `docs/publish-approvals/trusted-key.txt`;
  (2) Hermes compares `verification_key_fingerprint` from every check/publish/
  verify report — the field is **guaranteed present** in success, refusal and
  failure reports alike (it can only be `null` if the key file itself is
  unreadable) — against that recorded value before relaying any result to Ivan,
  and **aborts if the field is missing, `null`, or different**; (3) optionally
  dispatch Codex with `HOME` pinned
  explicitly and `--sandbox workspace-write`. Full closure would need a
  dedicated OS user for the private key (e.g. `notion-signer`, key dir mode
  700) so the `ubuntu` account cannot read it even deliberately — **not
  introduced; requires Ivan's explicit approval**.
- **Replay records are mutable, not tamper-proof.** The approval envelope, the
  `consumed-approvals.json` registry, and the ledger are plain repository files
  under the shared account: anyone able to edit or restore them (including via
  `git checkout`) can roll replay protection back. The three cross-checked
  records plus git history make replay *tamper-evident* and non-trivial — not
  impossible — against a same-UID process with write access to the workspace.
  The consumed-registry path therefore has **no** environment override, and
  `check`/`publish`/`verify` always read the canonical
  `docs/publish-ledger.json`: no environment variable and no flag can redirect
  a replay-history or duplicate-prevention decision (tested). `--ledger-path`
  exists only on the read-only `ledger` display command.
- Expiry relies on the VPS clock.
- Key creation (`notion_approve.py keygen`) runs once at Phase 3 start; the
  public-key fingerprint is reported to Ivan, committed to
  `docs/publish-approvals/trusted-key.txt`, and used as the comparison anchor
  described above.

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

## Nested publishing and partial-publication recovery

Discovered the hard way (live HTTP 400) and now enforced against Notion's
documented contract:

- `POST /v1/pages` `children` items must be **flat** `blockObjectRequest`
  blocks (a nested `children` key fails validation);
- `PATCH /v1/blocks/{id}/children` allows **exactly one** nested level
  (`blockObjectWithSingleLevelOfChildrenRequest`, "up to two levels of nesting
  in a single request");
- both endpoints cap children arrays at **100 items** (`maxItems`);
- `rich_text` segments cap at **2000 characters**.

The publisher therefore creates pages with flat top-level blocks and pushes
each nested group with a follow-up `PATCH /blocks/{parent_id}/children`.
`validate_block_shape()` enforces every constraint **locally before any
network call** — and `check` runs the same validation, so a payload Notion
would reject fails the dry-run instead of burning an approval.

Every write is journaled write-ahead in `docs/publish-attempts.json`:

- the **page id is recorded the instant a create succeeds**, before any
  nested push, and survives a later append failure;
- every step (`create_page`, `append_nested_N`, `append_new`, `archive_old`)
  is recorded start/done/failed — successful operations are tracked;
- a failure leaves the attempt `failed_partial` with
  `requires_reconciliation: true`, and the failure report carries
  `attempt_id` + `page_id`.

Enforced recovery contract:

- `check` **refuses** an artifact with an unfinished attempt — no automatic
  resume, ever;
- a partially published page is **never recreated**: after reconciliation the
  artifact plans as an `update` against the preserved page id;
- `reconcile` is **read-only** — it observes the live page, compares it with
  the approved plan, and marks the attempt `reconciled` (or `no_page_found`
  when nothing was created); `--abandon` discards the gate only on Ivan's
  explicit word;
- convergence cannot duplicate nested blocks: updates append the full new set
  first and archive only the pre-append snapshot;
- every further write still requires a **new signed approval**.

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

35 tests against an in-process mock Notion API and throwaway git repos — no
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
envelope flag is reset and the registry path override is ignored — including
the case where the registry file itself is deleted and the ledger history
witness still blocks replay — plus trust-anchor tests: public-key substitution
via environment override is refused, the publisher source contains no key-path
or record-path overrides, publish/verify reports carry
`verification_key_fingerprint`, and a documentation test pins SKILL.md/README
to the enforced behavior — round 4: replay stays rejected when `--ledger-path`
is aimed at a fresh empty ledger (the flag no longer exists on publish, and the
canonical ledger history blocks it), and
`verification_key_fingerprint` is asserted present and correct across check,
refusal, plan-mismatch, and write-failure reports — round 5 (inline fidelity):
bold/italic/strikethrough/inline-code/links become real Notion annotations with
marker-free content, fenced code stays byte-raw, snake_case survives, h4 and
inline-image conversions are reported, and a marker-scan test proves no silent
inline-formatting loss anywhere in a payload — round 6 (nested publishing +
recovery): POST /pages payloads are flat per spec with nested groups pushed via
PATCH, payloads are validated locally against Notion's documented constraints
(flat children, one nested level, maxItems 100, rich_text 2000) and the mock
enforces the same rules, and the full partial-publication recovery contract is
tested: page-id preservation, step tracking, check gating, read-only reconcile,
abandon, no-page recovery, convergence as an update without recreation or
duplicate nested blocks.
