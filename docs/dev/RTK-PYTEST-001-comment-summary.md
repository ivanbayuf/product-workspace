### Files Changed
- [global/bin/orca-kit-lib.sh](file:///home/ubuntu/code/worktrees/notion-002-fixes/global/bin/orca-kit-lib.sh#L274-L275): added a comment line explaining that rtk rewrites both `python3 -m pytest` and `pytest` to `rtk pytest`, which is why both forms are listed in edit-mode `allowedTools`.

### Original Comment Lines
From [global/bin/orca-kit-lib.sh](file:///home/ubuntu/code/worktrees/notion-002-fixes/global/bin/orca-kit-lib.sh#L272-L274) (read alongside [docs/logs/RTK-PYTEST-001.md](file:///home/ubuntu/code/worktrees/notion-002-fixes/docs/logs/RTK-PYTEST-001.md)):
> # Edit steps may run only these checks; anything else (commit, push, rm, curl, env...) is denied in -p.
> # shortcut: pytest/unittest/test-*.sh run code the worker can edit, so keys.env is also dropped below; a real sandbox is the upgrade.
> # The rtk hook (Mac) rewrites git/ls/grep to `rtk ...` before the permission check, so both forms are listed.

### Verification
`git diff -- global/bin/orca-kit-lib.sh`:

```diff
global/bin/orca-kit-lib.sh
@@ -272,6 +272,7 @@ headless_cmd() {
   # Edit steps may run only these checks; anything else (commit, push, rm, curl, env...) is denied in -p.
   # shortcut: pytest/unittest/test-*.sh run code the worker can edit, so keys.env is also dropped below; a real sandbox is the upgrade.
   # The rtk hook (Mac) rewrites git/ls/grep to `rtk ...` before the permission check, so both forms are listed.
+  # It also rewrites both `python3 -m pytest` and `pytest` to `rtk pytest`, so both forms are listed in edit-mode allowedTools.
   if [ "$mode" = edit ]; then
     for b in "git status:*" "git diff:*" "git branch --show-current" "ls:*" "grep:*"; do ct="$ct,Bash($b),Bash(rtk $b)"; done
     ct="$ct,Bash(python3 -m pytest:*),Bash(rtk bypass python3 -m pytest:*),Bash(rtk pytest:*),Bash(pytest:*),Bash(python3 -m unittest:*),Bash(bash global/bin/tests/test-*)"
```

not verified: comment-only change with no behavior change; no test suite run.

### Left Open
Skipped running shell/pytest suites because only a comment line was added; no behavior or risk introduced. Pre-existing modified/untracked `NOTION-002` files in the worktree were left untouched.
