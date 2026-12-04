## High-tier correction pass: all six items fixed, nothing committed

**Files changed in this pass**
- `global/bin/repo-guard`: `check` now skips with `delegate`'s note in Orca sessions; empty git output is guarded; `--workdir` accepts a linked worktree of the bound checkout.
- `global/bin/tests/test-repo-guard.sh`: added cases 50 and 51, and unset any inherited `ORCA_AGENT_SESSION_ID` so the other cases still test the guard.
- `global/bots/souls.json`: restored `--source orca` and `--source hermes`; added the `#### Dev rules` pointer to Orca Dev.
- `global/standards/app-AGENTS.md`: corrected the headless Notion credential text; the path is now `~/code/<app>` only.
- `global/config/models.env`: dropped the unused `PROJECTS_ROOT`.
- `global/bots/soul-template.md`: removed the matching `PROJECTS_ROOT` claim.
- `SKILL.md` and `bug-fix-pipeline.md`: the pending diff is kept as the review record, with no sha256 check on ship.
- `global/scripts/soulgen.py`: reordered headings now raise `ValueError` (not a bare `assert`, which `python -O` strips).
- `global/scripts/test_soulgen.py`: added one test for that.

**Before**
```
test-repo-guard.sh (before any edit):  49 cases, 0 failed
unittest (before any edit):            exit 0, Ran 25 tests, OK
todo.py add "x" --source '<orca|hermes>':
  error: argument --source: invalid choice: '<orca|hermes>' (choose from 'orca', 'hermes', 'cli')   exit=2
```
I reproduced the code bugs after editing, by reversing my `repo-guard` changes in a temp copy:
```
not ok 50 - Orca session skips check with the delegate note     expected exit 0, got 2
not ok 51 - workdir override on a linked worktree ... exits 0  expected exit 0, got 5
51 cases, 2 failed
empty git stdout, pre-fix git_common_dir("/tmp") -> /private/tmp
reordered headings, old slice -> ''
```

**After**
```
test-repo-guard.sh:        exit=0, 51 cases, 0 failed
  ok 50 - Orca session skips check with the delegate note
  ok 51 - workdir override on a linked worktree of the bound checkout exits 0
unittest:                  exit=0, Ran 26 tests, OK
todo.py '<orca|hermes>':   still rejected, exit=2 (expected); souls.json now has --source orca / --source hermes
test-delegate-fallback.sh: exit=0, checks passed: 171, failed: 0
soulgen write + --check:   exit=0, 13 WROTE, 13 OK (/tmp/soulgen-r4)
empty git stdout:          git_common_dir -> None
reordered headings:        soul-template.md: '## Replies' must come before '## Never'
repo-guard check (Orca):   note: repo guard skipped (...)   exit=0
```
The doc fixes (items 3–5) are wording only. I checked them with `grep`: no `PROJECTS_ROOT`, `apps/<app>` or `<orca|hermes>` remains in `global/standards`, `global/config` or `global/bots`. The pending-diff rule now appears in §7 Scope, §7 Rules, §8 Review and Stage 6.

**`git diff --stat`:** 25 files, 251 insertions, 431 deletions, cumulative with earlier passes. This pass edited only the files listed above. `orca-kit-lib.sh` shows as modified from earlier work; I did not touch it.

**Choices to check**
- The Orca skip is in `cmd_check`, not `do_check` as the task said. `bind`, `show` and `status` also call `do_check`, and would have reported everything as passing.
- In an Orca session, `check` skips entirely, matching `delegate` and Standing Rule #10. Exits 3, 4 and 5 are unchanged outside Orca, but do not fire inside it. If mismatches should still block Orca bots, this needs changing.

**Left open**
- Whether `~/code/*` checkouts or symlinks exist on the Hermes VPS is unknown. Confirm before deploying the generated `SOUL.md` files there.
- The security finding (#1) and the unused helpers in `orca-kit-lib.sh` belong to the ★ pass.
- I did not run `test-delegate-newfile-guard.sh` or `test-notion-update-page.py`, and wrote no task log, since `docs/logs/` was off limits.
