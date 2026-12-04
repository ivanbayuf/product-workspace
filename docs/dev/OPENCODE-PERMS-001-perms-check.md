# OPENCODE-PERMS-001 Follow-Up: OpenCode `1.19.6` Permission Mechanics & Design

## 1. How `"edit"` and `"bash"` Evaluate Patterns in `OPENCODE_PERMISSION`

Verified in `/Users/ivanbayu/.npm-global/lib/node_modules/opencode-ai/bin/opencode.exe` (`1.19.6`):

### `"edit"` unifies `edit`, `write`, and `apply_patch`
- `EditTool` (`edit`), `WriteTool` (`write`), and `ApplyPatchTool` (`apply_patch`) all call `ctx.ask({ permission: "edit", ... })`.
- `bv()` maps `["edit", "write", "apply_patch"]` → `"edit"`, and `qc()` filters all three tools out of the LLM's tool list whenever the last matching `"edit"` rule has `pattern === "*"` and `action === "deny"`.

### Two critical traps if setting `"edit"` path rules in `OPENCODE_PERMISSION`
1. **`"edit"` evaluates paths *relative to `instance.worktree`*, not absolute paths:**
   - Each of `edit`, `write`, and `apply_patch` first calls `Tool.assertExternalDirectory(ctx, absPath)` (which asks `permission: "external_directory"` with `<dirname(absPath)>/*`), and **then** calls `ctx.ask({ permission: "edit", patterns: [path.relative(instance.worktree, absPath)], ... })`.
   - For a linked worktree (e.g. `/Users/ivanbayu/code/product-workspace-opencode-perms-001`), `Project.fromDirectory` + `InstanceStore.boot` set `instance.worktree` to that worktree's `git rev-parse --show-toplevel`.
   - Therefore, `path.relative(worktree, "/Users/ivanbayu/code/product-workspace/global/standards/app-AGENTS.md")` is `"../product-workspace/global/standards/app-AGENTS.md"` — an absolute rule like `"/path/global/*": "deny"` **never matches** `"edit"`.
   - On POSIX, for any git checkout or linked worktree (`instance.worktree !== "/"`), *every* path outside `instance.worktree` produces a `path.relative(...)` equal to `".."` or starting with `"../"`. Thus `"..": "deny", "../*": "deny"` blocks `edit`/`write`/`apply_patch` on all external directories (`global/*`, linked `<git-common-dir>/*`, `/tmp/*`, `$TMPDIR/*`) even when `external_directory` allows reading them. (Limitation: in non-git directories where `instance.worktree === "/"`, `path.relative("/", "/tmp/x")` is `"tmp/x"`, not `"../..."`; `delegate --edit` targets git repos.)
2. **`qA()` uses `findLast` (last matching key wins):**
   - `OPENCODE_PERMISSION` is deep-merged onto `opencode.json`'s `permission` via `Xr(i.permission ?? {}, JSON.parse(OPENCODE_PERMISSION))`, then converted to rule entries in `Object.entries` insertion order (`Mm()`), and evaluated by `qA()` with `d.flat().findLast(n => VA(perm, n.permission) && VA(pat, n.pattern))`.
   - `VA()` translates `*` → `.*` (dotAll), `?` → `.`, and trailing `" *"` → `"( .*)?"`.
   - Putting `"*": "allow"` **after** `"deny"` rules (`{"/path/global/*": "deny", "*": "allow"}`) causes `"*"` to win `findLast` and **allow everything**. `"*": "allow"` **must come first**, with `"deny"` rules after it:
     `"edit": {"*": "allow", "..": "deny", "../*": "deny", ".git": "deny", ".git/*": "deny"}`.
   - Note: if a local `opencode.json` sets `agent.build.permission` (not present in `~/.config/opencode/opencode.json`, unknown on VPS), `Agent.state` applies `agent.build.permission` after top-level `permission`.

### `mode == "read"` can safely set `"edit": "deny"`
- When `mode != "edit"`, setting `"edit": "deny"` disables `edit`, `write`, and `apply_patch` completely (removed from tool definitions and denied at runtime) while leaving `read`, `glob`, `grep`, `list`, and `external_directory` reads working.

---

## 2. OpenCode `"bash"` Permission & `--out` Writing Behavior

### What `"bash"` permission supports (and does not support)
- Schema: `"ask" | "allow" | "deny"` or `{ "<pattern>": "ask" | "allow" | "deny", ... }`.
- `ShellTool.collect` parses commands with `tree-sitter-bash`:
  - **`external_directory` check:** runs only when a command's first word `F[0]` is in `zr` (`cd`, `chdir`, `popd`, `pushd`, `push-location`, `set-location`, `rm`, `cp`, `mv`, `mkdir`, `touch`, `chmod`, `chown`, `cat`, plus PowerShell/cmd equivalents), resolving non-flag args to `<dir>/*` if outside `directory`/`worktree` (skipping args containing `$`, `$(`, `${`, `` ` ``, or leading `(`). `workdir` outside repo also triggers `external_directory`.
  - **`bash` check:** runs for every command node where `!zn.has(F[0])` (`zn` = `cd`/`chdir`/`popd`/`pushd`/etc.), passing the **raw command text** `Kr(R)` (e.g. `"rm -rf /tmp/foo"`) to `qA("bash", cmdText, ruleset)` using `VA()` glob matching (`findLast`).
- **`"bash": {"*": "allow", ...}` vs `rm` outside worktree:**
  - `"bash"` evaluates **command strings**, not resolved filesystem paths, so OpenCode cannot express "allow `rm` inside worktree, deny `rm` outside worktree".
  - Any directory allowed in `external_directory` (`global/*`, `<git-common-dir>/*`, `/tmp/*`, `$TMPDIR/*`) is also allowed for `zr` path checks (`rm`, `mv`, `cp`, `mkdir`, `touch`, `chmod`, `chown`, `cat`).
  - Furthermore, OpenCode's `bash` tool has **no OS write-sandbox** (unlike `codex --sandbox read-only`): command-string denies (e.g. `"rm *": "deny"`) block `rm` by prefix everywhere (including `/tmp` probes) and cannot stop `sh -c '...'` or `python3 -c '...'` redirections/unlinks.
  - In `mode == "read"`, keeping `"bash"` enabled (`*` allow) is needed when critics/workers run `git diff`, `git status`, `rtk`, or `python3` probes (as observed in `docs/dev/OPENCODE-PERMS-001.md` `run=4e809441`). Denying destructive command prefixes in read mode (`"rm *": "deny"`, `"mv *": "deny"`, `"chmod *": "deny"`, `"chown *": "deny"`, `"git commit *": "deny"`, `"git push *": "deny"`) adds a minimal best-effort guardrail against accidental mutations in `global/*` or `<git-common-dir>/*` (note: this will also deny `rm`/`mv` inside `/tmp` during read-only runs).

### How `--out` is written in `delegate` and `critique`
- **Always via shell stdout redirection `> '$q_out'`** — never by OpenCode tools.
  - `global/bin/orca-kit-lib.sh` lines 248–251: `opencode run --model $M_... $p > '$q_out'`.
  - `global/bin/critique` line 82 calls `headless_cmd "$c" "$pf" "$out"` (omits `$4`, so `headless_cmd` defaults `mode="${4:-read}"`), and instructs: `"You are a read-only critic ... Do not edit, create, or delete any files."`
  - `global/bin/delegate` line 333 calls `headless_cmd "$ar_alias" "$pf" "$ar_out" "$mode" "$ar_runlog"`. In read mode (line 132), it instructs: `"Do not edit, create, or delete any files. Your final answer IS the deliverable..."`; in edit mode (line 130), `--out` captures only the final Markdown summary from stdout.
  - `orca-kit-clean` then strips the `> build · <model>` banner and `===END===` from `$out`.

---

## 3. Existing Tests Check (`global/bin/tests/`)

1. `global/bin/tests/test-delegate-fallback.sh`:
   - Inspects `headless_cmd` output for `codex` (cases 14, 14c, 43), `claude` (case 14b), and `agy*` (cases 16, 20, 36), and mocks `claude` (case 14b) and `codex` (case 42).
   - **Does not** inspect `headless_cmd` output for `luna-oc`, `ds-flash`, `glm-flash`, or `glm`, and **does not** mock `opencode` (all runs using `ds-flash`/`luna-oc`/`glm-flash` set `DELEGATE_TEST_RUN="$STUB"`, bypassing `headless_cmd`).
2. `global/bin/tests/test-delegate-newfile-guard.sh`:
   - **Does not** inspect `headless_cmd` or mock `opencode`; all `ds-flash` cases run via `DELEGATE_TEST_RUN="$STUB"`.
3. `global/bin/tests/test-repo-guard.sh`:
   - Tests `global/bin/repo-guard` directly; **does not** source `orca-kit-lib.sh`, call `headless_cmd`, or mock `opencode`.

No existing test will break from updating `headless_cmd` for OpenCode aliases, and new assertions for `opencode_perm_json` / `headless_cmd ds-flash` (both `read` and `edit` modes) should be added to `test-delegate-fallback.sh`.

---

## 4. Exact, Minimal, Safe Implementation Design

Update `global/bin/orca-kit-lib.sh` (Bash 3.2 compatible; JSON-escapes `\` and `"` in paths; deduplicates the 4 OpenCode `case` arms; avoids running `git` for non-OpenCode aliases):

```sh
json_esc() { printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g'; }

opencode_perm_json() {
  oc_mode="${1:-read}"
  oc_root="$(repo_root)"
  oc_global="${PROCESS_DIR:-${CODE_DIR:-$HOME/code}/product-workspace/global}"
  oc_global="${oc_global%/}"; oc_global="${oc_global%/process}"
  case "$oc_global" in */global) ;; *) oc_global="${CODE_DIR:-$HOME/code}/product-workspace/global" ;; esac
  oc_ext="\"$(json_esc "$oc_global")/*\":\"allow\",\"/tmp/*\":\"allow\""
  oc_tmp="${TMPDIR%/}"
  [ -n "$oc_tmp" ] && [ "$oc_tmp" != "/tmp" ] && oc_ext="$oc_ext,\"$(json_esc "$oc_tmp")/*\":\"allow\""
  oc_gcd="$(git -C "$oc_root" rev-parse --git-common-dir 2>/dev/null || true)"
  if [ -n "$oc_gcd" ]; then
    case "$oc_gcd" in /*) ;; *) oc_gcd="$oc_root/$oc_gcd" ;; esac
    oc_gcd="$(cd "$oc_gcd" 2>/dev/null && pwd -P || printf '%s' "${oc_gcd%/}")"
    oc_ext="$oc_ext,\"$(json_esc "$oc_gcd")/*\":\"allow\""
  fi
  if [ "$oc_mode" = edit ]; then
    oc_edit='{"*":"allow","..":"deny","../*":"deny",".git":"deny",".git/*":"deny"}'
    oc_bash=""
  else
    oc_edit='"deny"'
    oc_bash=',"bash":{"*":"allow","rm *":"deny","mv *":"deny","chmod *":"deny","chown *":"deny","git commit *":"deny","git push *":"deny"}'
  fi
  printf '{"external_directory":{%s},"edit":%s%s}' "$oc_ext" "$oc_edit" "$oc_bash"
}
```

And in `headless_cmd()` (replacing lines 248–251):

```sh
    luna-oc|ds-flash|glm-flash|glm)
      case "$a" in
        luna-oc)   oc_m="$M_LUNA" ;;
        ds-flash)  oc_m="$M_DS_FLASH" ;;
        glm-flash) oc_m="$M_GLM_FLASH" ;;
        glm)       oc_m="$M_GLM" ;;
      esac
      echo "OPENCODE_PERMISSION='$(sq "$(opencode_perm_json "$mode")")' opencode run --model $oc_m $p > '$q_out'" ;;
```

### Design notes & verification
- **`external_directory`:** allows `$oc_global/*` (covers `standards/`, `skills/`, `process/`, `scripts/`), `/tmp/*`, `${TMPDIR%/}/*`, and resolved `<git-common-dir>/*`. Keeps `build` agent's `"*": "ask"` and `*.env` / `*.env.*` asks intact.
- **`edit`:** `"deny"` in `read` mode (removes `edit`, `write`, `apply_patch` tools); in `edit` mode allows `"*"` first and denies `".."`, `"../*"`, `".git"`, `".git/*"` last so `findLast` blocks all writes outside `instance.worktree` and inside `.git/`.
- **`bash`:** in `read` mode, denies destructive command prefixes (`rm *`, `mv *`, `chmod *`, `chown *`, `git commit *`, `git push *`) after `"*": "allow"` while permitting read-only checks (`git diff`, `git status`, `rtk`, `python3`).
- **Verification after implementation:**
  1. Add `test-delegate-fallback.sh` assertions for `headless_cmd ds-flash ... read` (`"edit":"deny"`, `external_directory` paths, `bash` denies) and `headless_cmd ds-flash ... edit` (`"edit":{"*":"allow","..":"deny","../*":"deny"...}`), plus `bash -n -c` on paths with spaces/quotes.
  2. Run `bash global/bin/tests/test-delegate-fallback.sh` and `bash global/bin/tests/test-delegate-newfile-guard.sh`.
  3. Live-check `critique` / `delegate` with `ds-flash` from an app worktree reading `global/standards/app-AGENTS.md` and attempting an external `edit` or `read` to confirm `allow` on reads and `deny` on external `edit`.
