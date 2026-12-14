# GH-WRITE-001: Host-mediated GitHub publishing for Gem and Muse

## Goal

Let `gem-app` and eligible `muse-app` runs author code changes that reach GitHub without giving either model GitHub credentials or direct Git, shell, or API tools. The publisher is a host process. Models return the patch; the controlled-edit runner validates and applies it; the host publisher commits it to a new branch and opens a Draft PR.

This removes manual code transcription and push/PR work from the orchestrator. It does not remove the host-controlled checks or Ivan's merge approval.

## Proposed flow

1. `repo-guard` confirms the bound GitHub repository and linked worktree. The operator selects the base branch, files, test, task, and model. The worktree starts at the verified remote base commit.
2. `delegate` passes only selected source files and optional read-only GitHub snapshots to `gem-app` or eligible `muse-app`. For Muse, retain `MUSE_NOT_PERSONAL`, require `MUSE_SENSITIVE_DATA != 1` and all existing per-call personal-use opt-ins, and preserve the no-third-party-data attestation. Filter GitHub snapshots to content authored by the configured personal owner before they can reach Muse; otherwise omit the snapshots or route to Gem without making a Muse call. The model returns the existing structured search/replace patch format. Every model, backup, reviewer, and test subprocess receives a minimal environment with credentials and gateway bindings removed.
3. `controlled-edit` validates the patch against the caller's file allowlist, runs the supported Node test in its isolated copy, and gets an independent cross-family review. A passing patch is applied only to the linked feature worktree.
4. A separate explicit host publish option commits only those authorized files, pushes one new `ai/<task-id>` branch with a short-lived repository-scoped GitHub App installation token, and opens a Draft PR in the same repository. The publisher has a fixed allowlist of API actions and never merges, force-pushes, changes the base branch, or modifies workflows. If push succeeds but PR creation fails, retry detects the exact branch/head/base and creates the missing Draft PR; it refuses a mismatched existing branch or PR.
5. The normal pipeline reports the Draft PR. Ivan reviews and merges it through the existing GitHub workflow.

`--edit-auto` may authorize local patch application after checks; it does not, by itself, authorize a GitHub push. An explicit publish option is required. A future `--github-pr-auto` may combine the steps when explicitly requested, but it must still stop at a Draft PR.

## GitHub credential boundary

Use a dedicated GitHub App installed only on the repositories the operator selects. The App needs repository `Contents: read/write`, `Pull requests: read/write`, and `Metadata: read`; omit Workflows, Administration, Actions, Secrets, Environments, and all organization permissions. Store the App ID, installation ID, private key path, and the user's personal GitHub owner in `~/.config/orca-kit/github-writer.env`, mode 600 and outside repositories. Fail closed if any required value is missing. The publisher mints a one-hour installation token with both a single `repositories: [<repo>]` selection and explicit `permissions: {contents: write, pull_requests: write}`. Revoke the token immediately after publishing using GitHub's installation-token revocation endpoint.

Do not use the ambient account-wide `gh auth` token as the automated publisher credential. Do not pass App IDs, installation tokens, private keys, or `GH_TOKEN` / `GITHUB_TOKEN` into any model, backup, or reviewer subprocess. Apply a minimal environment allowlist to every model, controlled-edit backup, reviewer, and test subprocess. At minimum strip `GH_TOKEN`, `GITHUB_TOKEN`, `GH_ENTERPRISE_TOKEN`, `GITHUB_ENTERPRISE_TOKEN`, `GIT_ASKPASS`, `SSH_AUTH_SOCK`, `MUSE_GATEWAY_SSH`, and `MUSE_CREDENTIALS_DIR`. The host's `git push` must set `credential.helper=` and `credential.interactive=never`, remove ambient askpass and SSH auth, and use a one-shot askpass shim that returns only the installation token. Never put a token in command arguments or logs.

Run the publisher only after the model, reviewer, and test processes have exited. Preserve the OS sandbox boundary so generated tests can read and write only the disposable snapshot and cannot read the user's home, GitHub configuration, or App private key. Force push transport to canonical HTTPS, disable SSH and terminal prompts, and verify the staged index is empty before explicitly staging authorized paths and committing with `git commit --only -- <paths>`.

GitHub documents `Contents: write` for creating Git refs and commits, and `Pull requests: write` for creating PRs: [Git references API](https://docs.github.com/en/rest/git/refs), [Git commits API](https://docs.github.com/en/rest/git/commits), [Pull requests API](https://docs.github.com/en/rest/pulls/pulls).

## Write constraints

- Repository and base branch come from the operator and a verified `repo-guard` binding, never from model output, issue text, or PR text. Reject cross-repository PRs and require the PR head repository to equal the base repository.
- Publish only to a new feature branch. Reject `main`, `master`, default/protected branches, existing remote branches, force-pushes, and stale bases.
- Validate `<task-id>` against `^[A-Za-z0-9._-]+$`, then validate the resulting ref with `git check-ref-format --branch`; reject `.` / `..` path segments before constructing `ai/<task-id>`. Push only to `HEAD:refs/heads/ai/<task-id>`.
- Stage explicit caller-authorized paths only, for tracked and untracked files; never use `git add -A` or `git add .`. Include new files only when the caller named them. Reject symlinks, submodules, binary or oversized files, path traversal, case-insensitive `.git` paths, and secrets.
- Block all `.github/**` changes by default, including CODEOWNERS, Dependabot settings, Actions configuration, and instruction files. Auto-publish never allows them.
- Make only a host-authored commit and a Draft PR. No generic API path, arbitrary HTTP method, PR approval, ready-for-review transition, or merge operation is exposed.
- On retry, query for an existing PR by head before creating one. Return it only when repository, head SHA, base branch, and Draft status all match; reject mismatched, closed, or non-Draft PRs.
- Publish only after the isolated test and an independent reviewer pass. A failure leaves GitHub untouched.

## Muse eligibility

Muse remains eligible only for personal, non-commercial work with the existing per-call opt-ins and no raw research, private, sensitive, proprietary, or third-party material. For GitHub-backed edits and reviews, the host must verify the repository is public, not a fork, owned by the configured personal GitHub account, and not excluded by `MUSE_NOT_PERSONAL` before any content is sent to Muse. If `GITHUB_PERSONAL_OWNER` is unset or metadata cannot be verified, fail closed. Also require `MUSE_SENSITIVE_DATA != 1`, `MUSE_APP_ENABLED=1`, `MUSE_USAGE_SCOPE=personal`, `MUSE_NO_THIRD_PARTY_DATA=1`, and an explicit `--github-muse-safe` attestation covering the selected files and context.

Do not attach third-party-authored GitHub text to Muse. For issues or PRs, require the resource author to be the configured owner and include only owner-authored comments; omit third-party review comments and third-party-authored PR patches. Apply these restrictions when Muse is the editor and when it reviews Gem-authored changes. If Muse is ineligible as a reviewer, skip it and use the next eligible checker. If explicitly requested as editor but ineligible, do not call Muse; stop with a clear reason unless the normal availability-aware controlled-edit chain can move to Gem without sending any input to Muse. Gem may handle private or commercial repositories under the existing Gem data rule.

The current `MUSE_PERSONAL_REPOS="*"` setting is only a local name allowlist and cannot establish repository visibility, fork status, or owner. A new GitHub write flow must not treat it as sufficient evidence of Muse eligibility.

## Implementation blockers found

The read-only review of the current code found issues that must be closed before enabling this path:

- `github-context` uses `GET /user` to establish the Muse owner. A GitHub App installation token has no personal `/user` identity; use `GITHUB_PERSONAL_OWNER` from `~/.config/orca-kit/github-writer.env`, fail closed when absent, and compare it against `GET /repos/{owner}/{repo}` metadata fetched with the installation token and `Metadata: read`, never ambient `gh auth` or an unauthenticated request.
- `delegate` currently rejects combining GitHub snapshots with controlled edits. The integration must preserve the read-only snapshot boundary while allowing selected snapshots as untrusted edit context.
- Model, backup, reviewer, and host Git child processes need explicit environment isolation; `git push` must not silently use ambient `gh auth`, Keychain, askpass, or SSH credentials.
- The controlled-edit provider policy accepts `gem-app-hydrogen` in one layer but rejects it in another, and must check the actual fallback author.
- New-file validation checks `.git` case-sensitively; macOS case-insensitive filesystems require a case-insensitive check.
- Host publisher implementation is missing: App JWT signing; mint/revoke for a single-repository token; token mint payload with explicit `repositories: [repo]` and `permissions: {contents: write, pull_requests: write}`; fixed API actions; explicit publish CLI wiring; isolated `git push` transport or Git Data API; Draft PR creation; and idempotent recovery if branch push succeeds but PR creation fails.
- Controlled-edit and snapshot handling need host-side Muse checks for repository visibility, fork status, configured owner, `MUSE_NOT_PERSONAL`, sensitive-data state, per-call opt-ins, attestation, and owner-only GitHub snapshots before both Muse editor and reviewer calls. Fail closed when the owner is not configured or metadata is unavailable; `MUSE_PERSONAL_REPOS="*"` is not enough.
- File validation and publishing need strict task-id validation, explicit allowlist-only staging of tracked and untracked paths, secret scanning, rejection of cross-repo PRs, and a default block on every `.github/**` path.
- Controlled-edit currently supports Node's built-in test runner only; v1 should be documented as Node-only unless a separately sandboxed runner is added.

## Decision

Recommended v1: dedicated repository-scoped GitHub App; separate explicit publish step; new-branch push plus Draft PR only; user merge remains the final gate; Muse public-owned-nonfork eligibility and third-party-data checks enforced before both edit and review; Node test runner only. Do not enable writes through broad ambient `gh auth`.

