# PIPE-010: models.env portability (one copy for Mac + VPS)

Goal: `global/config/models.env` becomes the single source on both machines.
Today the only Mac/VPS difference is two lines (`CODE_DIR`, `PROCESS_DIR`):
- Mac:   `CODE_DIR="$HOME/code/product-workspace"`, `PROCESS_DIR="$HOME/code/product-workspace/global/process"`
- VPS:   `CODE_DIR="$HOME/product-workspace"`, `PROCESS_DIR="$HOME/product-workspace/global/process"`

## Change 1 — global/config/models.env

Replace the two hardcoded lines at the bottom ("--- Where things live ---") with a
derived workspace root. Everything above stays byte-identical:

```
# --- Where things live (one file for Mac + VPS) ---
# Workspace root: first of these paths that exists on this machine
# (Mac: ~/code/product-workspace, VPS: ~/product-workspace).
# Pre-set WS_ROOT in the environment to force one.
_ws_root=""
for _ws in "$HOME/code/product-workspace" "$HOME/product-workspace"; do
  if [ -d "$_ws" ]; then _ws_root="$_ws"; break; fi
done
[ -n "$_ws_root" ] || _ws_root="$HOME/product-workspace"   # created on first use
WS_ROOT="${WS_ROOT:-$_ws_root}"
CODE_DIR="$WS_ROOT"
PROCESS_DIR="$WS_ROOT/global/process"
```

## Change 2 — global/bin/orca-kit-lib.sh

Today line 7 sources only `$KIT_HOME/models.env`. Add a fallback so that, when the
per-machine `$KIT_HOME/models.env` is absent, the library sources the repo copy
(`<script dir>/../config/models.env`). This keeps `prompts/` and `runs/` in
`$KIT_HOME` while the model settings come from the repo — no separate VPS copy.
Bash 3.2 compatible; delegate stays untouched.

Replace:

```
[ -f "$KIT_HOME/models.env" ] && . "$KIT_HOME/models.env"
```

with:

```
# Model settings: the per-machine copy wins; without one, fall back to the repo
# copy (../config/models.env) so a single checked-in file serves Mac + VPS.
_kit_models="$KIT_HOME/models.env"
if [ ! -f "$_kit_models" ]; then
  _repo_models="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/config/models.env"
  [ -f "$_repo_models" ] && _kit_models="$_repo_models"
fi
# shellcheck source=/dev/null
[ -f "$_kit_models" ] && . "$_kit_models"
```

## Constraints

- Bash 3.2 compatible (macOS default): no associative arrays, no `${var,,}`.
- `delegate` itself untouched; no other files changed.
- Tests stay offline: `DELEGATE_TEST_RUN` harness only; no real worker calls in tests.
