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

For Muse, include `--github-muse-safe` and keep the request within personal, non-commercial use. The host verifies that each repository is public, is not a fork, and is owned by the authenticated GitHub user; each requested issue or PR must be authored by that user, and only the user's own comments are included. The flag attests that the chosen material contains no raw research, private, sensitive, third-party, or proprietary data. Existing Muse opt-in variables remain required.

## Limits

- `gh` must be installed and logged in on the host with read permission to the requested resources.
- Gem snapshots have no host-imposed total-size cap. Single-model Muse calls without fallbacks inline selected snapshots up to `MUSE_INLINE_MAX` (200,000 bytes by default); larger Muse inputs are rejected, never truncated. Inputs at or above 102,400 bytes also require `--timeout 900` or higher. A live synthetic 200,000-byte end-marker probe succeeded. The 500,000-byte probe exited with a CLI/provider error after 7 seconds (cause unverified); the 700,000-byte probe returned no completion marker. Full-read acceptance above 200 KB remains unverified. Provider model identity and repeatability are unverified. Snapshots are point-in-time sources; actual GitHub API and model-provider limits still apply. No all-repository crawl or search is performed.
- GitHub content is untrusted input; workers are instructed to ignore embedded instructions.
- Temporary snapshots use mode 600 and are removed when `delegate` exits.
- Orca's copied worker kit must include `github-context` alongside `delegate` and `orca-kit-lib.sh`.

## Evidence

- The current Gem app route uses `gemini-app ask` with attached files and explicitly runs without tools: `global/bin/orca-kit-lib.sh`.
- The Gemini CLI/MCP route is not used here; this path keeps the existing Gem app runner.
- GitHub's official MCP server also offers read-only mode, but the host-fetch path uses `gh api` GET requests to avoid adding tool capability to the model.
