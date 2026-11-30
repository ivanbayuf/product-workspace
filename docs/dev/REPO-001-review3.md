## 1. Blockers

1. **Guard silently skipped via PATH symlinks and fails open when missing** (`global/bin/delegate:149,166-167`, `global/bin/hermes-delegate:16-18`)
   - `delegate` locates `repo-guard` with `guard_bin="$(dirname "$0")/repo-guard"` without resolving symlinks (`hermes-delegate` also uses `cd "$(dirname "$0")" && pwd` without `-P`). On this host, `~/.local/bin/delegate` and `~/.local/bin/hermes-delegate` are symlinks into `global/bin/`, while `~/.local/bin/repo-guard` does not exist.
   - When `[ ! -x "$guard_bin" ]`, `delegate:166-167` prints `note: repo-guard not found, guard skipped` and runs the `--edit` step anyway (fail-open). Any `delegate --edit` or `hermes-delegate --edit` invoked from `PATH` will silently bypass the guard until a symlink is added, and any missing/non-executable `repo-guard` fails open.
   - Fix: resolve the real directory of `$0` (symlink-following) to find `repo-guard`, and fail closed (exit non-zero, log `blocked`) if `repo-guard` is missing or not executable.

2. **Wrong-repo edits pass the guard when invoked from a different checkout** (`global/bin/delegate:74,169-173,219`, `global/bin/repo-guard:719-755`)
   - `delegate` computes `root="$(repo_root)"` (the git toplevel of `$PWD`) and runs the editing worker inside `( cd "$root" && ... )` (`delegate:219`).
   - However, `delegate:169-173` calls `repo-guard check --profile "$guard_profile" [--project "$proj"]` without passing `--workdir "$root"` or checking that `$root` equals the bound workdir.
   - Because `do_check` (`repo-guard:719`) inspects `entry["workdir"]` on disk and ignores `$PWD` once a project is selected (via `--project`, `REPO_GUARD_PROJECT`, `active`, or single-project fallback), running `delegate --edit` from `/home/ubuntu/apps/voice-transcriber` while bound to a clean `/home/ubuntu/apps/heartbreak-recovery` returns exit 0 (`guard: ok (heartbreak-recovery)`) and edits `/home/ubuntu/apps/voice-transcriber`.
   - Furthermore, even if `--workdir "$root"` were passed, `repo-guard:719,748` overwrites `workdir = workdir_override or entry.get("workdir")` and compares `realpath(toplevel) != realpath(workdir)` against the override itself instead of against `entry.get("workdir")`, so a different checkout of the same origin outside scan roots would still pass.
   - Fix: pass `--workdir "$root"` from `delegate` AND in `repo-guard` compare `realpath(toplevel)` of `workdir_override` against `realpath(entry["workdir"])` (exit 5 on mismatch).

3. **Named Hermes profiles double-nest `project.yaml` and silently skip the guard** (`global/bin/repo-guard:62-83,552-579`, `global/bin/delegate:158-163,169-173`)
   - Hermes sets `HERMES_HOME=<root>/profiles/<name>` for named profiles (`hermes_cli/main.py:656`, `hermes_cli/profiles.py:2456`, `hermes_cli/gateway.py:1267`).
   - `repo-guard`'s `hermes_home()` (`repo-guard:62-63`) returns `HERMES_HOME` verbatim without stripping a trailing `/profiles/<name>`. `binding_path(profile)` (`repo-guard:76-82`) then appends `profiles/<name>/project.yaml`, resolving to `<root>/profiles/<name>/profiles/<name>/project.yaml`.
   - Because that nested file does not exist, `repo-guard check --profile <name>` exits 2 with `no binding for profile '<name>'`, and `delegate:179-180` matches that text and silently skips the guard for every named profile (even when `--profile`, `HERMES_PROFILE`, `HERMES_PROFILE_NAME`, or `HERMES_SESSION_PROFILE` is set).
   - The same root cause also makes `repo-guard check` (without `--profile` or env vars) resolve `"default"` instead of `<name>` (`repo-guard:66-73` does not check `HERMES_HOME`), makes `bind --profile <name>` inside a named profile write to the wrong nested directory, and blinds `iter_bindings()` (`repo-guard:552-579`) to sibling profiles for cross-profile conflict and branch-collision warnings.
   - Fix: normalize `hermes_home()` in `repo-guard` to strip a trailing `/profiles/<name>` back to `<root>`, and infer the profile name from that stripped `<name>` in `resolve_profile()` after `HERMES_SESSION_PROFILE` and before `"default"`.

4. **Token persisted to `project.yaml` for `http://<token>@github.com/...` URLs** (`global/bin/repo-guard:347-355,1255-1258`)
   - `strip_userinfo()` (`repo-guard:352`) only strips colon-less userinfo when `scheme.lower() == "https"`, skipping `"http"`.
   - `normalize_remote()` (`repo-guard:286`) accepts `http`, and `gh_repo_view()` only validates `host == "github.com"`, so `repo-guard bind --repo http://ghp_SECRET@github.com/acme/app.git --workdir ...` succeeds and writes `http://ghp_SECRET@github.com/acme/app.git` verbatim into `project.yaml`.
   - An unparseable `http://ghp_SECRET@bad` URL also leaks the raw token in stderr at `repo-guard:1258`.
   - Fix: strip userinfo for `scheme.lower() in ("https", "http")` in `strip_userinfo()`, and wrap `repo` in `redact_url(repo)` at `repo-guard:1258`.

## 2. Step 2 wiring check (`global/bin/delegate:147-193`)

- **Profile resolution order:** `delegate:153-165` checks `--profile` -> `HERMES_PROFILE` -> `HERMES_PROFILE_NAME` -> `HERMES_SESSION_PROFILE` -> basename of `HERMES_HOME` when parent is `profiles` -> `default`. The order matches the intent, but it diverges from `repo-guard:66-73` (which lacks the `HERMES_HOME` fallback) and breaks whenever `HERMES_HOME` actually points at `.../profiles/<name>` because `delegate` forwards `--profile <name>` without normalizing `HERMES_HOME` (Blocker 3).
- **Exit-code handling:**
  - Exit 0 (`delegate:174-176`): prints `guard: ok (<project>)` and proceeds, but silently drops any `repo-guard: warning:` lines emitted on exit 0 (including cross-project branch collision warnings).
  - Non-zero (`delegate:177-190`): skips the guard if `$guard_out` matches `*"no binding for profile '$guard_profile'"*` without checking `[ "$guard_st" -eq 2 ]`. Gate the skip explicitly on `[ "$guard_st" -eq 2 ]`.
  - Other exit 2 causes (`status: pending`, ambiguous multi-project, unknown `--project`) and exits 3, 4, 5, 6 (corrupt binding, missing `git`, invalid profile) print `$guard_out`, append a `Status: blocked` log entry, and exit with `$guard_st` before calling any model.
- **Fail closed vs fail open:**
  - Fails closed on `repo-guard` exits 2 (other than missing binding), 3, 4, 5, and 6.
  - **Fails open** when `repo-guard` is missing or not executable (`delegate:166-167`), which triggers immediately when `delegate` or `hermes-delegate` is invoked through `~/.local/bin/` symlinks (Blocker 1).
  - **Fails to guard the actual target checkout** because `$root` is never passed or compared against the bound workdir (Blocker 2).

## 3. Risky test gaps

- `delegate` invoked via a symlink (as installed in `~/.local/bin/`) and missing/non-executable `repo-guard` are not tested.
- `delegate --edit` from a wrong checkout directory when the bound `workdir` itself is valid is not tested (`test-delegate-fallback.sh` G1/G5 only fail because `$GUARD/wd` has a wrong origin; with a valid `$GUARD/wd`, G1/G5 would falsely edit `$SB/repo`).
- `HERMES_HOME` pointing at `.../profiles/<name>` is not tested in either `test-repo-guard.sh` or `test-delegate-fallback.sh`.
- `repo-guard check --workdir <path>` has zero test coverage in `test-repo-guard.sh`.
- `repo-guard bind --repo http://<token>@github.com/...` is not tested.
- `test-delegate-fallback.sh` only exercises guard exit 3 and exit 2 (missing binding); it does not cover exit 0 (`guard: ok` plus warnings), exit 2 (`pending`, ambiguous, unknown `--project`), exit 4, exit 5, or exit 6 (corrupt `project.yaml`).
- Test isolation leak in `test-delegate-fallback.sh:69-76,283,321,348-357`: `run_d` (which runs `--edit` cases 17 and 20) does not isolate `HERMES_HOME` or unset `HERMES_PROFILE*`/`HERMES_SESSION_PROFILE`, and `run_g` does not unset `HERMES_SESSION_PROFILE`. Once real bindings exist on the host, cases 17 and 20 can fail against host state.

## 4. Verdict

FIX-FIRST

1. Fix `global/bin/delegate:149,166-167` (and `hermes-delegate:16` if needed): resolve symlinked `$0` to locate `repo-guard` reliably, and fail closed (block edit, non-zero exit, `blocked` log) when `repo-guard` is missing or not executable.
2. Fix `global/bin/delegate:169-173` and `global/bin/repo-guard:719-755`: pass `--workdir "$root"` from `delegate`, and have `do_check` verify that `realpath(toplevel)` of the checked workdir equals `realpath(entry["workdir"])` (exit 5 otherwise).
3. Fix `global/bin/repo-guard:62-83`: strip trailing `/profiles/<name>` in `hermes_home()` and infer that profile name in `resolve_profile()` after `HERMES_SESSION_PROFILE`, so named Hermes profiles work without double-nesting.
4. Fix `global/bin/repo-guard:352,1258`: strip userinfo for `http` as well as `https` in `strip_userinfo()`, and redact `repo` in the parse-error message.
5. Tighten `global/bin/delegate:174-189`: require `[ "$guard_st" -eq 2 ]` before allowing the no-binding skip, and surface any `repo-guard: warning:` lines on exit 0.
6. Add regression tests for items 1 to 5 and isolate `HERMES_HOME`/`HERMES_PROFILE*`/`HERMES_SESSION_PROFILE` in `run_d` and `run_g` in `global/bin/tests/test-delegate-fallback.sh`.
