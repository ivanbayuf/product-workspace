Fix round for PIPE-011 — read docs/dev/PIPE-011-review.md first (all findings valid). Six fixes to global/bin/notion-update-page + the test file, nothing else:

1. HIGH: CREATE must refuse a page that already exists in Notion even when unregistered — before the POST, query Notion search (title query) and/or list the configured parent's children and compare titles; any hit under the configured parent_page_id with the same title -> refuse explicitly.

2. HIGH: CREATE publish must use the SIGNED ARTIFACT's parent_page_id and title, not current config — refuse if current config values differ from the artifact's. And for UPDATES with --plan-file: apply the artifact's resolved ops VERBATIM (no re-resolution); re-validate only structurally (blocks still exist, consecutive) and refuse on any difference. Applied must equal signed, always.

3. HIGH: wrap the ENTIRE create write path (POST + every PATCH) so that ANY failure after the page id is captured archives the created page — never leave a partial page. Same for read-back mismatch on create.

4. MEDIUM: check what md_to_block does with fenced code lines (backtick fences). If they become paragraphs, that is the silent degradation the brief forbids: make BOTH create and update REFUSE a draft containing fenced code lines with an explicit message (fenced code unsupported in v1; inline code is fine); keep both paths consistent; add a test.

5. MEDIUM test fixes: the "different plan" test must change a resolved op (draft_lines/content), not just changelog_entry; add tests for: unregistered existing-page duplicate refusal; mismatched principal refusal (allowed_signers for another principal); create PATCH failure mid-write -> page archived, nothing left; an assertion that applied ops equal the artifact's ops.

6. RISK: ensure CREATE runs the same clean-worktree gate (git status --porcelain -> refuse) BEFORE any write so a later reset --hard can never erase unrelated edits; document that this gate bounds the reset.

Also fix the misreported count in the docs: delegate-fallback suite is 15 cases / 60 checks (not 16).

Then re-run all three suites until green: python3 -m pytest global/bin/tests/test-notion-update-page.py -q (use python3 -m pytest — the rtk pytest shim is broken in this environment), bash global/bin/tests/test-delegate-fallback.sh, python3 -m pytest global/skills/multi-model-pipeline/test_pipeline_log.py -q. bash -n and py_compile the engine. Update docs/dev/PIPE-011-summary.md (test table + limitations: fenced code refused) and append a fix-round entry to docs/logs/PIPE-011.md.

Hard rules unchanged: stay in the worktree, no /tmp, no ~/.config writes, throwaway test keys only, no live Notion, no network in tests, only the two deliverable files + docs change, NO commits. Finish with ===END===.
