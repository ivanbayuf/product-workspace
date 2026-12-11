# Stage 1 Implementation — Independent Review Packet

**Checkpoint Status:** Accepted & Frozen at `e6b3d77` (ready for independent cross-family review; no further self-review, research, or scope expansion)
**Branch:** `feat/stage1-efficiency`
**Worktree:** `/Users/ivanbayu/.gemini/tasks/c_327c7b75c46a5744/workspace/wt-stage1-efficiency`
**Commit Range:** `705808f..e6b3d77` (2 commits: `722ae27` Stage 1 implementation + `e6b3d77` direct `gem-app` guardrail hardening)
**Exact Diff:** `/Users/ivanbayu/.gemini/tasks/c_327c7b75c46a5744/workspace/stage1-review-packet/stage1.diff` (6 files changed, +694 / -81 lines)
**Deployment State:** Isolated worktree only. Not merged to `main`, not deployed, `~/.orca/` not regenerated, Stage 2 not started, zero live model calls or synthetic benchmarks.

## 1. Files Changed & Explicitly Deferred Scope

**Modified in `705808f..e6b3d77`:**
- `global/bin/orca-kit-lib.sh` — shared `pool_key()`, `alias_cli_bin()`, `alias_available()`, 6-class `classify_failure()`, `failure_recovery()`, `gem_quota_reset()`, `is_gem_account_warning()` (preserves backward-compatible `classify_err()`).
- `global/bin/critique` — risk-proportional critic counts (`--count 1|2`, `--two`, `--criticality 1|2|3`, default `1`), direct eligible `gem-app` dispatch via `headless_cmd "gem-app"` with full guardrail parity, shared availability checks, and failure classification.
- `global/bin/orca-kit-doctor` — fast (`<1s`) deterministic `--preflight [--alias a] [--role r] [--edit] [--figma] [--notion]` mode.
- `global/skills/multi-model-pipeline/SKILL.md` — direct worker routes (`gemini-app`, `global/bin/muse-app`), `--preflight`, and `critique --count 1|2`.
- `global/bots/soul-template.md` — direct worker routes line (verified via `soulgen.py --out-dir` in sandbox; live `~/.orca/` untouched).
- `global/bin/tests/test-stage1-efficiency.sh` — 81-check deterministic offline test suite.

**Explicitly Deferred (overlapping with Orca's active Muse bridge work):**
- `global/bin/delegate` (availability filtering, 6-class failure classification, direct `gem-app` routing updates)
- `global/bin/muse-app`
- `global/ai-connect/muse/*`
- `global/ai-connect/controlled-edit/*`
- Live bot config regeneration (`~/.orca/`), merge to `main`, and all Stage 2 work.

## 2. Direct `gem-app` Dispatch Verification Matrix (`critique`)

| Requirement | Status | Enforcement in `705808f..e6b3d77` | Offline Test Coverage |
|---|---|---|---|
| Read-only only | Preserved | `critique` has no edit mode; `headless_cmd gem-app` invokes read-only `gemini-app ask`. | `test-stage1-efficiency.sh` §3, §5 |
| Path & data boundary | Preserved | `guard_in_paths "$c_ins_nl"` runs upfront; `DELEGATE_NOTION=0`, `DELEGATE_FIGMA=0`, `DELEGATE_NO_PONYTAIL=1` (Product/UX); prompt file `chmod 600`; `GEM_APP_OFF=1` kill switch enforced via `alias_available()`. | `test-stage1-efficiency.sh` §2, §3 |
| Attachment safety | Hardened (`e6b3d77`) | Rejects non-regular files, symlinks, and `>16` total attachments before dispatch (`gem_in_ok` check matching `delegate`), skipping `gem-app` cleanly to fallback. | `test-stage1-efficiency.sh` §7d |
| Concurrency lock | Hardened (`e6b3d77`) | Acquires `$KIT_HOME/locks/gem-app` around direct `gem-app` runs (stale-PID recovery, clean fallback if busy without touching live holder lock, released on completion/signal). | `test-stage1-efficiency.sh` §7a, §7b |
| Account-warning 7-day block | Hardened (`e6b3d77`) | `is_gem_account_warning()` matches `delegate`'s exact regex, writes 7-day block to `model-blocks.env`, prints stderr warning for Ivan, and skips retry. | `test-stage1-efficiency.sh` §7b |
| Quota reset window | Hardened (`e6b3d77`) | `gem_quota_reset()` uses Google's reported reset or 5h (`18000s`) fallback with no 30m cap (matching `delegate`; guarded against live CLI calls during `DELEGATE_TEST_RUN`). | `test-stage1-efficiency.sh` §7c |
| G6 family independence | Hardened (`e6b3d77`) | Explicit `--review-of` blocks same-family `gemini` reviews; under `subscriptions`, task-log `- Round: edit <alias>` is also enforced even when `--only gem-app` is passed without `--review-of`. `muse-app` remains blocked in `critique`. | `test-stage1-efficiency.sh` §3, §7e |
| G1 approval & G8 logging | Preserved | No autonomous writes; `append_log` logs every success, fallback, skip, and failure; Gemini `[span_N]` markers stripped. | `test-stage1-efficiency.sh` §3, §7 |

## 3. Shared Quota-Pool Verification (`pool_key()` vs. `models.env`)

| Pool Key | Mapped Aliases | Verification Status | Notes |
|---|---|---|---|
| `agy-gemini` | `agy`, `agy-med`, `agy-neon` | **Confirmed** | Matches existing PIPE-091 2-pool Antigravity split and `global/config/models.env`. |
| `agy-claude` | `agy-sonnet`, `agy-opus` | **Confirmed** | Matches existing PIPE-091 2-pool Antigravity split and `global/config/models.env`. |
| Per-alias keys | `codex-ds`, `codex-glm`, `luna-oc`, `ds-flash`, `hy4-flash`, `glm-flash`, `glm` | **Confirmed** | Separate OpenCode Go endpoints; intentionally isolated from `codex` subscription pool. |
| `claude` | `claude`, `claude-opus` | **Assumed — passive calibration** | Consistent with single Claude Code subscription architecture; verify passively during real daily usage (no synthetic probe). |
| `codex` | `codex`, `codex-med` | **Forward-looking — passive calibration** | `codex` is active; `codex-med` is not yet in `ALIASES` or `models.env` (zero runtime impact today). Calibrate passively when enabled. |
| `gem-app` | `gem-app`, `gem-app-hydrogen` | **Forward-looking — passive calibration** | `gem-app` is active; `gem-app-hydrogen` is not yet in `ALIASES` or `models.env` (zero runtime impact today). Calibrate passively when enabled. |
| `muse-app` | `muse-app` | **Unverified — passive calibration** | Isolated pool; calibrate passively during real usage once Orca completes the Muse bridge. |

## 4. Baseline Case 67 Confirmation (`test-delegate-fallback.sh`)

To confirm the two Case 67 failures (`PIPE-071: whole-call time limit; killed delegate stops its model`) are sandbox-induced rather than a Stage 1 regression, `test-delegate-fallback.sh` was run against an untouched detached worktree at baseline `705808f` and against Stage 1 `HEAD` (`e6b3d77`) in the same macOS sandbox:

- **Untouched baseline `705808f`:** `495 passed, 2 failed` — only Case 67 failed (`killed delegate exits fast (<5s)` and `kill is reported`), with sandbox errors `pgrep: Cannot get process list`, `/bin/ps: Operation not permitted`, and `sysmon request failed with error: sysmond service not found`.
- **Stage 1 `e6b3d77`:** `495 passed, 2 failed` — identical 2 failures in untouched Case 67; Cases 0–66 and 68–75 all passed.

## 5. Offline Validation Summary (Zero Live Calls / Zero Quota)

- `global/bin/tests/test-stage1-efficiency.sh`: **81/81 passed** (0 failed)
- `global/bin/tests/test-round-limit.sh`: **37/37 passed** (0 failed)
- `global/bin/tests/test-delegate-newfile-guard.sh`: **28/28 passed** (0 failed)
- `global/bin/tests/test-repo-guard.sh`: **53/53 passed** (0 failed)
- `global/bin/tests/test-delegate-fallback.sh`: **495/497 passed** (2 baseline-identical sandbox failures in untouched Case 67)

## 6. Independent Reviewer Checklist

1. Confirm `stage1.diff` touches only the 6 listed files and leaves `global/bin/delegate`, `global/bin/muse-app`, and `global/ai-connect/*` untouched.
2. Inspect `critique` lines covering `gem_in_ok`, `$KIT_HOME/locks/gem-app`, `is_gem_account_warning()`, `gem_quota_reset()`, and task-log G6 enforcement for `--only gem-app`.
3. Inspect `orca-kit-lib.sh` `pool_key()`, `alias_available()`, and `classify_failure()` for Bash 3.2 compatibility and zero-network offline behavior.
4. Confirm `orca-kit-doctor --preflight` performs no network calls or live CLI probes.
