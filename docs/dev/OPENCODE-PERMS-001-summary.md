Launched the live `ds-flash` verification (`./global/bin/delegate ds-flash ...`); waiting for it to finish. All three offline test suites (`test-delegate-fallback.sh`, `test-delegate-newfile-guard.sh`, and `test-repo-guard.sh`) passed.
## Files Changed
- [orca-kit-lib.sh](file:///Users/ivanbayu/code/product-workspace-opencode-perms-001/global/bin/orca-kit-lib.sh#L207-L234) — Added Bash 3.2–compatible `json_esc()` and `opencode_perm_json()` (safely resolving repo root via `git rev-parse --show-toplevel 2>/dev/null || pwd -P`), allowing `external_directory` for `global/*`, `<git-common-dir>/*`, `/tmp/*`, and `${TMPDIR%/}/*`, denying `edit` and `git commit`/`git push` in `read` mode while restricting `edit` to the worktree (denying `..`, `../*`, `.git`, `.git/*`) in `edit` mode, and injecting `OPENCODE_PERMISSION` in `headless_cmd()` for `luna-oc|ds-flash|glm-flash|glm` only.
- [test-delegate-fallback.sh](file:///Users/ivanbayu/code/product-workspace-opencode-perms-001/global/bin/tests/test-delegate-fallback.sh#L832-L883) — Added cases 47 and 48 verifying `OPENCODE_PERMISSION` emission, `read` vs `edit` rules, exclusion of `codex`/`claude`/`agy`, quote/space-safe JSON + `bash -n` round-tripping, and non-git directory handling.

## Verification
- **Reproduced before fix:** `headless_cmd ds-flash /tmp/pf.txt /tmp/out.md read /dev/null` emitted `opencode run --model opencode-go/deepseek-v4.1-flash "$(cat -- '/tmp/pf.txt')" > '/tmp/out.md'` without `OPENCODE_PERMISSION`.
- **`bash global/bin/tests/test-delegate-fallback.sh`**: exit 0 (`checks passed: 209, failed: 0`, `ALL CASES PASS`).
- **`bash global/bin/tests/test-delegate-newfile-guard.sh`**: exit 0 (`checks passed: 28, failed: 0`, `ALL CASES PASS`).
- **`bash global/bin/tests/test-repo-guard.sh`**: exit 0 (`53 cases, 0 failed`).
- **Live verification (`./global/bin/delegate ds-flash ... --out .scratch/ocperm-live.md --task OPENCODE-PERMS-001`)**: exit 0 in 31s (`✓ ds-flash done in 31s`); quoted the first 3 lines of [app-AGENTS.md](file:///Users/ivanbayu/code/product-workspace/global/standards/app-AGENTS.md) and confirmed `mkdir -p /tmp/ocperm-probe && rmdir /tmp/ocperm-probe` succeeded. Removed `.scratch/ocperm-live.md` afterward.

## Notes & Risks
- Skipped live-testing `edit` mode (`--edit`) against an external path and did not run `glm-flash`/`luna-oc`/`glm` live; `read` mode still permits non-`commit`/`push` bash commands (e.g. `rm`/`mkdir` for `/tmp` probes) since OpenCode's `bash` permission matches command prefixes rather than resolved paths.
