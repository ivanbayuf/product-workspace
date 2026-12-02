Now I have the full picture. Let me make the engine edits.
**Files changed**
- `global/bin/notion-update-page` — duplicate page refusal via parent child-page listing; CREATE uses signed `parent_page_id`/`title` and refuses config drift; resolved ops applied verbatim with structural-only re-validation; full CREATE write path archives on any failure; fenced code refused on create and update; clean-worktree gate before CREATE write.
- `global/bin/tests/test-notion-update-page.py` — resolved-op "different plan" test; new tests for unregistered duplicates, mid-write PATCH failure → archived, signed-destination mismatch, wrong principal, fenced-code refusal, applied==signed assertion; removed fenced block from fixtures.
- `docs/dev/PIPE-011-summary.md` — updated test table, 23-test count, delegate-fallback 15 cases / 60 checks, fenced-code refusal, signed destination, clean-gate/reset limitation.
- `docs/logs/PIPE-011.md` — appended fix-round entry; corrected delegate-fallback case count.

**Verification**
- `test-notion-update-page.py`: 23 passed.
- `test-delegate-fallback.sh`: 60 checks passed, 15 cases (ALL CASES PASS).
- `test_pipeline_log.py`: 11 passed.
- `py_compile` on the engine: ok. `bash -n` on the delegate suite: ok (the engine is Python, so `bash -n` does not apply to it).

**Left open**
- Duplicate detection is parent-scoped (lists the configured parent's children); a same-title page elsewhere in the workspace is not detected. No commits made.
