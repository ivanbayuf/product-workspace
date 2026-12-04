# Audit Report: `global/bin/` (`AUDIT-BIN-002`)

## Summary

Read-only audit of `global/bin/` (`delegate`, `repo-guard`, `orca-kit-lib.sh`, `critique`, `orca-kit-doctor`, `orca-kit-clean`, `notion-update-page`, and `global/bin/tests/`). Found 2 High-severity security/injection bugs, 5 Medium-severity correctness/data-integrity bugs, and 2 Low-severity bugs.

Note on VPS: `not verified: VPS unreachable in this environment`.

---

## Findings (ranked by severity)

### 1. [HIGH] Command injection via `eval` on unvalidated `--role` in `critique`
- **Location:** [critique](file:///Users/ivanbayu/code/product-workspace-audit-001/global/bin/critique#L15-L34)
- **Bug:** `--role` (`r`) is not validated against `product|ux|dev|ui` before being uppercased and interpolated into `eval "critics=\${$critics_var}"`.
- **Evidence:**
  ```sh
  $ bash global/bin/critique global/bin/critique --role 'x};echo INJECTED;#' --task AUDIT-BIN-002 2>&1 | head -n 5
  INJECTED
  error: no critics ran
  ```
- **Smallest fix:** Replace `eval` with a `case "$r"` lookup (`product) critics="$CRITICS_PRODUCT" ;; ux) critics="$CRITICS_UX" ;; dev) critics="$CRITICS_DEV" ;; *) die "unknown role '$r'" ;;`).

### 2. [HIGH] Shell command injection via single-quote breakout in `headless_cmd()` and `delegate`
- **Location:** [orca-kit-lib.sh](file:///Users/ivanbayu/code/product-workspace-audit-001/global/bin/orca-kit-lib.sh#L24-L29), [orca-kit-lib.sh](file:///Users/ivanbayu/code/product-workspace-audit-001/global/bin/orca-kit-lib.sh#L206-L248), [delegate](file:///Users/ivanbayu/code/product-workspace-audit-001/global/bin/delegate#L331)
- **Bug:** `run_limited` executes `$c` via `exec("bash", "-c", $c)`, and `headless_cmd` interpolates `$pf`, `$out`, and `$rl` inside single quotes (`'$out'`, `'$pf'`, `'$rl'`). A single quote in `--out`, `$KIT_HOME`, or `$root` (via `critique`'s `$outdir`) breaks out of the quotes and executes arbitrary shell commands.
- **Evidence:**
  ```sh
  $ bash -c '. global/bin/orca-kit-lib.sh; headless_cmd claude /tmp/pf.txt "/tmp/a'\'';echo PWNED;#.md" read'
  env -u OPENCODE_API_KEY -u NVIDIA_API_KEY -u NVIDIA_BASE_URL -u AGNES_API_KEY -u MCP_FIGMA_CONSOLE_API_KEY claude --model sonnet  --allowedTools 'mcp__claude_ai_Notion,mcp__Workers' -p "$(cat '/tmp/pf.txt')" > '/tmp/a';echo PWNED;#.md'
  ```
- **Smallest fix:** Add a shell-quoting helper (e.g. `sq() { printf "'%s'" "${1//\'/\'\\\'\'}"; }`) in `orca-kit-lib.sh` and use it for `$pf`, `$out`, `$rl`, and `$DELEGATE_TEST_RUN` instead of raw `'$var'`.

### 3. [MEDIUM] `delegate` new-file guard (`nf_guard`) fails to revert staged modifications
- **Location:** [delegate](file:///Users/ivanbayu/code/product-workspace-audit-001/global/bin/delegate#L388-L414)
- **Bug:** `nf_revert()` runs `git -C "$root" checkout -- "$1" 2>/dev/null || git -C "$root" restore --staged --worktree -- "$1" ...`. If `ds-flash` or `codex-ds` stages a modification to a tracked file (`git add f.txt`, status `M `), `git checkout -- f.txt` succeeds (exit 0) by copying the modified index entry to the worktree and never falls back to `git restore`, leaving the tracked file modified in the index and worktree.
- **Evidence:**
  ```sh
  $ bash -c 'T="$(mktemp -d)"; trap "rm -rf $T" EXIT; git init -q "$T/r"; git -C "$T/r" config user.email t@t; git -C "$T/r" config user.name t; echo "orig" > "$T/r/f.txt"; git -C "$T/r" add f.txt && git -C "$T/r" commit -q -m init; echo "modified" > "$T/r/f.txt"; git -C "$T/r" add f.txt; git -C "$T/r" checkout -- f.txt; echo "after_checkout=$(cat "$T/r/f.txt")"; echo "status=$(git -C "$T/r" status --porcelain)"'
  after_checkout=modified
  status=M  f.txt
  ```
- **Smallest fix:** In `nf_revert()`, unstage first or restore from `HEAD`: `git -C "$root" restore --staged --worktree --source=HEAD -- "$1" 2>/dev/null || { git -C "$root" reset -q HEAD -- "$1" 2>/dev/null; git -C "$root" checkout -- "$1" 2>/dev/null; } || true`.

### 4. [MEDIUM] `delegate` enters an infinite loop on a trailing option without a value
- **Location:** [delegate](file:///Users/ivanbayu/code/product-workspace-audit-001/global/bin/delegate#L50-L68)
- **Bug:** Option parsing uses `shift 2` without checking `$# -ge 2` or `|| die ...`. Since `set -e` is not enabled, a trailing `--out` (or any value-taking flag) fails `shift 2` and loops forever.
- **Evidence:**
  ```sh
  $ perl -e 'alarm 2; exec("bash", "global/bin/delegate", "codex", "hi", "--out")' >/dev/null 2>&1; echo "delegate_trailing_out_exit=$?"
  delegate_trailing_out_exit=142
  ```
- **Smallest fix:** Add a helper `need_val() { [ "$#" -ge 2 ] || die "$1 requires a value"; }` or `shift 2 || die "$1 requires a value"` in the `case` arms.

### 5. [MEDIUM] `notion-update-page` `cmd_revert` only reverts the baseline-refresh commit, leaving the `.md` and history changes intact
- **Location:** [notion-update-page](file:///Users/ivanbayu/code/product-workspace-audit-001/global/bin/notion-update-page#L848-L865), [notion-update-page](file:///Users/ivanbayu/code/product-workspace-audit-001/global/bin/notion-update-page#L1161-L1189)
- **Bug:** `cmd_update` creates two commits: Commit #1 (`commit_and_push` with the `.md` and `update-history.json` changes) and Commit #2 (`notion-update: <key> — refresh baseline` updating `.notion-update.json`). `cmd_revert` runs `git revert --no-edit head` on `HEAD` (Commit #2 only), leaving Commit #1's `.md` changes in git, and then ignores return codes on `git add -A`, `git commit`, and `git push` (lines 1185-1188).
- **Evidence:** Verified by reading [notion-update-page](file:///Users/ivanbayu/code/product-workspace-audit-001/global/bin/notion-update-page#L848-L865) and [notion-update-page](file:///Users/ivanbayu/code/product-workspace-audit-001/global/bin/notion-update-page#L1174-L1188); live Notion API revert was not executed.
- **Smallest fix:** Record the pre-update `git_base` and revert the range `last["git_base"]..head` (or revert both commits) and use `git_check` / check push exit code on the history cleanup commit.

### 6. [MEDIUM] `notion-update-page` `md_inline()` crashes with `AttributeError` on unclosed `[text](url`
- **Location:** [notion-update-page](file:///Users/ivanbayu/code/product-workspace-audit-001/global/bin/notion-update-page#L189-L193)
- **Bug:** `elif piece.startswith("[") and "](" in piece:` matches literal text like `[foo](bar` that was not matched by `pattern` (because it has no closing `)`), then `re.match(r"\[([^\]]+)\]\(([^)]+)\)", piece)` returns `None` and `m.group(1)` raises `AttributeError`.
- **Evidence:**
  ```sh
  $ python3 -c 'import importlib.machinery, importlib.util; loader = importlib.machinery.SourceFileLoader("nup", "global/bin/notion-update-page"); spec = importlib.util.spec_from_loader(loader.name, loader); nup = importlib.util.module_from_spec(spec); loader.exec_module(nup); nup.md_inline("[foo](bar")'
  AttributeError: 'NoneType' object has no attribute 'group'
  ```
- **Smallest fix:** Guard `m = re.match(r"\[([^\]]+)\]\(([^)]+)\)", piece)` with `if m:` before accessing `m.group(1)`.

### 7. [MEDIUM] `notion-update-page` `cmd_update` / `cmd_create` crash with `AttributeError` when `--from-draft` branch does not exist
- **Location:** [notion-update-page](file:///Users/ivanbayu/code/product-workspace-audit-001/global/bin/notion-update-page#L794-L797), [notion-update-page](file:///Users/ivanbayu/code/product-workspace-audit-001/global/bin/notion-update-page#L1074-L1077)
- **Bug:** `_tip(...)` returns `None` when neither `<from_draft>^{commit}` nor `origin/<from_draft>` resolves. `tip.startswith(req_hash)` then raises `AttributeError: 'NoneType' object has no attribute 'startswith'` instead of calling `die(...)`.
- **Evidence:** Verified by reading [notion-update-page](file:///Users/ivanbayu/code/product-workspace-audit-001/global/bin/notion-update-page#L792-L797) and [notion-update-page](file:///Users/ivanbayu/code/product-workspace-audit-001/global/bin/notion-update-page#L1072-L1077).
- **Smallest fix:** Check `if not tip: die("draft branch %s not found" % args.from_draft)` before `tip.startswith(req_hash)`.

### 8. [LOW] `critique` splits output paths on spaces when `$root` contains whitespace
- **Location:** [critique](file:///Users/ivanbayu/code/product-workspace-audit-001/global/bin/critique#L89)
- **Bug:** `pair="$(echo $outs | cut -d' ' -f$i)"` splits `$outs` on spaces, corrupting `out` whenever the repository path contains a space.
- **Evidence:** Verified by reading [critique](file:///Users/ivanbayu/code/product-workspace-audit-001/global/bin/critique#L80-L90).
- **Smallest fix:** Store `outs` in a bash array (`outs_arr+=("$c=$out")`) and index `${outs_arr[$((i-1))]}`.

### 9. [LOW] `python3 -m unittest discover -s global/bin/tests -p "test_*.py" -q` discovers 0 tests
- **Location:** [test-notion-update-page.py](file:///Users/ivanbayu/code/product-workspace-audit-001/global/bin/tests/test-notion-update-page.py)
- **Bug:** The file uses hyphens (`test-notion-update-page.py`) and `pytest` fixtures, so `unittest discover -p "test_*.py"` silently runs 0 tests and reports `OK`. (`pytest` is also not installed in this environment.)
- **Evidence:** `Ran 0 tests in 0.000s` / `OK` on `unittest discover`.
- **Smallest fix:** Document running `pytest` or rename/wrap with `unittest` if `unittest discover` is the expected runner.

---

## Verification Results

- `bash global/bin/tests/test-delegate-fallback.sh` (run sequentially):
  `checks passed: 173, failed: 0` / `ALL CASES PASS`
  (Note: when run concurrently with the other test scripts in the same workspace, 7 cases failed with `rm: .../pipe007-tests/guard: Directory not empty`.)
- `bash global/bin/tests/test-repo-guard.sh`:
  `53 cases, 0 failed`
- `bash global/bin/tests/test-delegate-newfile-guard.sh`:
  `checks passed: 9, failed: 0` / `ALL CASES PASS`
- `python3 -m unittest discover -s global/bin/tests -p "test_*.py" -q`:
  `Ran 0 tests in 0.000s` / `OK`
- `bash -n global/bin/orca-kit-lib.sh global/bin/delegate global/bin/critique global/bin/repo-guard`:
  Exit `0`
