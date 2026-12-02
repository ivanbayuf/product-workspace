# PIPE-011 brief: shared Notion updater — full Orca capability (create/edit/update/publish)

You (ds-flash) extend `global/bin/notion-update-page` (already imported at 900 lines, engine B from
origin/notion-updater-v2) so the SAME engine serves Hermes (Telegram gate, unchanged UX) and Orca
(Mac, Ed25519 approval, real Notion writes from the Mac). Read the whole file first.

## Changes to global/bin/notion-update-page (the ONLY engine file)

1. **Plan artifact (approval binding).** The writer is nondeterministic, so approval must bind to a
   saved plan, not a re-run:
   - Dry-run gains `--plan-out <path>`: after building the plan, write a canonical JSON artifact:
     `{"engine":"notion-update-page-v2","kind":"plan","project":<cfg project path>,"page":<key>,
       "draft_branch":<branch>,"draft_tip":<sha>,"created_at":<iso-utc>,"resolved":<resolved ops>,
       "changelog_entry":...,"plan_sha256":<sha256 of the canonical resolved-ops JSON>}`.
     The plan_sha256 is computed over the canonical JSON of the RESOLVED ops (ids, ranges, block
     payloads) — the exact proposed changes.
   - Publish gains `--plan-file <path>`: use the saved plan instead of calling the writer again;
     re-validate the ops against the live page (blocks still exist, consecutive, ranges valid —
     reuse validate_and_resolve on the saved plan) and re-run the staleness gate. If the live page
     differs from the baseline → refuse (existing staleness gate already does this).
   - `--approval-file` REQUIRES `--plan-file` (approval binds to the plan file bytes).

2. **Orca approval: Ed25519 SSHSIG (--approval-file <sig>).**
   - Verify with: `ssh-keygen -Y verify -f <allowed_signers> -I <principal> -n ivan-publish-approval
     -s <sig>` with the plan file bytes on stdin.
   - The allowed_signers line + principal come from the project config: keys
     `orca_allowed_signers` (one line, e.g. `ivan-publish-approval ssh-ed25519 AAAA... comment`)
     and `orca_approval_principal` (default `ivan-publish-approval`).
   - FAIL CLOSED: `--approval-file` given but no `orca_allowed_signers` in config → refuse.
     Namespace is a fixed constant. Verification failure, wrong namespace, or wrong principal →
     refuse (exit 3-style, like existing die() gates; use a distinct exit code 5 for approval
     failures so callers can distinguish).
   - Expiry: refuse if the plan file's `created_at` is older than 24 hours.
   - Single use: every history entry records `plan_sha256`; before applying, refuse if any history
     entry already used the same plan_sha256 (replay protection).
   - The Hermes path (no --approval-file) is COMPLETELY UNCHANGED: same request gate
     ("publish <draft-hash> <what>"), same hash gate vs draft tip, same Telegram-sized preview.

3. **CREATE mode.** New flow, reusing the same formatting pipeline (md_to_block, md_inline,
   keep_old_style, get_children — no new serialization):
   - Trigger: request starts with `create` (e.g. `create <draft-hash> <what>`), draft tip hash gate
     identical to update (branch moved after review → refuse).
   - Page entry in `.notion-update.json` opts in with `"create": true` and adds
     `"parent_page_id"` and `"title"` (and `"md_path"`, `"key"` as usual). The page allow-list
     still gates everything — creates can only target configured pages. No baseline check (page
     does not exist yet); still refuse if the page already exists in Notion (fetch returns it).
   - Content = the WHOLE draft md file (deterministic, no writer call): convert line by line with
     md_to_block; unsupported → refuse explicitly (never silently drop). Build the page flat:
     POST /v1/pages with parent=parent_page_id, flat top-level children (≤100 per call, chunk),
     then for each top-level block needing children (table rows, nested list items, toggles —
     one nested level per PATCH call, matching Notion's documented constraint), PATCH
     /blocks/<id>/children. Record the page id immediately after the POST succeeds.
   - Read-back verify: fetch the new page, render, and compare against the expected rendering
     (block types + text) — mismatch → roll back by archiving the created page (it is brand new,
     so removing it is the safe rollback; never clear-and-rebuild another page).
   - Then: write the md file with a NOTION_BASELINE comment, register the baseline in
     `.notion-update.json` (page_id, last_edited, hash), history entry, commit + fast-forward push
     (push failure → archive the created page and reset git — nothing half-created survives).
   - Approvals for create follow the same two gates (Hermes: Telegram process gate unchanged;
     Orca: --plan-out/--plan-file/--approval-file — works the same way: dry-run first with
     --plan-out, then create publish with --plan-file + --approval-file).
   - Staleness: after the POST, Notion's last_edited_time comes from the response — use it.

4. **Writer key on the Mac.** `opencode_key()` currently reads only /etc/hermes/.env (VPS-only).
   Add an env fallback: `OPENCODE_API_KEY` env var first, then the file. Nothing else changes.
   (Orca dry-runs need a writer; publishes with --plan-file do not.)

5. **Token portability.** `load_project` gains an env override: if `NOTION_UPDATE_TOKEN_FILE` is
   set, read the token from that path instead of `cfg["token_file"]` (keep expanduser). Enforce
   mode 600 on whichever file is used (refuse looser). This keeps `.notion-update.json` byte-identical
   across VPS and Mac so the existing config-vs-origin staleness check still passes. Document in
   the docstring: both machines keep a mode-600 token file (VPS integration token and Mac token are
   per-machine; the token is a capability, not an approval anchor — no approval trust flows
   through it).

6. **Formatting: ZERO changes** to rt_md / md_inline / md_to_block / block_md / table_md /
   keep_old_style / fetch_page rendering. Both interfaces call the same code path by construction.
   Unsupported content must keep failing loudly (die), never silently degrade.

7. Docstring: add a short "Orca (Mac) flow" block: dry-run --plan-out → Ivan reviews preview →
   Ivan signs the plan file with ~/.publishing/sign-approval.sh → publish --plan-file
   --approval-file plan.sig. Note the pinned allowed_signers must be configured once in
   .notion-update.json (public key only; the private key never leaves the Mac).

## Tests: new file global/bin/tests/test-notion-update-page.py (offline pytest)

Style: load the engine via importlib (hyphen in filename), monkeypatch module attributes:
`http`, `get_children`, `fetch_page`, `fetch_page_ext`, `call_writer`, and run against a
THROWAWAY git repo + bare file:// origin (git works fully offline; push to the bare remote works).
All Notion traffic goes through your in-memory fake (count writes; zero real network; no token
file except a fixture file mode 600 in the scratch dir; NEVER touch ~/.config or real Notion).

Fixture markdown (representative page) must include: h1/h2/h3 headings, nested bulleted lists
(2 levels), a markdown table, a bold+italic mixed line, an inline-code run, a fenced code block,
and a link line. Test:
1. **Formatting fidelity:** the converted blocks match expected Notion structures — types,
   hierarchy (nested list children), table rows, annotations (bold/italic/code), link urls —
   and conversion is deterministic (two runs → identical JSON).
2. **Both interfaces equivalent:** the same plan applied via the Hermes gate (no --approval-file)
   and via the Orca gate (--plan-file + --approval-file) produces IDENTICAL block payloads
   (fake Notion state compared between two scratch runs).
3. **Dry-run writes nothing** (fake Notion write counter stays 0) and `--plan-out` writes the plan
   artifact with a stable plan_sha256.
4. **Orca publish:** sign the plan file with a THROWAWAY ed25519 key
   (`ssh-keygen -Y sign -n ivan-publish-approval`) in the scratch dir; publish with --plan-file
   + --approval-file succeeds: in-place patches applied, read-back verified, baseline registered,
   history entry with plan_sha256, git committed + pushed to the bare origin.
5. **Missing approval refused; invalid signature refused (tamper the plan file after signing);
   wrong namespace refused; reuse refused (same plan_sha256 twice); different plan refused
   (sign plan A, present plan B); expired plan (created_at 25h old) refused.**
6. **Stale:** bump the fake Notion last_edited_time → staleness refusal.
7. **Rollback:** make read-back fail (fake returns stale blocks) → Notion rolled back from
   backup (fake state equals pre-write state) and nothing committed.
8. **Create:** create flow builds the page (flat POST + PATCH children for the table and nested
   list), verifies, registers baseline, archives the page on forced verify failure.
9. `opencode_key()` prefers env OPENCODE_API_KEY, falls back to /etc/hermes/.env (test with a
   fake HOME/env — never read the real /etc file: monkeypatch the path or pass env only).
10. No --approval-file without --plan-file → refuse; --approval-file with no orca_allowed_signers
    in config → refuse.

## Hard rules

- Stay inside the worktree for EVERY command (no /tmp, no ~/.config writes; permission
  auto-reject kills the run; use ./.scratch/ and clean it). BSD date/bash; python3 stdlib only —
  NO new dependencies (no cryptography lib; ssh-keygen does the crypto).
- Never touch live Notion, never make a network call in tests, never read or copy
  ~/.publishing/ivan-publish-approval (private key). Reading ~/.publishing/ivan-publish-approval.pub
  is allowed (public) but tests must use throwaway keys.
- Do not touch: tools/publish (not on main anyway), notion-mirror, SKILL.md, models.env, SOULs,
  delegate, fallback, pipeline-log.py, any other file. Only the two deliverable files below change.
- Do NOT commit anything. Leave changes in the working tree.
- Hermes production config (VPS) is out of scope — no config file changes, no bot changes.

## Deliverables

1. Modified `global/bin/notion-update-page`.
2. New `global/bin/tests/test-notion-update-page.py` — full suite green (run it until it is).
3. `docs/dev/PIPE-011-summary.md` — what changed, test table, design notes (plan artifact format,
   approval verification details, create flow), limitations.
4. Append your entry to docs/logs/PIPE-011.md (read it first).
5. Run the repo's existing suites to prove no breakage: `bash global/bin/tests/test-delegate-fallback.sh`
   and `python3 -m pytest global/skills/multi-model-pipeline/test_pipeline_log.py -q` (report counts).
