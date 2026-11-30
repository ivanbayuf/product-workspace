# REPO-001: per-profile repo binding + pre-work repo guard

- Task: REPO-001
- Role: Dev
- Status: spec v2 approved by Ivan (30 Nov 2026), Phase 1 for implementation
- Owner of approval: Ivan

## Context (the bug this prevents)

Two VPS checkouts of different products shared the same git identity space and the same branch name:

- `/home/ubuntu/apps/heartbreak-recovery` → origin `heartbreak-recovery.git`, branch `heartbreak-recovery`
- `/home/ubuntu/apps/voice-transcriber` → origin `voice-transcriber.git`, branch `heartbreak-recovery`

A worker started in the wrong directory (or inherited the wrong remote) and pushed product work toward the wrong repository. Checking `git remote get-url origin` alone does not catch this class of failure, because the two folders can carry the same branch and near-identical layout. The binding must name both the repository and the checkout path, and every check must verify both.

## Decisions (Ivan, 30 Nov 2026)

1. `manifest.yaml` (committed to git) carries only shared facts about a product. If used at all for repos, it holds `repo: {url, default_branch}` and nothing else. No `local_path` (Mac uses `~/code/<app>`, VPS uses `~/apps/<app>`), no tokens, no credentials.
2. The machine and bot binding (checkout path + repository URL) lives in the Hermes profile's own config area, per machine, not in git.
3. Guard checks THREE things before any repo work: (a) `git rev-parse --show-toplevel` equals the bound workdir, (b) `git remote get-url origin` equals the bound repo, (c) no other folder under the scan roots is a clone of the same origin.
4. Missing binding blocks file edits, git actions (clone/commit/push/PR) and Dev/UI work. Early Product framing is allowed with `status: pending` when no code repo exists yet.
5. The first-session prompt fires when the profile has no binding yet (or `status: pending`), validates the repo with `gh repo view`, writes the binding, and is not asked again for that profile.
6. **v2, Ivan 30 Nov 2026:** a profile is NOT limited to one repository. Shared role bots (product, ux, ui, dev) handle several projects, so `project.yaml` stores a MAP keyed by project slug. Every guard command takes an optional `--project SLUG`; without it the guard resolves a project from the environment and refuses to guess when the answer is ambiguous.
7. **v2:** the bot instructions and `multi-model-pipeline` SKILL.md must state explicitly that the binding file is read on the first session of every conversation and that `repo-guard check` runs before any edit or git action. Not implied, written down.

## Storage: why a per-profile file and not `config.yaml` (Phase 1)

All Hermes profiles on this VPS share ONE `config.yaml` inode (`~/.hermes/config.yaml` hard-linked to every `~/.hermes/profiles/<name>/config.yaml`, see `~/.hermes/relink-configs.sh`). A per-profile key written into `config.yaml` therefore leaks to all 8 bots, and an atomic per-profile write silently breaks the hardlink. So Phase 1 stores the binding in a file that is already per-profile and per-machine:

```
<profile-root>/project.yaml        # default profile: ~/.hermes/project.yaml
```

`<profile-root>` is `~/.hermes` for the default profile and `~/.hermes/profiles/<name>` otherwise, honoring `$HERMES_HOME`.

Phase 2 (separate approval, NOT part of this task): mirror `workdir` into `terminal.cwd` for bound profiles. That requires deliberately de-hardlinking those profiles' `config.yaml` plus a sync tool that copies master → profile while preserving the allowlisted per-profile keys (`terminal.cwd`). Do not do this in Phase 1. Ivan has parked Phase 2: repo-guard plus project.yaml is enough enforcement for now.

## Binding schema (v2, multi-project)

```yaml
schema_version: 2
active: heartbreak-recovery            # optional default project for this profile
projects:
  heartbreak-recovery:
    github_repo: https://github.com/ivanbayuf/heartbreak-recovery.git
    default_branch: main
    workdir: /home/ubuntu/apps/heartbreak-recovery
    status: verified                   # verified | pending | unset
    verified_at: 2026-11-30T09:15:00+07:00
    verified_by: gh repo view          # what proved the repo exists
  voice-transcriber:
    github_repo: https://github.com/ivanbayuf/voice-transcriber.git
    default_branch: main
    workdir: /home/ubuntu/apps/voice-transcriber
    status: verified
    verified_at: 2026-11-30T09:15:00+07:00
    verified_by: gh repo view
```

Rules:

- `projects` is a map keyed by project slug. Any number of entries. A slug is `[a-z0-9][a-z0-9._-]*`.
- `status: pending` means Ivan answered "no repo yet" for that slug: Product framing may continue for that slug only, nothing else. `github_repo` and `workdir` are `null` in that case.
- `active` is a convenience default, written by `bind` when it is absent or when `--set-active` is passed. It is never required.
- No file under any other key, no secrets, no token, ever. A binding is written only by `repo-guard bind` (atomic: temp file in the same directory, then `os.replace`). `bind` ADDS or UPDATES one slug and preserves every other slug verbatim.
- Legacy `schema_version: 1` files (single top-level `project`, `github_repo`, `workdir`) are read as a one-entry `projects` map, with no rewrite. The guard never migrates or writes on read.

## Project resolution (v2)

Every subcommand that needs a project resolves the slug in this order, first hit wins:

1. `--project SLUG` on the command line.
2. `$REPO_GUARD_PROJECT` environment variable.
3. `active` in `project.yaml`, if that slug exists in `projects`.
4. cwd auto-detection: a project whose `workdir` contains the current directory (realpath, longest match wins).
5. Exactly one entry in `projects` → that slug.

If steps 1 to 5 all miss and `projects` holds two or more entries, exit 2 with `repo-guard: ambiguous project, pass --project <slug>` followed by one `available: <slug> -> <repo or pending>` line each. Never pick a project by guess, recency or branch name.

## CLI contract: `global/bin/repo-guard`

Python 3, stdlib only, no new dependencies. Executable, `#!/usr/bin/env python3`. Exit codes are part of the contract.

### `repo-guard check [--project SLUG] [--profile NAME] [--workdir PATH] [--json] [--quiet] [--scan-root PATH ...]`

Default invocation used by bots and wrappers. Read-only: never writes a file, never touches git config.

| code | meaning |
|---|---|
| 0 | bound and all checks pass (warnings may print) |
| 2 | no binding, `status: pending`, or ambiguous project with several bound slugs |
| 3 | origin does not match the bound repo, or the workdir is not a git checkout |
| 4 | another clone of the same origin exists under a scan root |
| 5 | `git rev-parse --show-toplevel` does not equal the bound workdir |
| 6 | usage / environment error (missing `gh`, unreadable or malformed binding) |
| 7 | `bind` only: repo does not exist for `gh` |
| 8 | `bind` only: workdir already bound to a different project or profile |

`delegate --edit` maps these: 2 → **9** (needs binding: stop, one sentence + bind command, no model ran), 3/4/5 pass through unchanged, 6/7/8 pass through as environment errors.

Checks in order, stop at the first failure:

1. Load binding, resolve slug (see Project resolution). Missing file or empty `projects` → 2 with the exact command to run (see First session). Slug unknown → 2 listing available slugs. Ambiguous → 2 listing available slugs. `status: pending` → 2 with "Product framing only".
2. `workdir` (or `--workdir`) must exist, be inside a git work tree, and `git rev-parse --show-toplevel` (realpath, symlinks resolved) must equal realpath(workdir). A subdirectory or an enclosing repo → 5.
3. Normalized `git remote get-url origin` must equal normalized `github_repo` → else 3. Normalization accepts `https://host/owner/repo(.git)`, `git@host:owner/repo(.git)`, `ssh://git@host/owner/repo(.git)` and compares `host/owner/repo` case-insensitively.
4. Duplicate scan: for each scan root (default `~/apps`, `~/code`; `--scan-root` replaces the default list), look at depth-1 directories containing `.git`; any origin equal to the bound origin at a path other than the bound workdir → 4, listing every duplicate path and its branch. Duplicates are computed against the resolved slug's origin only.
5. Warnings on exit 0: current branch is `detached`; current branch equals ANOTHER project's slug in the same profile or another profile's bound slug (the exact voice-transcriber shape); binding `verified_at` older than 30 days; the same `workdir` appears under two different slugs.

Human output: one line per failed check, `repo-guard: <what>`, plus a final `bound: <project> <repo> -> <workdir>` line on success. `--json` prints one JSON object `{ok, code, profile, project, repo, workdir, toplevel, origin, duplicates: [...], warnings: [...], available: [...], message}` and nothing else on stdout.

### `repo-guard bind --profile NAME --project SLUG --repo URL --workdir PATH [--default-branch B] [--force] [--set-active]`

1. Validate `gh repo view <owner/repo> --json nameWithOwner,defaultBranchRef` (exit 6 if `gh` missing or unauthenticated, exit 7 if the repo does not exist; write nothing on any failure).
2. Refuse if the workdir is not a git checkout whose normalized origin equals the requested repo (exit 3). Refuse if `--workdir` is already bound to a different slug or profile (exit 8) unless `--force`.
3. Refuse to overwrite an existing entry for the same slug without `--force`. Other slugs are never touched.
4. Write atomically, `status: verified`, `verified_at` in ISO 8601 with the local offset, `verified_by: gh repo view`, and set `active` to this slug if `active` is absent or `--set-active` is given. Print the written path and the resulting check result.

### `repo-guard bind --profile NAME --project SLUG --pending`

Writes or updates that one slug as `status: pending` with `github_repo: null`, `workdir: null`, for early Product work only. Other slugs preserved. `check` on a pending slug exits 2.

### `repo-guard unbind --profile NAME --project SLUG [--force]`

Removes one slug. Refuses (exit 6) if it is the only entry, unless `--force` clears the file to `projects: {}`. Clears `active` if it pointed at the removed slug.

### `repo-guard show [--profile NAME] [--project SLUG] [--json]`

Prints one binding entry, or every entry when `--project` is omitted, plus live status per entry. Also `repo-guard status --all` printing one line per bound slug across all profiles: profile, project, repo, workdir, check code.

## Policy: no binding never blocks; missing git stops

Two different failures, handled differently:

- **Nothing bound (exit 2).** Not an error. Reading, research, planning, Product framing and conversation continue normally. Only when the work needs the repo — code or file edits, commits, branches, pushes, PRs — does the bot stop: one plain sentence saying what is missing, then the exact bind command, then it waits. It never asks a questionnaire, never guesses a slug, and never touches the repo.
- **Real mismatch (exit 3 wrong origin, 4 duplicate clone, 5 wrong toplevel).** Always a hard stop on repo work: report the guard's own message and wait.

## First-session flow (exact wording for the bot)

When `check` exits 2 **and the step needs the repo**, one message then wait:

```
needs binding: profile 'dev' has no verified repo bound for this checkout, so this edit step did not run.
Run: repo-guard bind --profile 'dev' --project 'product-workspace' --repo 'https://github.com/ivanbayuf/product-workspace.git' --workdir '/home/ubuntu/code/product-workspace'
```

The command is copy-paste ready: the profile is the one in use, the slug comes from the guard (pending case) or the last path segment of the checkout's origin, `--repo` is the checkout's `origin` URL with any credential userinfo stripped, and `--workdir` is the edited checkout. Every value is single-quoted so a path with spaces still works. When there is no origin, `<url>` and `<slug>` stay as placeholders, so fill them in before running the command.

When the step needs no repo (a question, a plan, a Product framing note), the bot says nothing about the guard and carries on.

If several projects are bound and none was named, the second line is instead:

```
Run: repo-guard check --profile dev --project <slug>  (or give the step --project <slug>), then re-run it.
```

On Ivan's reply the bot runs the bind (or adds `--project <slug>`) and continues. On "new repo" it runs `--pending`. Never guess a repo, never reuse another profile's binding.

## Enforcement points

1. `global/bin/delegate` runs `repo-guard check --project <slug if given>` before delegating any `--edit` step. Exit 2 (nothing bound, pending, ambiguous) is not a mismatch and not a "blocked by guard" error: the step stops before any model runs, prints the one-sentence reason plus the exact bind command, and exits **9**. Exit 3/4/5 hard-fails with the guard's message and that exit code. Read-only steps never invoke the guard, so a profile with no binding keeps working normally. `--no-guard` bypasses deliberately; the bypass is printed.
2. `global/skills/multi-model-pipeline/SKILL.md` §6 rule (number 10) states both halves in full: no binding (exit 2) never blocks non-repo work, but repo work (edits, commits, branches, pushes, PRs) stops with one sentence and the exact bind command; exit 3/4/5 always stops repo work. One rule, no re-derivation.
3. `global/bots/{dev,ui,product,ux}.md` each get one line with the same split: check once per session before the first edit or git action, continue normally with no binding for non-repo work, stop and give the bind command when the work needs the repo, always stop on 3/4/5.
4. The guard protects the delegate path. The orchestrator (this bot) also runs `check` itself before it starts any Dev/UI phase, and passes `--project` whenever the conversation names a project.

## Acceptance tests: `global/bin/tests/test-repo-guard.sh`

Bash, `set -u`, builds throwaway fixtures under `mktemp -d` with `git init` plus `git remote add origin`, `GIT_AUTHOR_*`/`GIT_COMMITTER_*` pinned, no network, no dependency on the real `~/apps`. Asserts exit code AND the key line of stdout for each case:

1. unbound profile → 2, message names the profile and the bind command.
2. bound, clean checkout, https form → 0, prints the `bound:` line.
3. origin written as `git@github.com:owner/repo.git` while binding is https → 0 (normalization).
4. wrong origin → 3, message shows expected and actual.
5. subdirectory of a repo as workdir → 5. Enclosing repo (workdir above the toplevel) → 5.
6. duplicate clone of the same origin in a sibling folder → 4, lists the sibling path.
7. duplicate scan ignores the bound workdir and non-git folders, and honors `--scan-root`.
8. not a git checkout → 3.
9. `bind` with a repo `gh` cannot see → non-zero, binding file absent (stub `gh` on PATH that exits 1).
10. `bind` where workdir origin differs from the requested repo → 3, file absent.
11. `bind` twice without `--force` → refuses, original binding intact; with `--force` → overwrites.
12. `bind --pending` then `check` → 2.
13. written binding parses as YAML with `schema_version: 2` and the per-slug keys, and contains no `token`, `password`, `secret`.
14. `check` writes nothing: fixture tree hash identical before and after.
15. today's bug reproduced: two projects, same branch name, different origins, second clone present → `check` on either returns 4.
16. `--json` output parses with `python3 -m json.tool` and carries `code` and `duplicates`.

Multi-project cases (v2):

17. one profile with three bound slugs → `check --project <each>` returns 0 for each correct checkout, 3 for a deliberately crossed origin.
18. three slugs, no `--project`, no `active`, cwd outside every workdir → 2, output lists all three slugs with their paths.
19. three slugs, no `--project`, cwd inside one workdir → resolves that slug, exit 0. Same with `$REPO_GUARD_PROJECT` set → resolves the env slug.
20. `bind` a second slug preserves the first entry byte-for-byte apart from ordering keys, and `active` stays unless `--set-active`.
21. legacy `schema_version: 1` single-project file → `check` works, exit 0, and the file is byte-identical after the run.
22. `unbind` one of three removes only that slug; `unbind` of the last slug without `--force` → 6, file untouched.

Every test prints `ok N` / `not ok N` and the script exits non-zero if any fail.

## Non-goals

- No change to `config.yaml` or `terminal.cwd` (Phase 2, parked by Ivan, not part of this task).
- No `local_path` in any committed `manifest.yaml`.
- No tokens or credentials in the binding.
- No automatic remote repair. The guard reports, Ivan decides.
- No touching `delegate` itself beyond the guard hook in `hermes-delegate`.

## Rollout

Bindings are created interactively per profile after the code lands: `heartbreak`, `meeting-transcriber`, `general` (if it owns a repo), plus the remaining app projects. Shared role bots get several slugs. Until a binding exists a profile keeps working as today, so rollout is safe.

## Logging

Every step appends to `docs/logs/REPO-001.md` per `global/process/task-logs.md`.
