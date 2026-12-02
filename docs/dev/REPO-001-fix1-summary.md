I've read all inputs. Now let me run the baseline test suite and verify the two repros before editing.
Baseline is 22 cases, 0 failed. Now let me verify the repros and git behaviors in scratch.
The pushurl and pushInsteadOf repros work. Git strips a trailing newline from the URL at config time, so let me check how to build the trailing-whitespace fixture.
A trailing space inside a quoted config value survives git's parser, so I can fixture trailing whitespace on the remote side. Now I'll make the code edits, starting with the YAML parser fixes.
Now the parse_binding restructure: dedupe the return blocks, coerce active to str, and discard blocks on non-2-space slug indentation.
Now normalize_remote, plus the redact and userinfo-strip helpers.
Now git_branch (unborn HEAD) and find_child_repo (any depth).
Now the shared origin-URL helpers and the scan_duplicates update.
Now available_entries, resolve_project, gather_warnings, and find_workdir_conflict.
Now make_result, do_check, and emit_check.
Now emit_check's dead fallback loop and yaml_format numeric quoting.
Now the gh_repo_view hardening (B2).
Now validate_bind_workdir (shared origin helper).
Now cmd_check: drop the second project.yaml read and the duplicated default_scan_roots fallback.
Now cmd_bind: the pending overwrite guard, userinfo stripping, gh call signature, and post-write check exit code.
Now cmd_show: JSON error object for unknown --project.
That failure is the old constant-slug gh stub colliding with the new nameWithOwner check - the stub must be keyed by the requested slug per the fix brief. Now I'll update the test file: stub, make_repo initial commit, stdout-only assert_has, and assert_err.
Let me verify pushInsteadOf alone (without an explicit pushurl) rewrites the push URL.
Confirmed. Now I'll append the new test cases before the summary block.
Bug in my test helper: `write_projects profile active` - I passed the active slug as the profile name. Fixing.
One sub-assertion in case 29 still exits 2. Let me isolate which normalization form fails.
All forms pass in isolation, so it's something inside the test case itself. Let me make an instrumented copy in scratch.
Found it: the trailing-whitespace sub-case at the end of case 29 still writes the wrong profile. Fixing in the real file.
All 36 pass. Now the two manual repros from the brief with the real binary.
Both repros pass. One cleanup: do_check currently spawns the origin git calls twice (once directly, once inside origin_mismatch). Let me refactor so the collection helper runs once per path.
All green. Final checks: em dashes, diff summary, and re-running both repros after the refactor.
Both files are untracked as expected (prior workers never committed). Final repro runs:
That hit the cross-profile workdir guard from the earlier run (exit 8, correct behavior). Clean rerun with a fresh workdir:
**Files changed**

- `global/bin/repo-guard` (edited in place, no rewrite): 
  - B1 push-URL bypass: new shared helpers `origin_urls` (all fetch URLs via `git remote get-url --all origin` plus all push URLs via `git remote get-url --push --all origin`), `origin_mismatch`, and `origin_has_canon`; `do_check`, `validate_bind_workdir` and `scan_duplicates` all use them, so any fetch or push URL differing from the bound canon exits 3 naming "fetch URL" or "push URL".
  - B2 `gh_repo_view` hardening: requires normalized host `github.com` (exit 6 otherwise), rejects slugs not matching `^[A-Za-z0-9][A-Za-z0-9._-]*/[A-Za-z0-9._-]+$` before calling gh, compares `payload["nameWithOwner"]` to the slug case-insensitively (exit 7 on mismatch), classifies auth phrases and everything non-not-found as exit 6 with a clear not-found signature (`could not resolve to a repository`, `http 404`, `not found`) keeping 7, and invalid JSON on exit 0 is now exit 6, never success.
  - B3 `git_branch`: `git symbolic-ref --short -q HEAD` first (works on unborn HEAD), fallback `rev-parse --verify -q HEAD` to detect detached.
  - B4 YAML: inline `#` comments stripped from unquoted scalars (never inside quotes) via `split_yaml_comment`; chose normalization: `parse_binding` discards verbatim blocks when slug indentation is not 2 spaces, so `bind` re-renders the whole file at 2 spaces preserving values.
  - B5: `active` coerced to str (`_slug_text`), `yaml_format` quotes numeric-looking strings, `bind --pending` now refuses an existing slug without `--force` (exit 8), `cmd_bind` returns the post-write `do_check` code, `show --json` with unknown `--project` emits the JSON error object, `expanduser` added in `gather_warnings` and `find_workdir_conflict`, enclosing workdir detection is recursive at any depth (`find_child_repo` walk, depth cap 6) so 2+ levels above returns 5, `all_bound_projects()` called once in `gather_warnings`, `exc.available` passed through as `_available_entries` (second `project.yaml` read and emit fallback removed), dead code removed (unused `owner`/`repo` keys, unused `status` key, unused `cwd` param, duplicate parse_binding return, unreachable scan try/except, duplicated default_scan_roots). Review blocker 2 was NOT implemented as written per the orchestrator premise check (it was verified false); instead userinfo is stripped entirely from the stored `github_repo` (`strip_userinfo`) and origin/URLs are redacted on output (`redact_url`, plus `rsplit("@")` fix in normalize).
- `global/bin/tests/test-repo-guard.sh`: kept all 22 cases (make_repo now commits an initial empty commit so branch detection is real; gh stub keyed by the requested slug so identity is testable; `assert_has` asserts on stdout only, added `assert_err`), added 14 new cases: pushurl mismatch 3, pushInsteadOf mismatch 3, credential-URL bind stores no userinfo/token and check 0, nameWithOwner mismatch 7 with no file, gh network failure 6, gh garbage JSON 6, normalization matrix (8 positive forms incl. quoted trailing-whitespace URL, plus app-extra and gitlab negatives), inline-comment binding 0, 4-space file second bind normalizes and both slugs check 0, `--pending` overwrite refused with file unchanged, unborn duplicate reports real branch, depth-2 enclosing 5, all-numeric slug 0.

**Verification**

- `bash global/bin/tests/test-repo-guard.sh`: 36 cases (22 existing + 14 new), 0 failed, exit 0.
- `python3 -m py_compile global/bin/repo-guard`: exit 0.
- Repro 1 (pushurl): fetch `https://github.com/acme/app.git`, push `https://github.com/acme/EVIL-OTHER-REPO.git` -> `repo-guard: origin push URL does not match bound repo: expected https://github.com/acme/app.git, actual https://github.com/acme/EVIL-OTHER-REPO.git`, exit 3.
- Repro 2 (credential URL): `bind --repo https://user:ghp_SECRETTOKEN@github.com/acme/app.git` exits 0, prints `bound: app https://github.com/acme/app.git -> ...`, stores `github_repo: https://github.com/acme/app.git`, 0 occurrences of the token in `project.yaml`, follow-up `check` exits 0.
- No em dashes added; no commit or push; `delegate`, `hermes-delegate`, `SKILL.md`, `global/bots/*.md` untouched.

**Left open**

- No task-log entry in `docs/logs/REPO-001.md`: this delegation allowed editing only the two code files, so the developer worker should append this step's entry per `global/process/task-logs.md`.
- Deliberately out of scope per the fix brief: argparse conversion, `ssh.github.com:443` host alias, non-default-port collision, `http` vs `https` scheme downgrade, profile-name regex hardening, flock for bind/unbind TOCTOU, `iter_bindings` hiding corrupt bindings, and the Phase 1 enforcement wiring (hermes-delegate hook, SKILL.md rule 10, bot lines).
