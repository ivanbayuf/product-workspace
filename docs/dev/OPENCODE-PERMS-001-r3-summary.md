Running the three delegate test suites now and waiting for completion.
All 3 offline test suites passed (`test-delegate-fallback.sh`: 224/224, `test-delegate-newfile-guard.sh`: 28/28, `test-repo-guard.sh`: 53/53). Waiting for the live `ds-flash` verification (`task-15`) to complete.
Applied the 4 round-3 fixes from [2026-12-04-agy-neon-17.md](file:///Users/ivanbayu/code/product-workspace-opencode-perms-001/docs/dev/critiques/2026-12-04-agy-neon-17.md).

### Files changed
- [orca-kit-lib.sh](file:///Users/ivanbayu/code/product-workspace-opencode-perms-001/global/bin/orca-kit-lib.sh#L211-L255): Removed `"*":"allow"` from `oc_bash` so host `permission.bash` rules are preserved; narrowed `"git * commit *"` / `"git * push *"` to `"git -* commit *"` / `"git -* push *"` and added `"rtk git -* commit *"` / `"rtk git -* push *"` with the 1-line `shortcut:` comment; captured `oc_top` separately and used logical `pwd` fallback for `oc_root` (preserving symlinked non-git logical+canonical paths); denied `edit` when `oc_top` is empty and `oc_gcd` is non-empty (`.git/` and bare repos).
- [test-delegate-fallback.sh](file:///Users/ivanbayu/code/product-workspace-opencode-perms-001/global/bin/tests/test-delegate-fallback.sh#L854-L931): Updated case 47 `bash_deny_47` and added no-`"*:allow"` check; updated case 48 to write `$d/kit/models.env`, `mkdir -p` the special-character `q_proc`/`q_tmp` dirs, and test `json_esc` on `\`, `\t`, and `\n` plus updated `bash` rules; added case 49 testing symlinked non-git `edit` (both logical and canonical paths) and `.git/` `edit` fail-closed (`"edit":"deny"`).

### Verification
- `bash global/bin/tests/test-delegate-fallback.sh`: exit 0 (`checks passed: 224, failed: 0`, `ALL CASES PASS`).
- `bash global/bin/tests/test-delegate-newfile-guard.sh`: exit 0 (`checks passed: 28, failed: 0`, `ALL CASES PASS`).
- `bash global/bin/tests/test-repo-guard.sh`: exit 0 (`53 cases, 0 failed`).
- Live `./global/bin/delegate ds-flash "Run 'git log -n 1 --grep=SCOPE-001 --oneline' and 'git grep -n commit global/bin/orca-kit-lib.sh | head -n 3' and quote the output. Do not edit any files." --out .scratch/ocperm-live3.md --task OPENCODE-PERMS-001`: exit 0 in 26s (`opencode-go/deepseek-v4.1-flash` quoted `499b83a SCOPE-001: ...` and lines 255/272 of `orca-kit-lib.sh`); `.scratch/ocperm-live3.md` removed afterward. Note: `delegate` stripped `===END===` or `ds-flash` omitted it in `.scratch/ocperm-live3.md` (not present in the file).

### Left open / not checked
- VPS `opencode.jsonc` rules and live `opencode` `edit`-mode enforcement were not checked here.
