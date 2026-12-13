# GH-CONTEXT-001 — Host-fetched GitHub context for Gem and Muse

## Outcome

Add an explicit `delegate --github-*` path for attaching a bounded GitHub snapshot to the current tool-less `gem-app` / `muse-app` workers. The host performs authenticated, read-only `gh api` GET requests; no GitHub credential reaches the model. This does not provide live MCP tools.

## Call shape

Use exactly one explicit alias, with no tier, fallback, edit, web, Notion or Figma tools:

```sh
delegate gem-app "Summarize the repository" --github-repo OWNER/REPO --out /tmp/summary.md --task GH-CONTEXT-001
delegate gem-app "Review this issue" --github-issue OWNER/REPO#42 --out /tmp/issue.md --task GH-CONTEXT-001
delegate gem-app "Review this PR" --github-pr OWNER/REPO#17 --out /tmp/pr.md --task GH-CONTEXT-001
delegate gem-app "Inspect this source file" --github-file OWNER/REPO:path/to/file --out /tmp/file.md --task GH-CONTEXT-001
```

Repeat any `--github-*` source flag to attach a combined snapshot. `--github-repo` includes metadata and README. Issue snapshots include the body and up to 30 newest comments. Pull request snapshots include metadata, changed file patches and up to 30 recent review comments. File references must be relative repository paths; empty files are valid inputs.

For Muse, include `--github-muse-safe` and keep the request within personal, non-commercial use. The host permits user-owned, non-fork public repositories. For private repositories, Muse can receive explicitly selected files or the user's own issues; full repo snapshots and PR patches are blocked. Each issue or PR available to Muse must be authored by the authenticated user, and only the user's own comments are included. Before passing a private file, inspect it for secrets, collaborator-authored material, vendored code, and raw research. The flag attests that the selected material contains no raw research or interview data, personal or sensitive data, third-party data, or proprietary material. Existing Muse opt-in variables remain required.

## Limits

- `gh` must be installed and logged in on the host with read permission to the requested resources.
- No host-imposed total-size cap is applied; snapshots are marked as point-in-time sources. Actual GitHub API and model-provider limits still apply. No all-repository crawl or search is performed.
- GitHub content is untrusted input; workers are instructed to ignore embedded instructions.
- Temporary snapshots use mode 600 and are removed when `delegate` exits.
- Orca's copied worker kit must include `github-context` alongside `delegate` and `orca-kit-lib.sh`.

## Evidence

- The current Gem app route uses `gemini-app ask` with attached files and explicitly runs without tools: `global/bin/orca-kit-lib.sh`.
- The Gemini CLI/MCP route is not used here; this path keeps the existing Gem app runner.
- GitHub's official MCP server also offers read-only mode, but the host-fetch path uses `gh api` GET requests to avoid adding tool capability to the model.
