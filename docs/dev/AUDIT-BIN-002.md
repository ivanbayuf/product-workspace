# Audit Report: `global/bin/` (AUDIT-BIN-002)

## Verification Summary

Commands run (prefixed with `rtk`):
- `rtk bash global/bin/tests/test-delegate-fallback.sh` (standalone): `checks passed: 173, failed: 0` (`ALL CASES PASS`)
  - Note: an earlier concurrent run in the same worktree collided on `.scratch/pipe007-tests` and failed cases 8, 21, 29 and `wd3` (`File exists`).
- `rtk bash global/bin/tests/test-repo-guard.sh`: `53 cases, 0 failed` (with one non-fatal `sed: 1: "...": invalid command code f` stderr line before `ok 30`)
- `rtk bash global/bin/tests/test-delegate-newfile-guard.sh`: `checks passed: 9, failed: 0` (`ALL CASES PASS`)
- `rtk python3 -m unittest discover -s global/bin/tests -p "test_*.py" -q`: `Ran 0 tests in 0.000s` (`OK`) — `test-notion-update-page.py` is hyphenated and uses `pytest`.
- `rtk python3 -m pytest global/bin/tests/test-notion-update-page.py -q`: `13 passed in 6.46s`
- `rtk bash -n global/bin/orca-kit-lib.sh global/bin/delegate global/bin/critique global/bin/repo-guard`: `OK` (exit 0)
- `rtk bash -n global/bin/orca-kit-doctor`: exit 0
- VPS checks: `not verified: VPS unreachable from this environment`.

---

## Findings (Ranked by Severity)

### 1. [High] `notion-update-page`: `insert_after` and non-in-place `replace` crash with `KeyError` (and `replace` deletes blocks before crashing)
- **Location:** [notion-update-page](file:///Users/ivanbayu/code/product-workspace-audit-001/global/bin/notion-update-page#L532-L548), [apply_notion](file:///Users/ivanbayu/code/product-workspace-audit-001/global/bin/notion-update-page#L680-L713), [cmd_update](file:///Users/ivanbayu/code/product-workspace-audit-001/global/bin/notion-update-page#L821-L826)
- **What's wrong:**
  - `resolve_op` for `insert_after` returns `{"kind": "insert_after", "after_id": after, "new_blocks": new_blocks, "draft_txt": txt}` without `"old_ids"`. `apply_notion` (`:709`) unconditionally executes `for bid in op["old_ids"]:`, raising `KeyError: 'old_ids'`.
  - `resolve_op` for `replace` returns `{"kind": "replace", "old_ids": old_ids, "new_blocks": new_blocks, "draft_txt": txt, "in_place": in_place}` without `"after_id"`. When `in_place` is `False` (multi-block replace or block-count mismatch), `apply_notion` deletes all `op["old_ids"]` (`:709-710`) and then evaluates `op["after_id"]` (`:712`), raising `KeyError: 'after_id'`. Because `apply_notion` (`:821`) is outside the `try ... except SystemExit` rollback block (`:822-826`), `rollback_notion` is never called.
- **Command evidence:**
  ```text
  $ python3 -c '...' # calling nup.apply_notion with insert_after and non-in-place replace
  BUG1 insert_after: KeyError 'old_ids'
  BUG2 replace non-in-place: KeyError 'after_id'
  ```
- **Smallest fix:** Use `for bid in op.get("old_ids", []):` in `apply_notion`, wrap `apply_notion` inside the rollback `try` block (catching `Exception` as well as `SystemExit`), and for non-in-place `replace` compute/pass the parent or preceding block's `after` position (Notion `PATCH blocks/<page_id>/children` with `after`).

### 2. [High] `notion-update-page`: `delete` ops always fail `verify_readback`
- **Location:** [resolve_op](file:///Users/ivanbayu/code/product-workspace-audit-001/global/bin/notion-update-page#L549-L555), [verify_readback](file:///Users/ivanbayu/code/product-workspace-audit-001/global/bin/notion-update-page#L732-L752)
- **What's wrong:** `resolve_op` for `delete` stores the deleted blocks' markdown in `"draft_txt"`. `verify_readback` (`:738-747`) iterates over `op.get("draft_txt", [])` for every op and calls `die("read-back mismatch: new text not found on page: ...")` if that text is absent—guaranteeing every `delete` op fails verification and triggers rollback.
- **Command evidence:**
  ```text
  $ python3 -c '...' # calling nup.verify_readback with kind='delete'
  BLOCKED: read-back mismatch: new text not found on page: 'deleted line'
  BUG3 delete verify_readback: SystemExit 1
  ```
- **Smallest fix:** Skip the `draft_txt` presence loop in `verify_readback` when `op["kind"] == "delete"` (keeping the `bid in by_id` absence check at `:750-752`).

### 3. [High] `notion-update-page`: `cmd_revert` reverts the wrong commit on pushed updates and `rollback_notion` does not chunk >100 blocks
- **Location:** [cmd_revert](file:///Users/ivanbayu/code/product-workspace-audit-001/global/bin/notion-update-page#L1173-L1189), [rollback_notion](file:///Users/ivanbayu/code/product-workspace-audit-001/global/bin/notion-update-page#L722-L729)
- **What's wrong:**
  - `cmd_update` creates two commits when updating: first the markdown + history commit (`:778`), then a separate `.notion-update.json` baseline-refresh commit (`:861`). In `cmd_revert` (`:1175`), `git revert --no-edit head` only reverts the second commit (`.notion-update.json`), leaving the markdown/history commit un-reverted, and `:1188` ignores `git push` returncode.
  - `rollback_notion` (`:728`) sends the entire `backup` list in one `PATCH blocks/<page_id>/children` call, which Notion rejects if a page has >100 blocks (unlike `fill_create_page` at `:1021`, which chunks by 100).
- **Smallest fix:** Have `cmd_revert` revert back to `last["git_base"]` (e.g. `git revert --no-edit <git_base>..HEAD`) and check the final `push` return code; chunk `backup` in batches of 100 in `rollback_notion`.

### 4. [Medium] `notion-update-page`: Missing draft branch crashes with `AttributeError`
- **Location:** [cmd_update](file:///Users/ivanbayu/code/product-workspace-audit-001/global/bin/notion-update-page#L792-L797), [cmd_create](file:///Users/ivanbayu/code/product-workspace-audit-001/global/bin/notion-update-page#L1072-L1077)
- **What's wrong:** If `args.from_draft` does not resolve locally or on `origin/`, `_tip(...)` returns `None`, and `tip.startswith(req_hash)` raises `AttributeError: 'NoneType' object has no attribute 'startswith'` (and `tip[:12]` in the error message would raise `TypeError`).
- **Smallest fix:** Add `if not tip: die("draft branch %s not found" % args.from_draft)` before comparing `tip` with `req_hash`.

### 5. [Medium] `delegate`: `ds-flash`/`codex-ds` new-file guard skips revert on non-zero exit and leaves `--out` on policy failure
- **Location:** [delegate](file:///Users/ivanbayu/code/product-workspace-audit-001/global/bin/delegate#L388), [delegate](file:///Users/ivanbayu/code/product-workspace-audit-001/global/bin/delegate#L458-L459)
- **What's wrong:**
  - `if [ "$nf_guard" -eq 1 ] && [ "$A_ST" -eq 0 ]; then` (`:388`) skips checking and reverting modified tracked files if `ds-flash` or `codex-ds` times out (`A_ST=142`) or exits non-zero after editing tracked files.
  - In single-model mode (`:458-459`), if `ds-flash` wrote to `$outabs` and then failed the new-file policy (`A_PARTIAL=0`), `$outabs` is non-empty so it is left on disk despite the step failing.
- **Smallest fix:** Run the `nf_guard` revert check whenever `[ "$nf_guard" -eq 1 ]` regardless of `$A_ST`, and remove `$outabs` when `A_CLASS=policy` in single-model mode.

### 6. [Medium] `orca-kit-lib.sh`: Unescaped single quotes in `$out`, `$pf`, `$rl` break `headless_cmd`
- **Location:** [headless_cmd](file:///Users/ivanbayu/code/product-workspace-audit-001/global/bin/orca-kit-lib.sh#L206), [headless_cmd](file:///Users/ivanbayu/code/product-workspace-audit-001/global/bin/orca-kit-lib.sh#L234-L247)
- **What's wrong:** `headless_cmd` embeds `'$pf'`, `'$out'`, and `'$rl'` directly inside single quotes in a command string passed to `bash -c`. Any single quote in `--out` or `$KIT_HOME` breaks out of quoting.
- **Command evidence:**
  ```text
  $ bash -c '. global/bin/orca-kit-lib.sh; headless_cmd codex "/tmp/p.txt" "/tmp/out'\''quote.md"'
  for v in $(env | cut -d= -f1 | grep "^CODEX_"); do unset "$v"; done; codex exec --sandbox read-only --output-last-message '/tmp/out'quote.md' "$(cat '/tmp/p.txt')" >'/dev/null' 2>&1
  ```
- **Smallest fix:** Escape single quotes in `$pf`, `$out`, and `$rl` (e.g., `sq() { printf '%s' "$1" | sed "s/'/'\\\\''/g"; }`) before interpolating into `'...'`.

### 7. [Medium] `critique`: Unvalidated `--role` passed to `eval` and space-splitting on `$outs`
- **Location:** [critique](file:///Users/ivanbayu/code/product-workspace-audit-001/global/bin/critique#L33-L34), [critique](file:///Users/ivanbayu/code/product-workspace-audit-001/global/bin/critique#L89)
- **What's wrong:**
  - `--role` is not validated against `product|ux|dev` before `eval "critics=\${$critics_var}"` (`:34`).
  - `pair="$(echo $outs | cut -d' ' -f$i)"` (`:89`) breaks if `$root` contains a space.
- **Command evidence:**
  ```text
  $ bash -c 'global/bin/critique global/bin/critique --role "dev;echo INJECTED" 2>&1 || true'
  global/bin/critique: line 34: ${CRITICS_DEV;ECHO INJECTED}: bad substitution
  error: no critics ran
  ```
- **Smallest fix:** Validate `case "$r" in product|ux|dev) ;; *) die "unknown role '$r'" ;; esac` before `eval`, and store `outs` in a Bash array instead of space-delimited `cut -d' '`.

### 8. [Low] Tests: `test-notion-update-page.py` skipped by `unittest discover` and `test-delegate-fallback.sh` uses a fixed scratch directory
- **Location:** [test-notion-update-page.py](file:///Users/ivanbayu/code/product-workspace-audit-001/global/bin/tests/test-notion-update-page.py#L1), [test-delegate-fallback.sh](file:///Users/ivanbayu/code/product-workspace-audit-001/global/bin/tests/test-delegate-fallback.sh#L14)
- **What's wrong:**
  - `test-notion-update-page.py` uses hyphens, so `python3 -m unittest discover -s global/bin/tests -p "test_*.py" -q` discovers 0 tests.
  - `test-delegate-fallback.sh` uses fixed `SB="$WT/.scratch/pipe007-tests"`, causing failures if two test runs overlap in the same worktree.
- **Smallest fix:** Document/run `pytest global/bin/tests/test-notion-update-page.py`, and use `mktemp -d "$WT/.scratch/pipe007-tests.XXXXXX"` in `test-delegate-fallback.sh`.

### 9. [Low] `orca-kit-doctor`: Hardcoded `$HOME/.config/orca-kit/models.env`
- **Location:** [orca-kit-doctor](file:///Users/ivanbayu/code/product-workspace-audit-001/global/bin/orca-kit-doctor#L52)
- **What's wrong:** Checks `$HOME/.config/orca-kit/models.env` instead of `$KIT_HOME/models.env`, ignoring `KIT_HOME` / `ORCA_KIT_HOME`.
- **Smallest fix:** Replace `"$HOME/.config/orca-kit/models.env"` with `"$KIT_HOME/models.env"`.
