## Verdict

BLOCK: `global/bin/repo-guard` has three security and validation blockers (`remote.origin.pushurl` bypass, raw credential persistence into `project.yaml`, and `gh_repo_view` ignoring `nameWithOwner`/host without an option terminator) plus correctness bugs in unborn-branch detection and custom YAML parsing.

## 1. Git remote URL normalization

Evaluated against `normalize_remote` at `global/bin/repo-guard:242-285` and its callers at `global/bin/repo-guard:369`, `637-647`, `896-897`, and `1086`.

### Per-form pass / false-fail matrix

| Remote / bound form | Normalized `canon` | Valid clone vs `https://github.com/owner/repo.git` | Notes |
|---|---|---|---|
| `https://github.com/owner/repo.git` | `github.com/owner/repo` | Pass | Exact baseline |
| `https://github.com/owner/repo` | `github.com/owner/repo` | Pass | `.git` suffix stripped (`repo-guard:273-274`) |
| `git@github.com:owner/repo.git` | `github.com/owner/repo` | Pass | SCP branch (`repo-guard:267-270`) |
| `git@github.com:owner/repo` | `github.com/owner/repo` | Pass | SCP branch, `.git` optional |
| `ssh://git@github.com/owner/repo.git` | `github.com/owner/repo` | Pass | `://` branch strips `git@` (`repo-guard:259-260`) |
| `ssh://git@github.com:22/owner/repo.git` | `github.com/owner/repo` | Pass | Numeric port stripped (`repo-guard:262-265`) |
| `ssh://git@ssh.github.com:443/owner/repo.git` | `ssh.github.com/owner/repo` | False-fail | GitHub's official SSH-over-443 host is not aliased to `github.com` |
| `http://github.com/owner/repo(.git)` | `github.com/owner/repo` | Pass | Scheme discarded after allowlist check (`repo-guard:252`) |
| Trailing slash (`.../owner/repo/` or `.../owner/repo.git/`) | `github.com/owner/repo` | Pass | `path.strip().strip("/")` runs before `.git` check (`repo-guard:272-274`) |
| Uppercase host (`https://GitHub.com/owner/repo.git`) | `github.com/owner/repo` | Pass | `host.strip().lower()` (`repo-guard:271`) |
| Mixed-case `owner/repo` (`https://github.com/Owner/Repo.git`) | `github.com/owner/repo` | Pass | `canon` lowercased (`repo-guard:282`) |
| Trailing newline from `git config` (`...\n`) | `github.com/owner/repo` | Pass | `str(url).strip()` (`repo-guard:245`) and callers `.strip()` |
| Extra path segments (e.g. `https://github.com/owner/repo/tree/main` or `.../owner/repo/extra`) | `github.com/owner/repo/tree/main` | False-fail if pasted as bound URL; non-match against `owner/repo` | `len(parts) < 2` allows arbitrary depth (`repo-guard:276`), preserving extra segments verbatim |
| Path containing `.` segment (e.g. `https://github.com/owner/./repo.git`) | `github.com/owner/./repo` | False-fail | No path dot-segment normalization (`repo-guard:275`) |
| SCP form with `#fragment` or `?query` (e.g. `git@github.com:owner/repo.git#frag`) | `github.com/owner/repo.git#frag` | False-fail | `#`/`?` stripping only runs in the `://` branch (`repo-guard:254`) |
| `https://user:p@ss@github.com/owner/repo.git` (literal `@` in userinfo) | `ss@github.com/owner/repo` | False-fail | Uses `split("@", 1)` instead of `rsplit("@", 1)` (`repo-guard:260`) |

### Missing normalization findings and smallest fix shapes

- `global/bin/repo-guard:275-285` (should-fix): `normalize_remote` accepts arbitrary path depth (`len(parts) < 2`) and sets `owner = parts[-2]`, `repo = parts[-1]`. On GitHub URLs with extra browser segments (`/tree/main`, `/blob/...`), `canon` retains the extra segments and false-fails against a real clone, while `bind` passes the full 4-segment path to `gh repo view`. Fix shape: for `github.com` (or when validating GitHub repos for `bind`), require `len(parts) == 2` (or reject extra path segments instead of silently accepting them) and normalize `.` / reject `..` segments in `parts`.
- `global/bin/repo-guard:259-260` (nit): `authority.split("@", 1)[1]` should use `rsplit("@", 1)[1]` so an `@` in userinfo does not corrupt the host.
- `global/bin/repo-guard:271` (nit): If GitHub SSH-over-443 (`ssh://git@ssh.github.com:443/owner/repo.git`) is used in VPS environments behind firewalls, map `ssh.github.com` (with `ssh` scheme and port 443) to `github.com`; otherwise document it as unsupported.

### Reverse check: can a DIFFERENT repository pass as a match?

- `owner/repo` vs `owner/repo-extra`: No. Comparison is exact string equality on `canon` (`global/bin/repo-guard:370, 647, 897`), yielding `github.com/owner/repo` vs `github.com/owner/repo-extra`.
- Fork (`forker/repo` vs `owner/repo`): No. Full `host/owner/repo` is compared.
- Different host (`gitlab.com/owner/repo` vs `github.com/owner/repo`): No for `check` (`canon` includes `host`), YES for `gh` verification during `bind` (see Section 4 and 5: `global/bin/repo-guard:1090` passes only `expected["path"]` to `gh repo view`, dropping `host`).
- `global/bin/repo-guard:644, 894, 366` (blocker, security): **Different push repository bypass via `remote.origin.pushurl` or `url.<base>.pushInsteadOf`.** `do_check`, `validate_bind_workdir`, and `scan_duplicates` run `git remote get-url origin` (fetch URL only). If `remote.origin.pushurl` (or `pushInsteadOf`) points to a completely different repository (for example, another product or a fork), `repo-guard check` returns exit 0 while `git push` writes to the wrong repository. Fix shape: check all fetch URLs (`git remote get-url --all origin`) AND all push URLs (`git remote get-url --push --all origin`) and require every returned URL to normalize to `expected["canon"]`.
- `global/bin/repo-guard:262-265` (should-fix, security): **Different-port collision on the same host.** `normalize_remote` strips every numeric port (`if port.isdigit(): host = name`). Two distinct git servers on the same host at different non-default ports (e.g. `https://git.corp.com:8443/owner/repo` vs `https://git.corp.com:9443/owner/repo`, or local mirrors on different ports) collide to the same `canon`. Fix shape: only strip default ports for each scheme (`443` for `https`, `80` for `http`, `22` for `ssh`, `9418` for `git`) and retain non-default ports in `host`.
- `global/bin/repo-guard:252` (nit, security): **Protocol downgrade (`http://` matches `https://`).** A checkout cloned over plaintext `http://` passes a binding written as `https://` because the scheme is dropped. Acceptable if intentional for normalization, but worth rejecting `http://` when bound to `https://` if MITM protection matters.

## 2. Size and dead code

At 1345 lines, `global/bin/repo-guard` is noticeably bloated. Roughly 230 to 270 lines are duplicated hand-rolled CLI parsing, duplicated git-workdir validation, redundant file reads, unused dict keys/parameters, and verbose multi-line boilerplate.

### Unreachable, unused, or duplicated code

- `global/bin/repo-guard:280, 283, 284` (nit): `normalize_remote` computes and returns `"host"`, `"owner"`, and `"repo"` keys that are never read anywhere in the file. (`"host"` should be used to validate GitHub hosts before `gh_repo_view`; `"owner"` and `"repo"` are dead and inaccurate when `len(parts) > 2`.)
- `global/bin/repo-guard:392` (nit): `available_entries` populates `"status"` in each dict, but no caller reads `item["status"]`.
- `global/bin/repo-guard:398` (nit): `resolve_project(binding, requested=None, cwd=None)` defines a `cwd` parameter that is never passed by its sole caller (`global/bin/repo-guard:569`).
- `global/bin/repo-guard:183-190` vs `222-228` (nit): `parse_binding` has two identical `return {...}` blocks. Handling `if not saw_projects and legacy:` removes the duplicate 8-line block.
- `global/bin/repo-guard:570-579, 755-757, 977-982` (should-fix): `do_check` discards `exc.available` (saving only slug names), then `cmd_check` re-reads `project.yaml` from disk a second time (`lines 977-982`) just to reconstruct `_available_entries`. Passing `_available_entries=exc.available` directly from `do_check` removes the double-read TOCTOU window (`lines 977-982`) and makes the fallback loop at `lines 755-757` unnecessary.
- `global/bin/repo-guard:481, 506` (nit): `gather_warnings` calls `all_bound_projects()` twice, re-scanning and re-parsing every profile's `project.yaml` twice per clean `check`.
- `global/bin/repo-guard:555-556` vs `975` (nit): `default_scan_roots()` fallback is duplicated in `cmd_check` even though `do_check` already applies it when `scan_roots is None`.
- `global/bin/repo-guard:663-675` (nit): `try/except GuardError` around `scan_duplicates` in `do_check` is effectively unreachable because `run_git` already verified `git` exists at `lines 613` and `644` (which is not wrapped) and `scan_duplicates` raises no other `GuardError`.
- `global/bin/repo-guard:881-902` vs `608-661` (should-fix): `validate_bind_workdir` duplicates `do_check`'s directory check, `git rev-parse --show-toplevel`, realpath comparison, and `origin` fetch/normalization.
- `global/bin/repo-guard:918-973, 997-1047, 1127-1151, 1186-1210` (should-fix): Four hand-rolled `while index < len(argv):` flag parsers plus `parse_scan_roots` and `option_value` (~165 lines) duplicate stdlib `argparse` across `check`, `bind`, `unbind`, and `show`, and introduce bugs (e.g. `option_value` at `line 929` rejects legitimate values starting with `--`, and `--profile=` silently falls back to default).
- `global/bin/repo-guard:987-994, 1054-1061, 1171-1177` (nit): `new_binding()` is called once; `cmd_bind` and `cmd_unbind` manually shallow-copy dicts that have no other owner.
- `global/bin/repo-guard:1253-1270` vs `1274-1289` (nit): `cmd_show` duplicates the per-slug `do_check` loop across JSON and human-text branches.
- `global/bin/repo-guard:848, 869-878` (blocker, see Section 5): `gh_repo_view` requests `nameWithOwner` in `--json nameWithOwner,defaultBranchRef` and never reads it.

### Behaviours tested only vacuously by `test-repo-guard.sh`

- `global/bin/tests/test-repo-guard.sh:24-34, 497-527` (should-fix): Case 20 binds `acme/alpha`, `acme/beta`, and `acme/gamma`, while stub `gh` always returns `{"nameWithOwner":"acme/app",...}`. Because `gh_repo_view` ignores `nameWithOwner`, the test passes vacuously on GitHub identity validation.
- `global/bin/tests/test-repo-guard.sh:324-357` (should-fix): Case 13 checks `grep -qiE 'token|password|secret'` on a binding created from a clean URL (`https://github.com/acme/app.git`), which vacuously passes even though `bind` writes embedded URL tokens verbatim to `project.yaml`. It also never verifies field values (`status == "verified"`, `verified_by`, ISO-8601 `verified_at`).
- `global/bin/tests/test-repo-guard.sh:124-131, 379-397` (should-fix): `make_repo` creates unborn repos with zero commits. `git_branch()` (`repo-guard:308`) fails with rc 128 on every fixture repo, so duplicates report `(branch unknown)` instead of `"heartbreak-recovery"`. Case 15 never asserts the branch name or exercises the cross-project branch warning (`repo-guard:480-489`).
- `global/bin/tests/test-repo-guard.sh:71-94` (should-fix): `assert_has` checks `$COMBINED` (stdout + stderr merged), not `$OUT`, so it does not verify that human output goes to stdout as specified in the brief (`docs/dev/REPO-001-brief.md:165`).
- `global/bin/tests/test-repo-guard.sh:193-200` (should-fix): Case 3 only tests `git@github.com:acme/app.git` vs `https://github.com/acme/app.git`, leaving `ssh://`, missing `.git`, `http://`, uppercase host, mixed-case owner/repo, trailing slash, and prefix-similar repo names untested.
- `global/bin/tests/test-repo-guard.sh:476-495` (nit): Case 19 tests cwd equal to `$rb` (not a nested subdirectory or longest-match tiebreak) and tests `REPO_GUARD_PROJECT` when `active` is unset and cwd is outside all repos, so it does not verify resolution precedence.

### Edge cases in the brief's 16 cases handled by accident rather than by design

- Case 5 (`global/bin/repo-guard:319-331, 616-625`, should-fix): Enclosing workdir detection relies on `find_child_repo`, which only scans depth 1 for any directory containing `.git` without checking whether that child is the bound repo. A workdir two levels above the repo exits 3 instead of 5; an unrelated folder containing any other `.git` subdir exits 5. Case 5 passes only because the test places the repo at depth 1 (`test-repo-guard.sh:223`).
- Case 8 (`global/bin/repo-guard:613-625`, nit): Works when the non-git directory is outside any enclosing git tree (as under `mktemp -d` in `/tmp`); if placed inside an unrelated parent git repo, `git rev-parse --show-toplevel` walks up and exits 5 instead of 3.
- Case 9 (`global/bin/repo-guard:857-872`, should-fix): `gh_repo_view` returns exit 7 for every non-zero `gh` exit that does not contain 5 hardcoded English auth substrings (so network outages, HTTP 500, or bad flags also return 7), and treats non-JSON stdout on exit 0 as success.
- Case 13 (`global/bin/repo-guard:1111`, blocker): No secret stripping or rejection exists; case 13 passes only because the test URL has no embedded credentials.
- Case 15 (`global/bin/repo-guard:308, 480-489`, should-fix): Passes solely via duplicate-origin exit 4; the same-branch-name condition in the fixture is broken by unborn-HEAD `git_branch()` returning `None`.

### Size verdict

Trim and consolidate. Worth making these targeted reductions (no rewrite needed):

1. Replace hand-rolled option loops (`global/bin/repo-guard:918-973, 997-1047, 1127-1151, 1186-1210`) with stdlib `argparse` using a 5-line subclass that raises `GuardError(EXIT_ENV, msg)` on error: saves ~140 lines.
2. Deduplicate `validate_bind_workdir` (`881-902`) with `do_check`'s workdir/toplevel/origin helper (`608-661`), and share `do_check` gathering in `cmd_show` (`1253-1289`): saves ~35 lines.
3. Pass `_available_entries` directly in `do_check` (`570-579`), deleting the double-read (`977-982`), fallback (`755-757`), unused `new_binding` (`987-994`), redundant dict copies (`1054-1061, 1171-1177`), duplicate `parse_binding` return (`183-190`), and unreachable `scan_duplicates` try/except (`663-675`): saves ~55 lines.
4. Remove unused keys/params (`283-284`, `392`, `398`) and cache `all_bound_projects()` once in `gather_warnings` (`481, 506`): saves ~10 lines.

Total saving: ~240 lines (bringing the file from 1345 to ~1100 lines, or ~850 to 900 with normal call formatting), while removing bugs rather than features.

## 3. Acceptance criteria (16 cases)

| Brief case | Status | Code path (`global/bin/repo-guard`) | Test case (`test-repo-guard.sh`) | Notes |
|---|---|---|---|---|
| 1. Unbound profile -> 2, names profile and bind command | Pass | `do_check:563-566`, `empty_binding_message:548-552` | Case 1 (`175-181`) | Prints profile and `repo-guard bind --profile <p> ...` |
| 2. Bound clean checkout, https -> 0, prints `bound:` line | Pass | `do_check:700-711`, `emit_check:741-744` | Case 2 (`183-191`) | Matches exact `bound: <project> <repo> -> <workdir>` format |
| 3. `git@github.com:owner/repo.git` vs https binding -> 0 | Pass (narrow test) | `normalize_remote:242-285`, `do_check:637-647` | Case 3 (`193-200`) | Passes for `git@`; other normalization forms untested (see Section 1) |
| 4. Wrong origin -> 3, shows expected and actual | Pass | `do_check:644-661` | Case 4 (`202-211`) | Does not catch mismatched `remote.origin.pushurl` (blocker) |
| 5. Subdirectory or enclosing repo workdir -> 5 | Gap (partial) | `do_check:616-635`, `find_child_repo:319-331` | Case 5 (`213-228`) | Subdir and depth-1 enclosing work; depth-2+ enclosing returns 3 instead of 5 |
| 6. Duplicate clone in sibling folder -> 4, lists sibling | Pass | `scan_duplicates:339-375`, `do_check:676-697` | Case 6 (`230-240`) | Lists sibling path, but reports `branch unknown` on unborn repos (`308`) |
| 7. Duplicate scan ignores bound workdir and non-git dirs, honors `--scan-root` | Pass | `scan_duplicates:356-365`, `cmd_check:967-975` | Case 7 (`242-258`) | Uses `realpath` to skip bound workdir and checks `.git` existence |
| 8. Not a git checkout -> 3 | Pass | `do_check:608-625` | Case 8 (`260-268`) | Returns 3 for missing dir or non-git dir outside any enclosing repo |
| 9. `bind` with repo `gh` cannot see -> non-zero, file absent | Gap (partial) | `gh_repo_view:842-878`, `cmd_bind:1090` | Case 9 (`270-280`) | Exits 7 and writes nothing on `gh` rc 1, but ignores `nameWithOwner`, drops host, and misclassifies non-auth `gh` failures as 7 |
| 10. `bind` workdir origin differs -> 3, file absent | Pass | `validate_bind_workdir:881-902`, `cmd_bind:1093` | Case 10 (`282-292`) | Refuses with 3 before `write_binding_atomic` |
| 11. `bind` twice without `--force` refuses; `--force` overwrites | Gap (partial) | `cmd_bind:1068-1082, 1095-1108` | Case 11 (`294-313`) | Normal `bind` exits 8 and preserves file; `--pending` (`1068-1082`) overwrites existing verified slug without `--force`; cross-slug/profile workdir conflict untested |
| 12. `bind --pending` then `check` -> 2 | Pass | `cmd_bind:1068-1082`, `do_check:584-588` | Case 12 (`315-322`) | Prints `Product framing only` and exits 2 |
| 13. Written binding is YAML `schema_version: 2`, per-slug keys, no secrets | Gap | `render_binding:787-807`, `cmd_bind:1110-1120` | Case 13 (`324-357`) | Writes valid v2 YAML, but does not block/strip credentials embedded in `--repo` (`1111`); test check is vacuous |
| 14. `check` writes nothing (tree hash identical) | Pass | `git_env:287-291`, `do_check:554-711` | Case 14 (`359-377`) | Sets `GIT_OPTIONAL_LOCKS=0`; read-only path never opens files for write |
| 15. Two projects, same branch, different origins, second clone -> 4 | Gap (partial) | `scan_duplicates:339-375`, `git_branch:307-316` | Case 15 (`379-397`) | Exits 4 on duplicate origin, but unborn fixtures break `git_branch` and same-branch warning (`480-489`) is never exercised |
| 16. `--json` parses with `python3 -m json.tool` and carries `code` and `duplicates` | Gap (partial) | `json_result:714-729`, `emit_check:733-735`, `do_check:557` | Case 16 (`399-423`) | Valid JSON for normal check errors; `GuardError` before `load_binding` (e.g. invalid `--profile` or bad flag) emits empty stdout and stderr text instead of JSON |

Multi-project v2 cases in the brief (`docs/dev/REPO-001-brief.md:186-191`):

- Case 17 (three slugs check + crossed origin -> 3): Pass (`do_check:569`, `test-repo-guard.sh:425-450`).
- Case 18 (three slugs, no active/cwd -> 2 listing all three with paths): Pass (`resolve_project:432`, `emit_check:749-754`, `test-repo-guard.sh:452-474`).
- Case 19 (cwd inside workdir or `REPO_GUARD_PROJECT` resolves slug): Pass (`resolve_project:402-429`, `test-repo-guard.sh:476-495`), though nested subdir and precedence order are not tested.
- Case 20 (`bind` second slug preserves first verbatim, `active` stays unless `--set-active`): Gap on 4-space indented YAML (corrupts file on roundtrip at `render_entry_block:781` + `parse_binding:175`) and vacuous `gh` stub (`test-repo-guard.sh:497-527`).
- Case 21 (legacy `schema_version: 1` checks clean and stays byte-identical): Pass (`parse_binding:192-220`, `test-repo-guard.sh:529-552`).
- Case 22 (`unbind` one of three; refuse last without `--force` -> 6): Pass (`cmd_unbind:1164-1184`, `test-repo-guard.sh:554-580`); `unbind --force` and clearing `active` are not tested.

## 4. Security

- `global/bin/repo-guard:644, 894, 366` (blocker): **Push URL bypass.** Checking only `git remote get-url origin` misses `remote.origin.pushurl` and `url.<base>.pushInsteadOf`. A repository can pass `check` with exit 0 and push to a completely different remote. Check `--all` and `--push --all`.
- `global/bin/repo-guard:1111, 259-260, 648, 660` (blocker): **Credentials persisted into `project.yaml` and echoed to output.** Passing `--repo https://user:ghp_token@github.com/owner/repo.git` succeeds because `normalize_remote` silently strips `userinfo@`, and `cmd_bind:1111` writes the raw `repo` string containing the secret into `project.yaml`. `do_check` also echoes raw `origin` (which may contain credentials from `.git/config`) into stdout and `--json`. Reject URLs containing credentials on `bind` (or strip userinfo before storing/printing) and redact userinfo when printing `origin`.
- `global/bin/repo-guard:848` (blocker): **Option injection into `gh` and host drop.** `[gh, "repo", "view", slug, "--json", ...]` passes `expected["path"]` without `--` and without validating characters or `expected["host"]`. A URL like `https://github.com/-R/evil/repo` passes a flag-like token to `gh`, and a non-GitHub URL like `https://gitlab.com/acme/app.git` is validated against GitHub's `acme/app`. Validate `owner/repo` syntax, reject leading `-`, pass `--` before positional args if supported or reject non-alphanumeric leading chars, and check `expected["host"]`.
- `global/bin/repo-guard:76-82, 452` (should-fix): **Profile name validation and hidden-profile bypass.** `binding_path` blocks `.`, `..`, `/`, and `\`, preventing directory traversal outside `$HERMES_HOME/profiles`, which is good. However, it allows NUL bytes, whitespace, and dot-prefixed names (e.g. `.secret`). Because `iter_bindings` (`line 452`) skips `name.startswith(".")`, a dot-prefixed profile is invisible to `find_workdir_conflict`, `gather_warnings`, and `status --all`. Enforce a strict regex (e.g. `^[a-zA-Z0-9][a-zA-Z0-9._-]*$`) on profile names.
- `global/bin/repo-guard:1051-1120, 1157-1182` (should-fix): **TOCTOU lost update on concurrent `bind`/`unbind`.** No file lock (`fcntl.flock`) wraps the read-modify-write of `project.yaml`. Two concurrent `bind` calls on a shared role bot (such as `dev` or `ui`) can silently drop one slug when the second `os.replace` wins.
- `global/bin/repo-guard:810-836` (nit): **Write atomicity and symlink handling.** `write_binding_atomic` correctly uses `tempfile.mkstemp` in the target directory, `flush()` + `os.fsync()`, and `os.replace` (so a symlink at `project.yaml` is replaced rather than followed, and `config.yaml` hardlinks are never touched). Two minor gaps: `except OSError:` (`line 830`) will not clean up `temp_path` on non-`OSError` exceptions (e.g. `KeyboardInterrupt`), and `mkstemp` creates files with mode `0600` (which is safe, though it changes existing `0644` permissions).
- `global/bin/repo-guard:296, 847` (no issue): **Shell injection.** All `subprocess.run` invocations use argument lists with `shell=False` (default). Neither binding URL nor slug can trigger shell execution.
- `global/bin/repo-guard:557, 946-973, 1334-1336` (should-fix): **Automation exit-code and `--json` contract.** `do_check` calls `binding_path(profile)` at `line 557` outside `try/except GuardError`, and `cmd_check` parses flags before entering `do_check`. Any `GuardError` there prints plain text to stderr and empty stdout even when `--json` is passed, breaking automated JSON consumers.

## 5. Correctness

- `global/bin/repo-guard:842-878` (blocker): **`gh_repo_view` validation defects.** (1) Requests `nameWithOwner` and ignores it, so renamed/transferred repos and wrong-repo stubs go undetected. (2) Swallows `ValueError` on invalid JSON (`lines 871-872`) and returns `None` as success. (3) Classifies any non-zero `gh` exit not containing 5 English auth strings (including network errors, DNS failures, HTTP 500, or rate limits) as exit 7 (`EXIT_GH_REPO`) instead of exit 6 (`EXIT_ENV`).
- `global/bin/repo-guard:307-316` (should-fix): **`git_branch` fails on unborn HEAD.** `git rev-parse --abbrev-ref HEAD` exits 128 on any git repository with no commits yet, causing `git_branch()` to return `None`. This breaks duplicate branch reporting (`branch unknown`) and silently disables the cross-project branch-name warning (`lines 480-489`) on newly initialized repos. Use `git symbolic-ref --short -q HEAD` first, falling back to `git rev-parse --verify -q HEAD` to detect detached HEAD.
- `global/bin/repo-guard:85-179` (should-fix): **Custom YAML parser breaks on inline comments.** The brief's own schema example (`docs/dev/REPO-001-brief.md:43, 49, 51`) contains inline `# ...` comments on unquoted values (`active: heartbreak-recovery # ...`, `status: verified # ...`). `parse_binding` never strips inline comments on unquoted scalars, so `status` becomes `"verified # ..."` (failing `check` with exit 2) and `active` fails to match any slug.
- `global/bin/repo-guard:780-807, 153-178` (should-fix): **4-space indented YAML corruption on `bind`.** `parse_binding` accepts 4-space indented slugs (`slug_indent = 4`), while `render_entry_block` hardcodes 2-space indentation. Adding a second slug to a 4-space `project.yaml` keeps the old block at 4 spaces and writes the new block at 2 spaces; the next `load_binding` fails with exit 6 (`unreadable binding`).
- `global/bin/repo-guard:101-104, 186, 408-409` (should-fix): **All-numeric slug fails `active` lookup.** `SLUG_RE` (`line 30`) allows all-digit slugs (e.g. `123`), which are stored as string keys in `projects`, but `parse_scalar` converts `active: 123` to `int(123)`. `active in projects` (`line 409`) then evaluates to `False`. Similarly, `yaml_format` (`lines 759-777`) does not quote numeric-looking strings (e.g. branch `"123"`) or strings starting with `"- "` / `"? "` / `": "`.
- `global/bin/repo-guard:1068-1082` (should-fix): **`bind --pending` overwrites an existing slug without `--force`.** Unlike normal `bind` (`line 1103`), the `--pending` branch never checks `if project in binding["projects"] and not force:`, allowing accidental overwrite of a `verified` binding with `pending`.
- `global/bin/repo-guard:1122-1124` (should-fix): **`bind` ignores post-bind `do_check` exit code.** After writing, `cmd_bind` runs `do_check(profile, project)` (using default scan roots `~/apps` and `~/code`), prints the result, and unconditionally exits 0 even if `do_check` failed (for example, exit 4 on a duplicate clone).
- `global/bin/repo-guard:1235-1240` (should-fix): **`show --json` ignores `--json` on unknown `--project`.** Prints plain text lines instead of a JSON object.
- `global/bin/repo-guard:512, 911` (should-fix): **Missing `os.path.expanduser` in cross-profile workdir comparisons.** `gather_warnings` (`line 512`) and `find_workdir_conflict` (`line 911`) call `os.path.realpath(str(other_workdir))` without `os.path.expanduser`, unlike `resolve_project` (`line 417`) and `do_check` (`line 607`). A binding containing `~/apps/...` will miss conflict detection and warnings.
- `global/bin/repo-guard:442-443, 459-460, 1299-1307` (nit): **`iter_bindings` silently hides corrupt bindings.** `status --all` skips unreadable `project.yaml` files and exits 0 instead of reporting an error code (exit 6) for that profile; `find_workdir_conflict` also silently ignores broken bindings.
- `global/bin/repo-guard:398-432` (no issue): **Schema v2 resolution order.** Matches the brief's 5-step order (`--project` -> `$REPO_GUARD_PROJECT` -> `active` if present in `projects` -> cwd longest realpath via `os.path.commonpath` -> single entry -> exit 2 ambiguous).
- `global/bin/repo-guard:192-220` (no issue): **Legacy v1 read-only behaviour.** Correctly parses single-project v1 files as a one-entry map without rewriting them on `check`, `show`, or `status`, and cleanly upgrades to v2 on `bind`.
- `global/bin/repo-guard:21-28` (mostly accurate): **Exit codes 0/2/3/4/5/6/7/8.** All 8 constants match the brief table; only the `gh_repo_view` 6-vs-7 misclassification (`857-868`), depth-2+ enclosing repo 3-vs-5 (`617-625`), and `bind` ignoring post-check rc (`1124`) diverge.

## 6. Test quality

Ran `bash global/bin/tests/test-repo-guard.sh`: 22 cases, 0 failed, exit 0.

- **Isolation and independence:** Good. Each case uses its own subdirectory (`c1` through `c22b`) and profile name under a single `mktemp -d` `$BASE`, with isolated `HOME`, `HERMES_HOME`, `GIT_CONFIG_NOSYSTEM=1`, pinned git author/committer env vars, and `trap cleanup EXIT`. No real network calls are made and no dependency on real `~/apps` or `~/code` exists (`--scan-root` is passed on every `check`).
- **Stub `gh` leakage:** `global/bin/tests/test-repo-guard.sh:24-34, 275`. No leakage outside the test process (`$BASE/bin` is prepended only to the script's `PATH`, and `GH_MODE=fail` is scoped to the single `run` invocation at `line 275`). However, the stub is too permissive (always outputs `acme/app` regardless of requested slug, masking the `nameWithOwner` bug in case 20) and never tests missing `gh` (exit 6) or unauthenticated `gh` (exit 6).
- **Non-vacuous gaps (`global/bin/tests/test-repo-guard.sh`):**
  - `test-repo-guard.sh:71-94` (should-fix): `assert_has` checks `$COMBINED` instead of `$OUT`, failing to enforce stdout vs stderr separation.
  - `test-repo-guard.sh:124-131` (should-fix): `make_repo` creates zero-commit repos, making branch detection fail silently (`unknown`) in cases 6, 7, 15, and 16.
  - `test-repo-guard.sh:193-200` (should-fix): Only 1 URL normalization pair is tested; missing `ssh://`, no `.git`, `http://`, uppercase host, mixed-case owner/repo, trailing slash, extra path segments, and `pushurl`.
  - `test-repo-guard.sh:294-313` (should-fix): Case 11 does not test exit 8 for binding a second slug or second profile to an already-bound workdir, nor `--pending` overwrite protection.
  - `test-repo-guard.sh:324-357` (should-fix): Case 13 secret check is vacuous because no credential-bearing URL is tested.
  - `test-repo-guard.sh:399-423` (nit): Case 16 checks only `code` and `duplicates` in JSON, not all 12 contract keys or stderr cleanliness.
  - `test-repo-guard.sh:1-586` (nit): Zero test coverage for `show` (human and `--json`), `status --all`, `unbind --force`, `unbind` clearing `active`, `--quiet`, `--workdir` override, and all four `gather_warnings` paths (detached HEAD, branch matching another bound slug, stale `verified_at > 30d`, duplicate workdir across slugs).

## 7. Merge blockers

1. `global/bin/repo-guard:644, 894, 366` (blocker): Validate all push URLs (`git remote get-url --push --all origin`) and all fetch URLs (`--all`), not just the default fetch URL, so a mismatched `remote.origin.pushurl` or `pushInsteadOf` cannot pass exit 0.
2. `global/bin/repo-guard:1111, 259-260, 648, 660` (blocker): Reject (or strip) embedded `userinfo`/credentials in `--repo` before writing `project.yaml`, and redact credentials before printing `origin` to stdout or JSON.
3. `global/bin/repo-guard:842-878, 1090` (blocker): Harden `gh_repo_view`: verify `expected["host"]` is GitHub (or reject non-GitHub hosts for `gh`), prevent flag injection on `slug`, verify `payload["nameWithOwner"]` matches `expected["path"]` case-insensitively, reject non-JSON stdout as exit 6, and classify non-auth/network/5xx `gh` failures as exit 6 instead of exit 7.
4. `global/bin/repo-guard:307-316` (should-fix before merge): Fix `git_branch()` for unborn HEAD (use `git symbolic-ref --short -q HEAD` before `rev-parse`), and commit an initial empty commit in `test-repo-guard.sh:124-131` so branch reporting and cross-project branch warnings are genuinely tested.
5. `global/bin/repo-guard:85-179, 408-409, 780-807` (should-fix before merge): Strip inline `#` comments on unquoted YAML values, preserve/normalize slug indentation on `bind` so 4-space files are not corrupted, and coerce `active` to `str` for all-numeric slugs.

Note on scope: as recorded in `docs/dev/REPO-001-code-summary.md:157-168`, Phase 1 enforcement wiring (`global/bin/hermes-delegate`, `global/skills/multi-model-pipeline/SKILL.md` rule 10, `global/bots/{dev,ui,product,ux}.md`, and bot-side first-session prompts) is out of scope for step 1 and remains required in a follow-up step before REPO-001 can close.
