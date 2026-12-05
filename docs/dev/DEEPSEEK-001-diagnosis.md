# DEEPSEEK-001: Diagnosis of Historical and Current DeepSeek Failures

## Executive Summary

DeepSeek's past failures across Hermes and `orca-kit` (`delegate` / `critique`) do **not** stem from a single DeepSeek outage. Across `/home/ubuntu/.hermes/logs/` (including rotated `.1`–`.3` logs), `/home/ubuntu/.local/share/opencode/log/opencode.log`, `/home/ubuntu/.config/orca-kit/runs/`, `/home/ubuntu/.hermes/cache/terminal-output/`, and `docs/logs/*.md` + `docs/dev/*.md`, failures fall into five distinct root causes:

1. **Permission rejection (OpenCode harness, NOT DeepSeek model — dominant current blocker):** Headless `opencode run` without `--auto` auto-rejects any tool call matching `action=ask` (printing `! permission requested: <perm> (<pattern>); auto-rejecting` and returning `Error: The user rejected permission to use this specific tool call.` to the model). Both `ds-flash` (`opencode-go/deepseek-v4.1-flash`) and `glm-flash` (`opencode-go/glm-5.3-flash`) fail identically under this condition, including the `2026-12-05 12:39` `DEEPSEEK-001` run (`run=dad133c1`) and `2026-12-05 12:16` `BOTSWITCH-001` critique (`run=d7837f2d`).
2. **402 / credits exhaustion (`2026-11-29`):** OpenCode Go / OpenCode Models credits hit zero on `2026-11-29` (`09:42:58–23:55:11` WIB), returning `HTTP 402: Insufficient balance` for `deepseek-v4.1-flash`.
3. **Bad model ID / wrong endpoint routing (`2026-11-29`, `2026-12-02`, `2026-12-03`):** Routing `deepseek-flash` through `antigravity-subscription-directsdk` (`agy://local`) during the `2026-12-02 14:46–14:48` local TUI benchmark, hitting `/zen/v1/` instead of `/zen/go/v1` (`2026-11-29`), a self-looping fallback entry (`2026-11-29`), and a trailing comma in `--fallback` (`ds-flash,` on `2026-12-03`).
4. **Error-reporting disguise in `delegate` and `critique`:** `global/bin/delegate` and `global/bin/critique` mask OpenCode permission rejections and stderr errors behind `no output` or `failed (limit, login, or model ID)`, making harness denials look like DeepSeek model/quota failures.
5. **Isolated tool-call schema / network / truncation incidents:** One JSON argument parse error in `write` (`2026-11-30 08:58`), one `APIConnectionError` (`2026-11-30 23:41`), two early `opencode: command not found` invocations (`2026-11-26 02:05`), and uncaptured `.partial` / 302s timeout runs where Mac-side OpenCode logs are unavailable on this VPS.

No failures were found for alias/model `deepseek-v4-pro` in any VPS log, cache, or doc; it appears only in model catalogs and notes describing valid `api.deepseek.com` model IDs (`deepseek-flash` / `deepseek-v4-pro`). Direct calls to `deepseek-flash` on `provider=deepseek` (`https://api.deepseek.com/v1`) logged **zero** API errors in `errors.log*` and succeeded cleanly on `2026-12-02`.

---

## Inventory of Every DeepSeek Failure Found

### 1. Aliases & Model Chain Checked (`/home/ubuntu/.hermes/config.yaml`, `_config_version: 51`)

All 8 active profiles (`dadjoke`, `general`, `heartbreak`, `ielts`, `meeting-transcriber`, `newbot`, `portfolio`, `todo`) hard-link to the master `/home/ubuntu/.hermes/config.yaml` (inode `786674`, link count `9`). Relevant model-chain entries:

- `model`: `provider: opencode`, `default: hy4-flash`
- `custom_providers`: `base_url: https://opencode.ai/zen/go/v1`, `extra_headers: {x-opencode-session: hermes-pipeline}`
- `providers.deepseek`: `base_url: https://api.deepseek.com/v1`, `key_env: DEEPSEEK_API_KEY`, `api_mode: chat_completions`, `model: deepseek-flash`
- `providers.opencode`: `base_url: https://opencode.ai/zen/go/v1`, `key_env: OPENCODE_API_KEY`, `api_mode: chat_completions`, `model: deepseek-v4.1-flash`, `model_display_name: DeepSeek V4.1 Flash (OpenCode)` (triggers startup warning `unknown config keys ignored: model_display_name`)
- `fallback_providers`:
  1. `antigravity` / `gemini-4-hydrogen-low`
  2. `deepseek` / `deepseek-flash` (`api_mode: chat_completions`)
  3. `custom` (`https://integrate.api.nvidia.com/v1`) / `nvidia/nemotron-3-ultra-550b-a55b`
  4. `agnes` / `agnes-3.0-flash`
- `global/config/models.env`: `M_DS_FLASH="opencode-go/deepseek-v4.1-flash"`, `CODEX_DS_MODEL="deepseek-v4.1-flash"`
- Key presence (boolean only, values not read/printed): `OPENCODE_API_KEY` present in `/home/ubuntu/.hermes/.env` and `/home/ubuntu/.config/orca-kit/keys.env`; `DEEPSEEK_API_KEY` present in `/home/ubuntu/.hermes/.env`.

### 2. Failure Table

| Timestamp | Host / Task / Bot / Profile | Alias / Model ID | Exact Error Text (masked) | Cause Category | Evidence |
|---|---|---|---|---|---|
| 2026-11-25 23:40 | Mac · `PIPE-007` · `dev (delegated)` | `ds-flash` (`opencode-go/deepseek-v4.1-flash`) | `Attempt 1 (ds-flash, 215s): died on external-directory permission auto-reject (tried cd /tmp for date-parse checks); no files written.` | permission rejection | `docs/logs/PIPE-007.md:5` |
| 2026-11-25 23:41 | Mac · `PIPE-007` · `dev (delegated)` | `ds-flash` (`opencode-go/deepseek-v4.1-flash`) | `no finish marker: the answer is cut off or is not a real answer. Kept as docs/dev/PIPE-007-fix.md.partial` | unknown | `docs/logs/PIPE-007.md:7-13` |
| 2026-11-26 02:05:18, 02:05:22 (2×) | VPS · `delegate` | `ds-flash` | `bash: line 1: opencode: command not found` | endpoint | `~/.config/orca-kit/runs/20261126-020518-2566467-ds-flash.err:1`, `20261126-020522-2566621-ds-flash.err:7` |
| 2026-11-26 02:18:38, 02:18:58 (2×) | VPS · `delegate` (`PIPE-010`) | `ds-flash` (`opencode-go/deepseek-v4.1-flash`) | `! permission requested: read (global/config/models.env); auto-rejecting` / `✗ Read global/config/models.env failed` / `Error: The user rejected permission to use this specific tool call.` | permission rejection | `~/.config/orca-kit/runs/20261126-021838-2579864-ds-flash.err:8-10`, `20261126-021858-2580269-ds-flash.err:7-9` |
| 2026-11-26 02:23:18 | VPS · `delegate` | `ds-flash` | `Error: You must provide a message or a command` | endpoint | `~/.config/orca-kit/runs/20261126-022318-2588132-ds-flash.err:1` |
| 2026-11-29 09:42:58 – 17:35:47 (71×) | VPS · Hermes gateway `Profile default` (Telegram sessions `20261129_094252_a2b2aab4`, `111832_6a490f1f`, `131630_74e9cd22`, `163230_ca4db00c`, `173459_6a14c1aa`) | `deepseek-v4.1-flash` via `provider=custom` (`https://opencode.ai/zen/go/v1`) | `API call failed (attempt 1/3, not retryable) error_type=APIStatusError ... summary=HTTP 402: Insufficient balance. Top up at https://opencode.ai/console/org_01M7RMXAJPYJARS1ABE6F7JGJ8/billing?credits=1.` | 402/credits | `errors.log.2:3520..18455` (69×), `errors.log.1:76,195` (2×) |
| 2026-11-29 11:18:39 – 11:26:14 (10×) | VPS · Hermes gateway `Profile default` (`20261129_111832_6a490f1f`) | `opencode/deepseek-v4.1-flash` | `Fallback skip: chain entry opencode/deepseek-v4.1-flash resolves to the same backend as the current one (https://opencode.ai/zen/go/v1)` | endpoint | `errors.log.2:8604..9388` |
| 2026-11-29 11:28:05, 11:32:45 (2×) | VPS · Hermes gateway `Profile default` (`20261129_111832_6a490f1f`) | `deepseek-v4.1-flash` via `provider=opencode` (`https://opencode.ai/zen/v1/`) | `HTTP 402: Insufficient balance. This request is pay-as-you-go, billed to OpenCode Models credits. Top up at https://opencode.ai/console/org_01M7RMXAJPYJARS1ABE6F7JGJ8/billing?credits=1. OpenCode Go covers only requests to the OpenCode Go provider.` | 402/credits (and wrong endpoint `/zen/v1/`) | `errors.log.2:9761,9915` |
| 2026-11-29 23:54:52 – 23:55:11 (3×) | VPS · `delegate` + `opencode` (`run=1a47d8a5`) | `ds-flash` (`opencode-go/deepseek-v4.1-flash`) | `Error: Insufficient balance. Top up at https://opencode.ai/console/org_01M7RMXAJPYJARS1ABE6F7JGJ8/billing?credits=1.` (`AI_APICallError: Insufficient balance...` in `opencode.log`) | 402/credits | `~/.local/share/opencode/log/opencode.log:930`, `~/.config/orca-kit/runs/20261129-235452-2857255-ds-flash.err:4`, `20261129-235511-2857757-ds-flash.err:4` |
| 2026-11-30 08:58 | VPS · `REPO-001` · `delegate` | `ds-flash` (`opencode-go/deepseek-v4.1-flash`) | `The arguments provided to the tool are invalid: Invalid input for tool write: JSON parsing failed: Text: {"filePath":"/home/ubuntu/product-workspace/global/bin/repo-guard",...` | tool-call schema | `~/.config/orca-kit/runs/20261130-085804-3283250-ds-flash.err:334` |
| 2026-11-30 23:41:12 | VPS · Hermes `thread=bg-review` (`20261130_223321_2b9edc3d`) | `deepseek-v4.1-flash` via `provider=custom` (`https://opencode.ai/zen/go/v1`) | `API call failed (attempt 1/3) error_type=APIConnectionError ... summary=Connection error.` | endpoint | `errors.log.1:13335,13337` |
| 2026-12-02 14:46:49 – 14:48:12 (4 sessions, 12+ log lines) | VPS · Hermes `platform=local` TUI benchmark (`local-0cf384...`, `local-e5f429...`, `local-c4199e...`, `local-5091e1...`) | `deepseek-flash` routed to `provider=antigravity-subscription-directsdk` (`agy://local`) | `API call failed (attempt 1/3) error_type=BrokenPipeError ... provider=antigravity-subscription-directsdk base_url=agy://local model=deepseek-flash summary=[Errno 32] Broken pipe` and `Title generation failed: Antigravity model error: invalid model selection (--model "deepseek-flash" --effort ""): model deepseek-flash is not recognized as a known model or custom model in settings` | bad model ID + endpoint (harness routed `deepseek-flash` to `agy://local`) | `errors.log.1:14261,14283-14285,14323`, `errors.log:1-3,8,30-32,37,59-61`, `agent.log.3:14790-14822` |
| 2026-12-02 (time unknown) | Mac · OpenCode | DeepSeek (exact alias/model unknown locally; likely `opencode-go/deepseek-v4.1-flash`) | User-reported: `The user rejected permission to use this specific tool call` | permission rejection (OpenCode approval/permission denial, NOT DeepSeek model failure) | `docs/logs/DEEPSEEK-001.md:20`; see analysis below |
| 2026-12-03 14:05:39 | VPS · Hermes terminal (`20261203_135610_2d8d89d9`) | `ds-flash,` (typo in `--fallback`) | `error: --fallback contains unknown alias 'ds-flash,'` | bad model ID (caller typo) | `errors.log:599`, `agent.log.2:8108` |
| Pre-2026-12-04 (`heartbreak-recovery`, `smoke-test`) | Mac · `SCOPE-001` `critique` (`run=a3d984f7`, `run=ab4b52c8`) | `ds-flash` (`opencode-go/deepseek-v4.1-flash`) | `ds-flash` critique called `read` on `/Users/ivanbayu/code/product-workspace/global/standards/app-AGENTS.md`, triggering `external_directory` (`.../global/standards/*`) -> `action=ask` -> auto-rejected | permission rejection | `docs/dev/OPENCODE-PERMS-001.md:19-20` |
| 2026-12-04 20:20 | Mac · `AUDIT-001-FIX-PORT` · `dev critique` | `ds-flash` (`opencode-go/deepseek-v4.1-flash`) | `critique failed after 302s` / `Found: no output` | unknown (300s `DELEGATE_TIMEOUT` hit; Mac stderr uncaptured) | `docs/logs/AUDIT-001-FIX-PORT.md:51-57` |
| 2026-12-04 21:20, 21:24 (2×) | Mac · `TASKLOCK-001` · `dev critique` (`run=4e809441`) | `ds-flash` (`opencode-go/deepseek-v4.1-flash`) | `not a real critique (kept as docs/dev/critiques/2026-12-04-ds-flash-9.md.partial)` — `bash` probe touching `/tmp/tlprobe/a/b` triggered `external_directory` `/tmp/tlprobe/a/*` -> `action=ask` -> auto-rejected | permission rejection | `docs/logs/TASKLOCK-001.md:43-57`, `docs/dev/OPENCODE-PERMS-001.md:11,21` |
| 2026-12-05 ~12:16 WIB (`05:16:15Z`) | VPS · `BOTSWITCH-001` · `dev critique` (`run=d7837f2d`) | `ds-flash` (`opencode-go/deepseek-v4.1-flash`) | `! permission requested: external_directory (/home/ubuntu/product-workspace/*); auto-rejecting` / `Error: The user rejected permission to use this specific tool call.` / `✗ ds-flash failed (limit, login, or model ID).` | permission rejection | `opencode.log:16126-16127`, `~/.hermes/cache/terminal-output/out-1796447679-4089408-fce0.log:872-898` |
| 2026-12-05 12:39 WIB (`05:39:40Z`) | VPS · `DEEPSEEK-001` · `dev (delegated)` (`run=dad133c1`) | `ds-flash` (`opencode-go/deepseek-v4.1-flash`) | `! permission requested: external_directory (/home/ubuntu/.hermes/logs/*); auto-rejecting` / `Error: The user rejected permission to use this specific tool call.` (2×) -> `delegate`: `✗ ds-flash failed after 14s: no output` | permission rejection | `opencode.log:16493-16495`, `~/.config/orca-kit/runs/20261205-123926-951767-ds-flash.err:97-102`, `errors.log:2609`, `docs/logs/DEEPSEEK-001.md:24-30` |

Note on `deepseek-v4-pro`: Zero failures found across all searched logs, caches, and docs.

Note on non-`ds-flash` corroboration: `glm-flash` (`opencode-go/glm-5.3-flash`) hit the identical OpenCode permission rejection in `~/.config/orca-kit/runs/20261126-021928-2580811-glm-flash.err:6-8`, `20261126-021935-2580811-glm-flash.err:7-9` (`read (global/config/models.env)`), and `20261205-121645-929358-glm-flash.err:83-85` (`external_directory (/etc/systemd/*)`).

---

## Hypothesis Test: Permission Rejection & the 2026-12-02 Mac Incident

### Search Results for Rejection Phrases

Searching `/home/ubuntu/.hermes/`, `/home/ubuntu/.local/share/opencode/log/`, `/home/ubuntu/.config/orca-kit/runs/`, and `/home/ubuntu/product-workspace/docs/` found:

- **Exact string `"Error: The user rejected permission to use this specific tool call."`** appears verbatim in 7 OpenCode stderr logs on this VPS:
  - `~/.config/orca-kit/runs/20261126-021838-2579864-ds-flash.err:10` (`ds-flash`)
  - `~/.config/orca-kit/runs/20261126-021858-2580269-ds-flash.err:9` (`ds-flash`)
  - `~/.config/orca-kit/runs/20261126-021928-2580811-glm-flash.err:8` (`glm-flash`)
  - `~/.config/orca-kit/runs/20261126-021935-2580811-glm-flash.err:9` (`glm-flash`)
  - `~/.config/orca-kit/runs/20261205-121645-929358-glm-flash.err:85` (`glm-flash`)
  - `~/.config/orca-kit/runs/20261205-123926-951767-ds-flash.err:99,102` (`ds-flash`)
  - `~/.hermes/cache/terminal-output/out-1796447679-4089408-fce0.log:874` (`ds-flash`)
- In **every** case, the immediately preceding stderr line is OpenCode's CLI auto-reject notice:
  `! permission requested: <permission> (<pattern>); auto-rejecting`
- Per `docs/dev/OPENCODE-PERMS-001.md:7-10` (verified directly against OpenCode `1.19.6`'s `opencode.exe` on the Mac), in headless `opencode run` without `--auto`, any `permission.asked` event (`action=ask`) is handled by printing `permission requested: <perm> (<patterns>); auto-rejecting` to stderr and replying `reply: "reject"`. OpenCode then returns `Error: The user rejected permission to use this specific tool call.` as the tool-call error to the running agent.

### Determination for the 2026-12-02 Mac Incident

- **Verdict:** **OpenCode approval/permission denial (NOT a DeepSeek model failure).**
- **Why:**
  1. `"The user rejected permission to use this specific tool call"` is OpenCode's own runtime error string whenever `permission.asked` receives `reply: "reject"` (either automatically in headless `opencode run`, or from an interactive TUI rejection). DeepSeek's API does not emit this message.
  2. Non-DeepSeek models (`glm-flash` on `opencode-go/glm-5.3-flash`) fail with the exact same error string when OpenCode rejects `read` or `external_directory`.
  3. On `2026-12-02` (two days before `OPENCODE-PERMS-001` was merged on `2026-12-04`), the Mac's `~/.config/opencode/opencode.json` allowed only `"/Users/ivanbayu/code/product-workspace/global/process/*": "allow"`, so any external `read`/`bash` path outside the active worktree triggered `external_directory -> ask -> reject` (`docs/dev/OPENCODE-PERMS-001.md:13-21`).
- **Unknowns:** The Mac's local `~/.local/share/opencode/log/opencode.log` from `2026-12-02` is not present on this Linux VPS, so the specific tool/path that triggered the `2026-12-02` Mac rejection cannot be read from here.

---

## What Is Still Broken Now (2026-12-05)

1. **`OPENCODE_PERMISSION` in `global/bin/orca-kit-lib.sh` still breaks `ds-flash` (and `glm-flash`) when reading legitimate paths outside the repo/worktree:**
   - **Mechanism:** On this VPS, `/home/ubuntu/.config/opencode/opencode.jsonc:26` sets `"external_directory": "allow"`. However, `global/bin/orca-kit-lib.sh:209-257` (`opencode_perm_json`, added in `OPENCODE-PERMS-001`) injects `OPENCODE_PERMISSION='{"external_directory":{...},"edit":...,"bash":{...}}'` with only `global/*`, `/tmp/*`, `$TMPDIR/*`, and linked `<git-common-dir>/*`. When OpenCode deep-merges `OPENCODE_PERMISSION` onto `opencode.jsonc`, the object overwrites `"external_directory": "allow"` and restores `build`'s default `"*": "ask"` for every other path.
   - **Supporting evidence (today, 2026-12-05):**
     - `run=dad133c1` (`12:39:40` WIB, `DEEPSEEK-001`): `ds-flash` tried to access `/home/ubuntu/.hermes/logs/*` -> `action.action=ask` -> auto-rejected -> exited after 14s with no output (`opencode.log:16494-16495`, `20261205-123926-951767-ds-flash.err:97-102`).
     - `run=d7837f2d` (`12:16:15` WIB, `BOTSWITCH-001` `critique`): `ds-flash` ran from `/home/ubuntu/.local/state/git-sync/worktree` and ran `cd /home/ubuntu/product-workspace` -> `action.action=ask` -> auto-rejected (`opencode.log:16126-16127`, `out-1796447679-4089408-fce0.log:872-874`).
     - `run=2c50007a` (`12:17:29` WIB): `glm-flash` hit the same `action.action=ask` auto-reject on `/etc/systemd/*` (`opencode.log:16288-16289`, `20261205-121645-929358-glm-flash.err:83-85`).

2. **`delegate` and `critique` still misreport permission denials (and other stderr errors) as model/quota failures:**
   - `global/bin/delegate:384-386` prints `exit $A_ST (limit, login, or model ID)` or `no output` without surfacing `! permission requested: ...; auto-rejecting`, `The user rejected permission...`, or `Insufficient balance` from `$ar_errlog`.
   - `global/bin/critique:144` prints `✗ $c failed (limit, login, or model ID)` and does not capture OpenCode's stderr to a log file, hiding `auto-rejecting` completely (observed in `out-1796447679-4089408-fce0.log:872-898` and `docs/dev/OPENCODE-PERMS-001.md:16`).

3. **Minor Hermes `config.yaml` hygiene / model-routing notes (not currently blocking DeepSeek API calls):**
   - `providers.opencode.model_display_name` (plus `zaicode`, `gemini`, `agnes` in `/home/ubuntu/.hermes/config.yaml:256,275,281,292`) emits `unknown config keys ignored: model_display_name` on every gateway/CLI startup.
   - `providers.opencode` (`https://opencode.ai/zen/go/v1`, `deepseek-v4.1-flash`) was actively streaming today (`2026-12-05` `opencode.log` `run=d7837f2d` and `run=dad133c1`) prior to the `external_directory` auto-rejection, indicating OpenCode Go was not 402-blocked at that time; live balance for `providers.deepseek` (`api.deepseek.com/v1`, `deepseek-flash`) was not probed (no-live-call constraint).

---

## Suggested Task Log Entry (`docs/logs/DEEPSEEK-001.md`)

```markdown
## 2026-12-05 12:45 · dev (delegated) · Gemini 4 Hydrogen (High) · READ-ONLY DISCOVERY for task DEEPSEEK-001
- Read: docs/logs/DEEPSEEK-001.md, docs/logs/*.md, docs/dev/OPENCODE-PERMS-001*.md, ~/.hermes/config.yaml, ~/.config/opencode/opencode.jsonc, ~/.hermes/logs/{agent,errors,gateway}.log*, ~/.local/share/opencode/log/opencode.log, ~/.config/orca-kit/runs/*ds-flash*, ~/.hermes/cache/terminal-output/*, global/bin/{orca-kit-lib.sh,delegate,critique}
- Did: read-only root-cause discovery (no files modified, no live model calls) → docs/dev/DEEPSEEK-001-diagnosis.md
- Found: 0 failures for `deepseek-v4-pro`; past DeepSeek failures split across (1) OpenCode headless permission auto-rejection (`! permission requested: ...; auto-rejecting` -> `Error: The user rejected permission to use this specific tool call.`, also seen identically on `glm-flash`), (2) `2026-11-29` HTTP 402 Insufficient balance on OpenCode Go/Models, (3) `2026-12-02` `agy://local` misrouting of `deepseek-flash` + minor CLI/schema/endpoint errors. The `2026-12-02` Mac incident was an OpenCode permission denial, not a DeepSeek model failure. Still broken now: `OPENCODE_PERMISSION` in `orca-kit-lib.sh` overwrites `opencode.jsonc`'s `"external_directory": "allow"`, causing today's (`2026-12-05`) `ds-flash` failures on `~/.hermes/logs/*` (`run=dad133c1`) and main checkout (`run=d7837f2d`), while `delegate`/`critique` disguise stderr denials as `no output` or `(limit, login, or model ID)`.
- Decided: —
- Next: dev owner reviews `docs/dev/DEEPSEEK-001-diagnosis.md` and triages fixes for `orca-kit-lib.sh` (`OPENCODE_PERMISSION` external read scope) and `delegate`/`critique` stderr error surfacing.
- Status: done
```
