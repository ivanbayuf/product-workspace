Waiting for `test-delegate-fallback.sh` (task-52) to finish.
## Files changed

- [critique](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/bin/critique) — replaced `eval` on `--role` with a `case` lookup for `product|ux|dev` (unknown role dies), and switched `outs` to a bash array so paths with spaces do not split.
- [orca-kit-lib.sh](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/bin/orca-kit-lib.sh) — added `sq()` single-quote escaping helper and used it for `$pf`, `$out`, and `$rl` in `headless_cmd`.
- [delegate](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/bin/delegate) — required `$# -ge 2` on value-taking options (dying with `<opt> requires a value`), ran the `nf_guard` revert check regardless of `$A_ST`, restored staged edits from `HEAD` via `git restore --source=HEAD --staged --worktree`, and removed `--out` on `A_CLASS=policy` failures.
- [orca-kit-doctor](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/bin/orca-kit-doctor) — checked `"$KIT_HOME/models.env"` instead of `"$HOME/.config/orca-kit/models.env"`.
- [test-delegate-fallback.sh](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/bin/tests/test-delegate-fallback.sh) — added cases 41–45 covering `critique --role`, `critique` `outs` with spaces, `headless_cmd` quote escaping, `delegate` trailing `--out`, and `orca-kit-doctor` `$KIT_HOME/models.env`.
- [test-delegate-newfile-guard.sh](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/bin/tests/test-delegate-newfile-guard.sh) — added cases D–E covering `nf_guard` on non-zero exit, staged edit restoration from `HEAD`, and `--out` cleanup on policy failure.

## Verification

### Before/after repro outputs

1. `critique --role` eval injection:
   - Before: `global/bin/critique: line 34: ${CRITICS_DEV;ECHO INJECTED}: bad substitution` / `error: no critics ran`
   - After: `error: unknown role 'dev;echo INJECTED' (expected product|ux|dev)`
2. `critique` `outs` space-splitting:
   - Before (`echo $outs | cut -d' ' -f1` with space in path): `pair=` (empty)
   - After (`outs+=("$c=$out")` in bash, tested end-to-end in case 42 with `repo with spaces`): `critique exit 0` / `✓ codex`
3. `orca-kit-lib.sh` `headless_cmd` single-quote breakout:
   - Before: `... --output-last-message '/tmp/out'quote.md' "$(cat '/tmp/p.txt')" >'/dev/null' 2>&1`
   - After: `for v in $(env | cut -d= -f1 | grep "^CODEX_"); do unset "$v"; done; codex exec --sandbox read-only --output-last-message '/tmp/out'\''quote.md' "$(cat '/tmp/p.txt')" >'/dev/null' 2>&1`
4. `delegate` trailing `--out`:
   - Before (`perl -e 'alarm 2; exec @ARGV' global/bin/delegate codex "hi" --out`): `exit=142` (hung)
   - After: `error: --out requires a value` / `exit=1`
5. `delegate` new-file guard (non-zero exit, staged edit, `--out` on policy failure):
   - Before (exit 1 + staged edit): `after non-zero exit: tracked.txt=orig dirty  | status=M  tracked.txt`
   - Before (exit 0 + staged edit): `after staged edit (exit 0): tracked.txt=orig staged_dirty  | status=M  tracked.txt` / `out_exists=yes`
   - After (exit 1 + staged edit): `after non-zero exit + staged edit: tracked.txt=orig  | status=?? docs/, | out_exists=no`
   - After (exit 0 + staged edit): `after staged edit (exit 0): tracked.txt=orig  | status=?? docs/, | out_exists=no`
6. `orca-kit-doctor` hardcoded `models.env`:
   - Before (`KIT_HOME="$d"` with empty `models.env`): `✓ SWARM_MAX_WORKERS set`
   - After: `! SWARM_MAX_WORKERS unset in models.env (swarm cap defaults to 2)`

### Test & syntax results

- `bash -n global/bin/critique global/bin/orca-kit-lib.sh global/bin/delegate global/bin/orca-kit-doctor global/bin/tests/test-delegate-fallback.sh global/bin/tests/test-delegate-newfile-guard.sh`: `bash -n: OK`
- `bash global/bin/tests/test-delegate-fallback.sh`: `checks passed: 185, failed: 0` / `ALL CASES PASS`
- `bash global/bin/tests/test-repo-guard.sh`: `53 cases, 0 failed`
- `bash global/bin/tests/test-delegate-newfile-guard.sh`: `checks passed: 17, failed: 0` / `ALL CASES PASS`

## Open / Skipped

- Skipped `test-notion-update-page.py` and live model/VPS checks (outside batch 1 scope). Risk: if `critique` is given a valid `--role` whose `CRITICS_<ROLE>` env var is unset, `critics` will be empty and `critique` will exit with `no critics ran` (same as before).
