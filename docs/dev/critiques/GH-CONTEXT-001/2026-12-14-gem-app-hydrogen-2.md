## Issues

- **[FOLLOW-UP]** · Single-page last-page fetch can return fewer than 30 recent issue comments near a 100-comment boundary · `comment_page = max(1, (comment_count - 1) // 100 + 1)` and `comments = gh_api(f"repos/{repo}/issues/{number}/comments?per_page=100&page={comment_page}")` (`global/bin/github-context`, lines 125–127) · While this fixes the broken `sort`/`direction` query and returns the newest comments on the final page, an issue with 101–129 comments (or an issue under `muse-app` where the user's own comments fall on the previous page) will return fewer than 30 comments—or none—because `comment_page - 1` is never fetched · If `len(comments) < 30` (after filtering) and `comment_page > 1`, fetch `comment_page - 1` and prepend its entries before slicing `[-30:]`.

## Keep (max 3)

- Both prior `[BLOCKING]` issues are resolved: `--github-file` now guards non-dict directory responses with `isinstance(result, dict)` before calling `.get()`, and issue comments now fetch the last page (`per_page=100`) and slice `[-30:]` instead of passing unsupported `sort`/`direction` parameters.
- Dynamic fence sizing in `untrusted_block()` (`max(3, longest + 1)`) cleanly prevents embedded triple-backtick runs in READMEs, comments, patches, and files from breaking out of Markdown code blocks.
- Adding `data.get("fork") is True` to `muse_repo_guard()` closes the public-fork loophole so `muse-app` only receives non-fork public repositories owned by the authenticated user.

## Confidence
High confidence based on full inspection of `GH-CONTEXT-001.diff`, `docs/dev/GH-CONTEXT-001.md`, `global/bin/github-context`, and the prior critique; could not inspect unattached repo files (`AGENTS.md`, `global/process/dev.md`, `global/bin/orca-kit-lib.sh`) or execute live `gh` API calls.
VERDICT: pass
