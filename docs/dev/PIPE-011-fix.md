I'll start by reading the brief and the task log.
Now I'll implement the engine changes.
Now the test file.
## Files changed

- `global/bin/notion-update-page` — plan artifacts (`--plan-out`/`--plan-file`, canonical `plan_sha256`), Orca Ed25519 SSHSIG approval (namespace, 24h expiry, replay, exit 5), CREATE mode, env writer key, token-file override + mode-600 enforcement, docstring; formatting functions untouched.
- `global/bin/tests/test-notion-update-page.py` — new 18-test offline suite (fake Notion, throwaway git+bare origin, throwaway ssh keys, all under `.scratch/`).
- `docs/dev/PIPE-011-summary.md` — change notes, test table, design notes, limitations.
- `docs/logs/PIPE-011.md` — appended implementation/test entry.

## Verification

- `python3 -m pytest global/bin/tests/test-notion-update-page.py -q` → **18 passed**.
- `bash global/bin/tests/test-delegate-fallback.sh` → **60 checks passed, 16/16 cases**.
- `python3 -m pytest global/skills/multi-model-pipeline/test_pipeline_log.py -q` → **11 passed**.
- `python3 -m py_compile global/bin/notion-update-page` → ok.
- Confirmed no diff inside `rt_md` / `md_inline` / `md_to_block` / `block_md` / `table_md` / `keep_old_style` / `get_children` / `fetch_page`.

## Left open

- Create refuses a key with a recorded `page_id`; no Notion title search, so a page created outside this tool without a recorded id would not be detected.
- Real Notion may require table children at creation time; the brief’s childless POST + PATCH-rows flow is only exercised against the offline fake.
- Fenced code blocks remain paragraph blocks (existing pipeline behaviour; `md_to_block` was not changed).
- No commits were made.
