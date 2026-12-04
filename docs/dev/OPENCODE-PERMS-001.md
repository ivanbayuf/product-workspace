# OPENCODE-PERMS-001: Headless `opencode run` `external_directory` Permission Blocks

## 1. Root Cause

Two behaviors combine to block headless OpenCode workers (`ds-flash`, `glm-flash`, `luna-oc`, `glm`):

1. **OpenCode `1.19.6` permission evaluation & headless auto-reject (`opencode.exe`):**
   - The default `build` agent (used by `opencode run`) sets `external_directory` to `{"*": "ask", ...}` plus auto-allow entries only for discovered skill directories, configured `references`, `tool-output/*`, and `Global.Path.tmp/*` (`path.join(os.tmpdir(), "opencode", "*")` — e.g. `/var/folders/.../T/opencode/*` on macOS, NOT `/tmp/*` or `$TMPDIR/*`).
   - Any path outside `instance.directory` and `instance.worktree` (checked by `Tool.assertExternalDirectory` / `ef()`) triggers an `external_directory` permission ask for `<parentDir>/*` (or `<dir>/*` for directory ops).
   - In headless `opencode run` without `--auto`, the event loop handles `permission.asked` by printing `permission requested: <perm> (<patterns>); auto-rejecting` to stderr and replying `reply: "reject"`.
   - When rejected, the model cannot read the external file or run the external command; it aborts early or leaves partial prose (e.g. `I'll read the diff and context files first.`) without `===END===`, which `delegate` / `critique` saves as `<out>.partial`.

2. **Narrow config in `~/.config/opencode/opencode.json` + no env override in `global/bin/orca-kit-lib.sh`:**
   - `/Users/ivanbayu/.config/opencode/opencode.json` (lines 65–69, unchanged since `opencode.json.bak-20261124-140751`) allows only one external pattern:
     `"/Users/ivanbayu/code/product-workspace/global/process/*": "allow"`.
   - `global/bin/orca-kit-lib.sh` (`headless_cmd`, lines 248–251) invokes `opencode run --model ... "$p" > "$q_out"` with no `OPENCODE_PERMISSION` env var (`critique` also leaves stderr uncaptured, hiding the `auto-rejecting` line).

3. **Observed failures confirmed in `~/.local/share/opencode/log/opencode.log`:**
   - `heartbreak-recovery` (`SCOPE-001.md`, `run=a3d984f7` in `heartbreak-recovery-scope-001`): `ds-flash` critique called `read` on `/Users/ivanbayu/code/product-workspace/global/standards/app-AGENTS.md` (referenced by `AGENTS.md`), triggering `external_directory` for `/Users/ivanbayu/code/product-workspace/global/standards/*` → `action=ask` → auto-rejected.
   - `smoke-test` (`SCOPE-001.md`, `run=ab4b52c8` in `smoke-test-scope-001`): `ds-flash` critique hit the same block on `/Users/ivanbayu/code/product-workspace/global/standards/*`.
   - `product-workspace-tasklock-001` (`docs/dev/critiques/2026-12-04-ds-flash-9.md.partial`, `run=4e809441`): `global/process/dev.md` was allowed by `opencode.json`, `rtk grep` / `python3` ran, and then `ds-flash` ran a `bash` probe touching `/tmp/tlprobe/a/b`, triggering `external_directory` for `/tmp/tlprobe/a/*` → `action=ask` → auto-rejected.

4. **Why `read` vs `bash` (and `rtk ls` / `rtk grep`) behave inconsistently:**
   - Built-in `read`, `glob`, `grep`, `list`, `edit`, `write`, `apply_patch`, and `lsp` tools **always** call `Tool.assertExternalDirectory` on target paths.
   - Built-in `bash` (`ShellTool.collect`) parses commands with `tree-sitter-bash` and extracts path arguments **only** when the first token `F[0]` is in the set `zr = {"cd", "chdir", "popd", "pushd", "push-location", "set-location", "rm", "cp", "mv", "mkdir", "touch", "chmod", "chown", "cat", ...}` (plus PowerShell equivalents). **`ls`, `grep`, `git`, `python3`, `head`, and `sed` are not in `zr`.**
   - `~/.config/opencode/plugins/rtk.ts` runs `rtk hook opencode` in `tool.execute.before` **before** OpenCode evaluates `ShellTool` permissions. When `rtk` rewrites `cat /outside/file` → `rtk read /outside/file`, `F[0]` becomes `"rtk"` (not in `zr`), so `ShellTool.collect` skips path checks. Unrewritten `zr` commands (`mkdir`, `cd`, `rm`, `cp`, `mv`, or piped `cat`) still trigger `external_directory`.

## 2. Legitimate External Path Classes Needed by Workers & Critics

1. **Shared standards & process docs (`~/code/product-workspace/global/standards/*`, `~/code/product-workspace/global/process/*`):**
   - Referenced directly by `AGENTS.md`, `global/standards/app-AGENTS.md`, and `delegate`/`critique` prompts (`$(role_doc "$r")`) whenever running inside any app repo or linked worktree.
2. **Shared skills (`~/code/product-workspace/global/skills/*`, plus `~/code/product-workspace/global/scripts/*` / `global/*`):**
   - Referenced by `app-AGENTS.md` and `AGENTS.md` (`global/skills/multi-model-pipeline/SKILL.md`, `references/invoking-workers.md`, `tasklock.py`).
   - Note: OpenCode auto-allows the symlink path `/Users/ivanbayu/.claude/skills/multi-model-pipeline/*`, not its resolved target `/Users/ivanbayu/code/product-workspace/global/skills/multi-model-pipeline/*` when opened via `~/code/product-workspace/...`.
3. **Linked git worktree common dir (`<git-common-dir>/*`):**
   - In any linked worktree (e.g. `product-workspace-opencode-perms-001`, `heartbreak-recovery-scope-001`), `instance.worktree` is the linked worktree root, while `git rev-parse --git-common-dir` points to the main clone's `.git` (e.g. `/Users/ivanbayu/code/product-workspace/.git` where `tasklocks.json` and shared git refs live). Reading or inspecting `<git-common-dir>` triggers `external_directory`.
4. **Temp directories (`/tmp/*` and `${TMPDIR%/}/*`):**
   - OpenCode only auto-allows `<os.tmpdir()>/opencode/*`, not `/tmp/*` or `$TMPDIR/*` directly (on macOS `$TMPDIR` is `/var/folders/.../T/`, while scripts/tests/probes also use `/tmp/*`, e.g. `test-delegate-fallback.sh` and `run=4e809441`).
5. **(When running inside `product-workspace` linked worktrees) main checkout `product-workspace/*`:**
   - `delegate`/`critique` prompts pass `$PROCESS_DIR` (`$HOME/code/product-workspace/global/process/...`), covered by item 1/2 (`global/*`).

*(Verified in `opencode.exe`: `VA()` translates `*` in glob patterns to `.*` including `/`, and `ue()` expands leading `~/` and `$HOME/` — not `$TMPDIR`. So `~/code/product-workspace/global/*` matches `global/standards/*`, `global/skills/*`, `global/process/*`, and `global/scripts/*`.)*

## 3. Options & Trade-Offs (and VPS Status)

| Option | How it works | Pros | Cons / Risks |
|---|---|---|---|
| **A. `OPENCODE_PERMISSION` injected in `orca-kit-lib.sh` `headless_cmd()` (Recommended)** | Sets `OPENCODE_PERMISSION` JSON env var inline on `opencode run` for `luna-oc`, `ds-flash`, `glm-flash`, `glm`. OpenCode deep-merges (`Xr`) it over `opencode.json` permissions. | Versioned in git; works identically on Mac and VPS using `${CODE_DIR:-$HOME/code}`, `${PROCESS_DIR}`, `${TMPDIR}`, and `git rev-parse --git-common-dir`; doesn't relax interactive TUI sessions or bypass `*.env` / `doom_loop` asks; zero risk of exposing `~/.ssh` or `~/.config/orca-kit/keys.env`. | Applies only to `delegate`/`critique` runs, not manual `opencode run` outside `orca-kit-lib.sh`. Allowing `/tmp/*` assumes single-user host (already true on Mac/VPS). |
| **B. Minimal allowlist in `~/.config/opencode/opencode.json`** | Add `~/code/product-workspace/global/*`, `/tmp/*` (plus `~/code/*/.git/*` or static paths) under `permission.external_directory`. | Helps manual `opencode run` and interactive sessions too. | Untracked local file (not deployed to VPS automatically); cannot dynamically expand `$TMPDIR` (macOS `/var/folders/...`) or exact `<git-common-dir>` without overly broad `~/code/*/.git/*` or `/var/folders/*`. |
| **C. `opencode run --auto`** | Replies `"once"` to every non-`deny` `permission.asked` event. | One-flag fix. | **Unsafe:** bypasses `read` asks on `*.env` / `*.env.*` secrets, bypasses `doom_loop`, and allows reading `~/.ssh`, `~/.config/orca-kit/keys.env`, or any directory on disk. |
| **D. Prompt guidance only (`bash` + `rtk` instead of `read`)** | Tell workers in `delegate`/`critique` not to use `read` on external paths. | No config/code change. | Fragile: models still call `read`/`glob`/`grep` by habit, `bash` `cd`/`mkdir`/`cat` probes still hit `zr` checks, and `rtk` bypass is an accidental quirk rather than a contract. |

**VPS `~/.config/opencode/` likelihood:**
From `docs/logs/WORKER-NOTION-001.md`, the VPS uses `/home/ubuntu/.config/opencode/opencode.jsonc`. Its exact `permission` block is **unknown** (not readable from this Mac), so it likely either lacks `permission.external_directory` or has the same narrow `global/process/*` rule (and any `/Users/ivanbayu/...` literal path from Mac would not match `/home/ubuntu/...`). Putting the scoped allowlist in `global/bin/orca-kit-lib.sh` via `OPENCODE_PERMISSION` fixes both Mac and VPS through normal git/symlink deployment.

## 4. Recommended Smallest Safe Fix

Update `headless_cmd()` in `global/bin/orca-kit-lib.sh` to inject `OPENCODE_PERMISSION` for the four OpenCode aliases (`luna-oc`, `ds-flash`, `glm-flash`, `glm`), dynamically allowing only:
- `${PROCESS_DIR%/*}/*` (or `${CODE_DIR:-$HOME/code}/product-workspace/global/*`, covering `standards/`, `skills/`, `process/`, `scripts/`)
- `<git-common-dir>/*` for the active repo/worktree (resolved via `git -C "$oc_root" rev-parse --git-common-dir`)
- `/tmp/*` and (when set) `${TMPDIR%/}/*`

Optionally, keep `~/.config/opencode/opencode.json` as-is or expand its single entry to `~/code/product-workspace/global/*` for manual CLI invocations; no `--auto` flag, no wildcard `~/*` or `/*`, and `*.env` / `*.env.*` asks remain intact.

### Proposed diff for `global/bin/orca-kit-lib.sh` (not applied)

```diff
--- a/global/bin/orca-kit-lib.sh
+++ b/global/bin/orca-kit-lib.sh
@@ -205,6 +205,23 @@
 sq() { printf '%s' "$1" | sed "s/'/'\\\\''/g"; }
 
+opencode_perm_json() {
+  oc_root="$(repo_root)"
+  oc_global="${PROCESS_DIR:-${CODE_DIR:-$HOME/code}/product-workspace/global}"
+  oc_global="${oc_global%/}"; case "$oc_global" in */global) ;; *) oc_global="${CODE_DIR:-$HOME/code}/product-workspace/global" ;; esac
+  oc_rules="\"$oc_global/*\":\"allow\",\"/tmp/*\":\"allow\""
+  [ -n "${TMPDIR:-}" ] && [ "${TMPDIR%/}" != "/tmp" ] && oc_rules="$oc_rules,\"${TMPDIR%/}/*\":\"allow\""
+  oc_gcd="$(git -C "$oc_root" rev-parse --git-common-dir 2>/dev/null || true)"
+  if [ -n "$oc_gcd" ]; then
+    case "$oc_gcd" in /*) ;; *) oc_gcd="$oc_root/$oc_gcd" ;; esac
+    oc_gcd="$(cd "$oc_gcd" 2>/dev/null && pwd -P || printf '%s' "${oc_gcd%/}")"
+    oc_rules="$oc_rules,\"$oc_gcd/*\":\"allow\""
+  fi
+  printf '{"external_directory":{%s}}' "$oc_rules"
+}
+
 headless_cmd() {
   a="$1"; pf="$2"; out="$3"; mode="${4:-read}"; rl="${5:-/dev/null}"
   q_pf="$(sq "$pf")"; q_out="$(sq "$out")"; q_rl="$(sq "$rl")"
@@ -234,6 +251,7 @@
   [ "${DELEGATE_KEEP_CODEX_ENV:-0}" = 1 ] && sc=""
   # Opt-in only (never PATH detection): the Hermes VPS sets DELEGATE_CODEX_EXEC=pipeline-codex.
   cxe="${DELEGATE_CODEX_EXEC:-codex exec}"
+  oc_env="OPENCODE_PERMISSION='$(sq "$(opencode_perm_json)")'"
   case "$a" in
     codex)       echo "${sc}$cxe $cx --output-last-message '$q_out' $p >'$q_rl' 2>&1" ;;
     codex-ds)    echo "${sc}$cxe $cx --profile ds-flash --output-last-message '$q_out' $p >'$q_rl' 2>&1" ;;
@@ -245,10 +263,10 @@
     agy-neon)    echo "agy --model ${M_AGY_NEON:-gemini-4-neon-high} $ag --print $p > '$q_out'" ;;
     agy-sonnet)  echo "agy --model ${M_AGY_SONNET:-claude-sonnet-5-5-medium} $ag --print $p > '$q_out'" ;;
     agy-opus)    echo "agy --model ${M_AGY_OPUS:-claude-opus-5-5-medium} $ag --print $p > '$q_out'" ;;
-    luna-oc)     echo "opencode run --model $M_LUNA $p > '$q_out'" ;;
-    ds-flash)    echo "opencode run --model $M_DS_FLASH $p > '$q_out'" ;;
-    glm-flash)   echo "opencode run --model $M_GLM_FLASH $p > '$q_out'" ;;
-    glm)         echo "opencode run --model $M_GLM $p > '$q_out'" ;;
+    luna-oc)     echo "$oc_env opencode run --model $M_LUNA $p > '$q_out'" ;;
+    ds-flash)    echo "$oc_env opencode run --model $M_DS_FLASH $p > '$q_out'" ;;
+    glm-flash)   echo "$oc_env opencode run --model $M_GLM_FLASH $p > '$q_out'" ;;
+    glm)         echo "$oc_env opencode run --model $M_GLM $p > '$q_out'" ;;
     *)           return 1 ;;
   esac
 }
```

### Optional complementary local update in `~/.config/opencode/opencode.json` (for manual runs)

```diff
   "permission": {
     "external_directory": {
-      "/Users/ivanbayu/code/product-workspace/global/process/*": "allow"
+      "~/code/product-workspace/global/*": "allow"
     }
   }
```

### Verification plan once applied
1. Run `bash global/bin/tests/test-delegate-fallback.sh` and add an assertion checking `headless_cmd ds-flash` emits `OPENCODE_PERMISSION=...` containing `global/*`, `/tmp/*`, and `<git-common-dir>/*`.
2. Re-run `critique .pipeline/pending/tasklock-001-r3.diff --only ds-flash` (or a `ds-flash` read check from an app worktree reading `global/standards/app-AGENTS.md` and probing `/tmp/...`) and confirm `~/.local/share/opencode/log/opencode.log` logs `action.action=allow` for those `external_directory` checks with exit `0` and `===END===`.
