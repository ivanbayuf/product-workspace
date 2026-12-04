## PARITY-001 ★ safety fix: all five defects fixed and verified, nothing committed

I reproduced every defect before fixing it, and every check passes after. Only the four allowed files changed.

**Files changed**
- `global/bin/orca-kit-lib.sh`:
  - **Item 1:** headless claude edit workers no longer get bare `Bash`. They now get only `git status`, `git diff`, `git branch --show-current`, `ls`, `grep`, `python3 -m pytest/unittest` and `bash global/bin/tests/test-*`. Each git, `ls` and `grep` rule is also listed with an `rtk ` prefix, because the `rtk` hook on this Mac renames those commands before the permission check.
  - **Item 1, secrets:** claude runs through `env -u` for every variable defined in `keys.env`, so the child never sees those keys. There is one `shortcut:` comment: pytest and the test scripts run code the worker can edit, so dropping the keys is the real defence until there is a sandbox.
  - **Item 3:** `pipeline-codex` is no longer picked just because it's on PATH. It is used only when `DELEGATE_CODEX_EXEC` is set.
  - **Item 4:** deleted `interactive_cmd()` and `open_tab()`. Nothing in `global/bin/` calls them any more. `ORCA_BIN` stays because `orca-kit-doctor` uses it.
- `global/bin/repo-guard`:
  - **Item 2:** inside Orca, `check` now skips only the "nothing bound" case (exit 2), with the same note. Exits 3, 4 and 5 still fire.
  - **Item 5:** `git_common_dir()` checks that the folder and its `.git` exist before calling git. A missing folder now gives "bound workdir not found: <path>" (exit 3). The same message replaces the old "is not a git checkout" when the bound workdir is missing.
- `global/bin/tests/test-delegate-fallback.sh`:
  - 14b now checks the exact `--allowedTools` value for edit mode and for read mode. It also runs a stub `claude` with a fake key in `keys.env` and confirms the child did not get it.
  - 14c now checks that `pipeline-codex` on PATH is ignored without the opt-in.
- `global/bin/tests/test-repo-guard.sh`:
  - New case 51: inside Orca, a wrong origin still exits 3, a duplicate clone 4, and a subfolder workdir 5.
  - New case 52: a missing workdir gives "bound workdir not found", both from the command line and from `scan_duplicates`.

**Before and after**

| Check | Before | After |
|---|---|---|
| Real `claude -p` edit worker in a scratch repo | Read the key's length (52 bytes) and ran `git commit` (commit `8555b4f` in a scratch repo, deleted afterwards) | Commands 1–7 ran; `printenv` of the key, `git commit`, `git status && git commit` and `curl` were denied; commit count stayed 1 → 1 |
| Key passed to the claude child (real `keys.env`, length only) | inherited | parent 51 bytes, child 0 bytes |
| `ORCA_AGENT_SESSION_ID=x repo-guard check` with a wrong origin | note printed, rc=0 | "origin fetch URL does not match…", rc=3 |
| `scan_duplicates` with a missing folder | `GuardError 6 git is not installed` | `GuardError 3 bound workdir not found: …/gone` |
| `test-delegate-fallback.sh` | 171 passed, 0 failed | 173 passed, 0 failed, ALL CASES PASS |
| `test-repo-guard.sh` | 51 cases, 0 failed | 53 cases, 0 failed |
| `unittest discover` | Ran 26, OK | Ran 26, OK |
| `soulgen` write + `--check` | all OK, rc=0 | all OK, rc=0 |
| `bash -n` / `py_compile` | — | both ok |

- The exact probe command was: `env -u OPENCODE_API_KEY -u NVIDIA_API_KEY -u NVIDIA_BASE_URL -u AGNES_API_KEY -u MCP_FIGMA_CONSOLE_API_KEY claude --model sonnet --permission-mode acceptEdits --allowedTools '<list above>' -p "$(cat prompt2.txt)"`.
- The first post-fix probe denied commands 1–5 because of the `rtk` rename. Adding the `rtk` forms fixed it, and the rerun is the result shown.
- `git diff --stat` still lists the earlier passes' uncommitted changes in other files, so it can't prove the scope on its own. A timestamp check of files changed since my first probe returns exactly the four files above.

**Remaining risk**
- **Test commands can still run anything.** An edit worker can write a test file and run it through pytest, unittest or `test-*.sh`, which means any command without a prompt, `git push` included. Its keys are gone, but only a real sandbox closes this.
- **`grep` can read files outside the repo,** so the worker could still read `keys.env` itself.
- **Figma MCP:** `MCP_FIGMA_CONSOLE_API_KEY` is now dropped for claude workers too. Only Notion is pre-approved, but if any worker relied on Figma MCP, it will now fail.
- **The VPS is untested.** It has no `rtk` hook, so it uses the plain rules; that path is untested there.

**Open items**
- **Hermes VPS codex calls:** codex calls there now need `DELEGATE_CODEX_EXEC=pipeline-codex` set in the VPS environment, for example its `models.env` (not in the repo). Until then they run plain `codex exec` as the ubuntu user, which `worker-operations/SKILL.md` says pipeline work should never do.
- **Task log:** the `docs/logs/PARITY-001.md` entry for this step is not written, because only the four files were in scope. The dev owner needs to add it.
- **Existing test bug:** case c29 in `test-repo-guard.sh` uses GNU-only `sed -i` and prints a harmless error on macOS. I left it alone.
