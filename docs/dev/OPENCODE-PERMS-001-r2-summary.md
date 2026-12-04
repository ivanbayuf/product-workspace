Running the three delegate test suites now and waiting for completion.
Live `ds-flash` verification is running; waiting for it to finish.
## Files changed

- [orca-kit-lib.sh](file:///Users/ivanbayu/code/product-workspace-opencode-perms-001/global/bin/orca-kit-lib.sh): Escaped `\`, `"`, and `0x00–0x1F` in `json_esc()` via `perl -pe`; switched `headless_cmd()` OpenCode output to `printf '%s\n'`; updated `opencode_perm_json()` to emit both logical and `pwd -P` targets for `PROCESS_DIR`, `/tmp` (plus `/private/tmp`), and `TMPDIR`, keep custom non-`/global` `PROCESS_DIR`, add `<git-common-dir>/*` only when outside `oc_root_real`, confine non-git `edit` mode to `oc_root_real#/}/*` (plus logical `oc_root` if different, or `"deny"` at `/`), and deny `git commit`/`git push` (including `git * ...` and `rtk git ...`) in both `read` and `edit` modes with a `shortcut:` comment.
- [test-delegate-fallback.sh](file:///Users/ivanbayu/code/product-workspace-opencode-perms-001/global/bin/tests/test-delegate-fallback.sh): Added `$d/kit/models.env` and `--model` checks for `ds-flash`, `glm-flash`, `glm`, and `luna-oc`, `bash` commit/push deny checks in both `read` and `edit` modes, and a `git worktree add` linked-worktree assertion in case 47; updated case 48 to test `edit` mode in `$d/nongit` (inside `$SB` with `GIT_CEILING_DIRECTORIES="$d"`), custom non-`/global` `PROCESS_DIR`, and `/private/tmp/*`.

## Verification

- `bash global/bin/tests/test-delegate-fallback.sh` — `checks passed: 218, failed: 0` (`ALL CASES PASS`).
- `bash global/bin/tests/test-delegate-newfile-guard.sh` — `checks passed: 28, failed: 0` (`ALL CASES PASS`).
- `bash global/bin/tests/test-repo-guard.sh` — `53 cases, 0 failed`.
- `./global/bin/delegate ds-flash "Read the first 3 lines of /Users/ivanbayu/code/product-workspace/global/standards/app-AGENTS.md and run mkdir -p /private/tmp/ocperm-probe && rmdir /private/tmp/ocperm-probe. Quote the 3 lines. Do not edit any files." --out .scratch/ocperm-live2.md --task OPENCODE-PERMS-001` — exited `0` in 14s; quoted the first 3 lines of `app-AGENTS.md` and reported `PROBE_OK` under `/private/tmp` without an `external_directory` block (`.scratch/ocperm-live2.md` removed afterward).

## Left open

- Critique item 5 (VPS `opencode.jsonc` rules vs `"*":"allow"` deep-merge) was not in scope for this round.
