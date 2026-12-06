# PIPE-050 read-only review

I read the diff, the changed regions of `orca-kit-lib.sh` and `delegate`, and the worker summary. I ran one `grep` on `delegate` to check how `ins_nl` is built and passed. I did not edit any file. The test results below come from the orchestrator's pasted output, not from my own runs.

## Requirement checks

1. **`--add-dir` for every non-OpenCode alias.** Pass.
   - `orca-kit-lib.sh:400-420` builds `add_dirs` from `ins_arg` through `opencode_in_folders`. That function returns the parent dir of a file, the folder itself for a directory, and both the logical and real forms.
   - Dedup uses a newline-delimited `seen_dirs` check, so logical and real dirs that match collapse to one flag.
   - `add_dirs` stays empty when `--in` is absent.
   - Each path is wrapped as `'$(sq ...)'`, which is safe for quotes and spaces.
   - `$add_dirs` is added to all 10 non-OpenCode branches (`orca-kit-lib.sh:443-452`).

2. **Read/edit modes.** Pass.
   - Read mode now sets `cl="--permission-mode plan"` (`:397`).
   - `cx` keeps `--sandbox read-only` / `workspace-write`, and `ag` keeps `--mode plan` / `accept-edits` unchanged.
   - `--allowedTools` is still appended at `:432`, after `--permission-mode`. The model flags, redirection and `${ce}` key-stripping wrapper are unchanged.
   - The OpenCode branch (`:453-460`) is unchanged.

3. **`guard_in_paths` applies to all aliases.** Pass.
   - The alias early-return is removed (`orca-kit-lib.sh:268-270`).
   - The root, home (clean/logical/real), `.env` and in-repo skip logic and the `die` message are untouched.
   - `delegate:109` still passes `"$a $fbl"`, so `--fallback` aliases are covered. The guard now runs for any alias, so `$fbl` no longer affects it.

4. **Missing `--in`.** Pass.
   - `delegate:101-108` dies with `--in path does not exist: <path>`. The check sits after the `--out` vs `--in` check and before `guard_in_paths`, `task_log` (`:122`) and any model run, so the `--out` check still works.
   - [FOLLOW-UP] `delegate:94` runs `mkdir -p` on the `--out` directory before the new check. A missing `--in` can therefore leave an empty output directory behind. The same happens for any earlier `die`, and the task text only requires no model run, log entry or guard.
   - [FOLLOW-UP] The check uses `[ -e ]` on the raw value, which is relative to the `$PWD` of `delegate`. This matches the `iabs="$PWD/$i"` logic above it. Paths containing spaces already break the existing `for i in $ins` loop. `ins_nl` is newline-safe, so the new check is not affected.

5. **Tests.** Mostly pass, with some gaps. Cases 58–61 are in `test-delegate-fallback.sh` and no existing case is deleted or changed.
   - Case 58 checks all 14 aliases. The four OpenCode aliases get an `OPENCODE_PERMISSION` allow entry. The ten non-OpenCode aliases get `--add-dir '<real ext dir>'`. It also checks `plan` vs `acceptEdits` for claude, the codex sandbox flag ordering, and the agy mode flags. Each of these fails if the new code is reverted, because `--add-dir` was absent before and claude read mode had an empty `cl`.
   - Case 58 also checks that claude, codex and agy omit `--add-dir` without `--in`. This is **vacuous**: the pre-change code never emitted `--add-dir`, so the check passes with the source reverted. It guards against future regressions only. Not blocking.
   - Case 59 dedup: three inputs (`a.md`, `b.md`, `a.md`) in one dir give a count of exactly 1 for claude, codex and agy. A revert would give 0, so the check is not vacuous.
   - Case 59 quoting: `bash -n -c "$cmd"` plus a check that `--add-dir` is present. Not vacuous. `bash -n` only checks syntax, so it does not prove the quote is escaped correctly, but `$d59/sp 'q' dir` does exercise the `sq` path.
   - [FOLLOW-UP] The dedup case only covers same-dir duplicates. It does not cover the logical/real symlink dedup that the task mentions. A symlinked `--in` is exercised in the guard case (60) only, not in dedup.
   - Case 60 calls `guard_in_paths` directly with `claude`. `/`, a fake `$HOME`, and a path through a `$HOME` symlink all exit 1 with the expected reason text. With the source reverted, a `claude` alias would return 0, so these checks are not vacuous.
   - [FOLLOW-UP] Case 60 tests the guard function directly. No case runs `delegate` end to end with a non-OpenCode alias on a `/` or `$HOME` input. No case covers the `.env` rule or the `--fallback` path for a non-OpenCode alias. The existing OpenCode guard tests (cases up to 57) still pass and keep covering the logic itself.
   - Case 61 runs `delegate claude` with a missing `--in`. It checks a non-zero exit, that stderr names the file, that the stub call log is empty, and that no `C61.md` log is written. Not vacuous: with the source reverted, the stub would be called or a log would be written.
   - One weakness: the "never calls model" check compares an empty string to the call log. If the stub harness failed to record calls at all, it would also pass. The earlier stderr check on the filename is the stronger signal.

6. **CLI flag placement and validity.**
   - claude: `claude --model M --permission-mode plan --allowedTools '…' --add-dir '…' -p "$(cat …)"`. The flags come before `-p` and the prompt, and I see no collision. `--add-dir <directories...>` is variadic. The argv sits directly before `-p`, which is a flag and ends the variadic list, so the prompt is not swallowed.
   - codex: `codex exec --sandbox … --add-dir '…' [--profile …] --output-last-message … "$(cat …)"`. The flags come before the positional prompt.
   - agy: `agy --model M --mode … --dangerously-skip-permissions --add-dir '…' --print "$(cat …)"`. The `--add-dir` args are followed by `--print`, which ends the repeatable list before the prompt.
   - Flag validity relies on the orchestrator's `--help` output and I did not re-check it.
   - [FOLLOW-UP] Real CLI behavior is unverified. The worker states that no live `claude`, `codex` or `agy` run was done. Any variadic-parsing interaction with `-p` or `--print` is therefore unconfirmed, though the structure looks fine.

7. **Scope.**
   - Only the three target files are changed, per the diff stat. No commits.
   - The `oc_aliases` second parameter was removed from the body of `guard_in_paths`, while the caller still passes it. This is harmless because shell ignores extra args. The `oc_` prefixed variable names are legacy and acceptable.

8. **Behavior equivalence.**
   - The guard's error text is unchanged, and the new die message is the only new one.
   - Two intentional behavior changes are part of the task and are not regressions:
     - Claude read mode now passes `--permission-mode plan`, where it previously relied on `-p` refusing edits.
     - The guard now blocks non-OpenCode runs with `--in /` or a home-level dir, and `--in` paths that don't exist.
   - [FOLLOW-UP] Existing callers that pass a non-existent `--in` path to any alias now fail early. Case 61 pins this behavior and the orchestrator's suites pass, so this is intended.

## Check output vs worker claims

- `bash -n` OK, case count 324 passed with 0 failed, `test-delegate-newfile-guard.sh` 28/0, `test-repo-guard.sh` 53 cases with 0 failed, `test-round-limit.sh` 33/0, and the diff stat of 131 insertions and 19 deletions all match the worker summary and the orchestrator's output.

## Findings summary

- [FOLLOW-UP] `orca-kit-lib.sh:268` / `test-delegate-fallback.sh` case 58. The "no `--in` omits `--add-dir`" assertions pass vacuously and only guard against future regressions.
- [FOLLOW-UP] Case 59. It has no symlink-based dedup test (logical vs real dir).
- [FOLLOW-UP] Case 60. The guard is tested only through a direct function call. No case covers `delegate` end to end, `.env` or `--fallback` for a non-OpenCode alias.
- [FOLLOW-UP] `delegate:94`. `mkdir -p` of the output directory runs before the new `--in` existence check.
- [FOLLOW-UP] Live CLI behavior of the new flags is unverified. The worker ran stub tests only.

No [BLOCKING] issues found.

VERDICT: pass
