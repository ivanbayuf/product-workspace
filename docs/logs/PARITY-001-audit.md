## 1. Divergences

### 1.1 `multi-model-pipeline` skill missing from Hermes runtime
- **Orca side:** `global/skills/multi-model-pipeline/SKILL.md:1-11` is symlinked into `~/.claude/skills/multi-model-pipeline` and `~/.gemini/skills/multi-model-pipeline`, and referenced by `~/.orca/bots/dev/SOUL.md:6`.
- **Hermes side:** `~/.hermes/skills/` has no `multi-model-pipeline` entry, all seven `~/.hermes/profiles/*/skills/` directories are empty, and `~/.hermes/config.yaml:1225` (`skills.external_dirs`) is commented out — yet `~/.hermes/SOUL.md:13` and `global/bots/souls.json:99,118,136,153,170,188,205` instruct Hermes bots to load `skills/multi-model-pipeline/SKILL.md`.
- **Impact:** Hermes cannot resolve `multi-model-pipeline` via its skill loader, so Hermes runs without the canonical pipeline spec that Orca bots load.
- **Tier:** `Medium`
- **Smallest fix:** Symlink `global/skills/multi-model-pipeline` into `~/.hermes/skills/multi-model-pipeline` (or enable `skills.external_dirs` in `~/.hermes/config.yaml:1225` pointing to `global/skills`) so both runtimes load the single repo `SKILL.md`.

### 1.2 Split runner CLI (`delegate` vs `hermes-delegate`), missing PATH symlinks, and `critique` bypassing Codex wrapper
- **Orca side:** `~/.local/bin/delegate`, `~/.local/bin/critique`, `~/.local/bin/fallback`, and `~/.local/bin/agent` symlink to `global/bin/*`; `global/bots/souls.json:13,30,51,72` and `global/standards/app-AGENTS.md:39` invoke `delegate` and `critique`.
- **Hermes side:** `global/skills/multi-model-pipeline/SKILL.md:121,190,274`, `global/skills/multi-model-pipeline/references/bug-fix-pipeline.md:30`, and `global/standards/app-AGENTS.md:39` mandate `hermes-delegate` (`global/bin/hermes-delegate:1-18`), while `global/bots/souls.json:94,100,113,119,131,137,149,154,166,172,184,189,201,206` and `~/.hermes/SOUL.md:6,14` still tell Hermes to call `delegate`. Neither `hermes-delegate` nor `repo-guard` is symlinked in `~/.local/bin`, and `global/bin/critique:78` calls `headless_cmd` (`global/bin/orca-kit-lib.sh:245`) without setting `DELEGATE_CODEX_EXEC`, bypassing `pipeline-codex` on VPS.
- **Impact:** The same step command cannot run unchanged across runtimes: `hermes-delegate` is absent from PATH on Mac, Hermes SOULs call `delegate`, and `critique` fails on VPS when `codex` runs.
- **Tier:** `Medium`
- **Smallest fix:** Delete `global/bin/hermes-delegate`, auto-select `pipeline-codex` inside `global/bin/orca-kit-lib.sh:245` when present (honoring `DELEGATE_CODEX_EXEC`), and update `SKILL.md`, `bug-fix-pipeline.md`, and `app-AGENTS.md` to call `delegate` everywhere.

### 1.3 Asymmetric `repo-guard` gating, missing local bindings/binary, env-passthrough gap, and worktree false positives
- **Orca side:** `global/bin/delegate:252-253`, `global/bots/soul-template.md:16-18`, and `global/skills/multi-model-pipeline/SKILL.md:199` bypass `repo-guard` whenever `ORCA_AGENT_SESSION_ID` is set; Orca bots never run `repo-guard show` or `repo-guard check`.
- **Hermes side:** `global/bots/soul-template.md:9-15`, `global/skills/multi-model-pipeline/SKILL.md:184-190`, and `global/skills/multi-model-pipeline/references/bug-fix-pipeline.md:9` require `repo-guard show`/`check`, and `global/bin/delegate:256-309` enforces it on `--edit` (exiting 9 if unbound). Locally, `repo-guard` is not on PATH (`~/.local/bin`), zero `project.yaml` files exist under `~/.hermes/` or `~/.hermes/profiles/*/`, `~/.hermes/config.yaml:465` (`terminal.client_env_passthrough`) omits `ORCA_AGENT_SESSION_ID`, and `global/bin/repo-guard:503` checks `os.path.exists(.../.git)` — flagging separate git worktrees (mandated by `AGENTS.md:33`) as duplicate clones (`global/bin/repo-guard:821-843`, exit 4).
- **Impact:** Identical `--edit` calls succeed in Orca, fail with exit 9 (unbound) or exit 3 (missing binary) in Hermes, and fail with exit 4 whenever a git worktree exists beside the main checkout.
- **Tier:** `High`
- **Smallest fix:** Symlink `repo-guard` into `~/.local/bin`, fix `global/bin/repo-guard:503` to skip worktrees sharing `--git-common-dir`, add `ORCA_AGENT_SESSION_ID` to `terminal.client_env_passthrough` (`~/.hermes/config.yaml:465`), and rely solely on `delegate`'s pre-edit guard instead of divergent bot-prompt ceremony.

### 1.4 All 8 live Hermes `SOUL.md` files drifted from `soulgen.py`
- **Orca side:** `~/.orca/bots/{product,ux,ui,dev,to-do}/SOUL.md` all pass `soulgen.py --check` against `global/bots/soul-template.md:1-35` and `global/bots/souls.json:2-86`.
- **Hermes side:** `~/.hermes/SOUL.md:5-14,35`, `~/.hermes/profiles/{dadjoke,general,heartbreak,ielts,meeting-transcriber,newbot2}/SOUL.md:5-15,33-34`, and `~/.hermes/profiles/todo/SOUL.md:27` all fail `soulgen.py --check`. They still contain the Orca-only `ORCA_AGENT_SESSION_ID` bullet (`SOUL.md:11`), stale `--redacted` wording (`SOUL.md:14` vs `SKILL.md:27`), stale `Process:` framing (`SOUL.md:5`), and stale `product-workspace` triage reference (`SOUL.md:35` vs `AGENTS.md:35-45`).
- **Impact:** Hermes orchestrators execute outdated rules that diverge from Orca bots generated from the same template.
- **Tier:** `Minor`
- **Smallest fix:** Run `python3 global/scripts/soulgen.py --platform all` so every live Orca and Hermes `SOUL.md` is rendered from `global/bots/soul-template.md` + `global/bots/souls.json`.

### 1.5 Hardcoded VPS paths (`/home/ubuntu/...`, `/etc/hermes/.env`) vs Mac paths (`~/code/...`)
- **Orca side:** `global/config/models.env:45-46` (`CODE_DIR`, `PROCESS_DIR`), `global/bots/souls.json:8,51,83` (line 51 hardcodes a Mac-specific absolute home path for `delegate`), and `global/standards/app-AGENTS.md:3,8` assume `~/code/product-workspace` and `~/.config/orca-kit/keys.env` (`global/bin/orca-kit-lib.sh:5,9`).
- **Hermes side:** `global/bots/souls.json:103,129,135,147,199,217`, `~/.hermes/SOUL.md:17`, `~/.hermes/profiles/{newbot2,dadjoke,meeting-transcriber,todo}/SOUL.md`, `global/bin/repo-guard-autobind:19`, `global/bin/notion-update-page:44,367-377`, and `global/skills/multi-model-pipeline/references/invoking-workers.md:60` hardcode `/home/ubuntu/...` and `/etc/hermes/.env` — even while `global/bots/souls.json:94,113,130,148,165,183,200` point Hermes to `~/code/product-workspace/...` in the same files.
- **Impact:** Hermes profiles break on Mac whenever they run hardcoded `/home/ubuntu/...` commands (e.g., `todo.py`), and `notion-update-page` / `repo-guard-autobind` fail key/binary lookup on Mac unless env vars are manually exported.
- **Tier:** `Medium`
- **Smallest fix:** Replace hardcoded OS/host paths in `global/bots/souls.json`, `global/standards/app-AGENTS.md`, and `global/bin/*` with `~/code/product-workspace` (or `$(dirname "$0")` / `$KIT_HOME/keys.env` fallback) derived from one config (`models.env`).

### 1.6 Model & delegation configuration split across three unlinked sources
- **Orca side:** `global/config/models.env:5-42` defines pipeline aliases (`M_*`, `ROLE_*`, `CRITICS_*`, `SWARM_MAX_WORKERS`), while `~/.orca/bots/{dev,product,ux,ui,to-do}/bot.json:4` (`agent` key) configures each bot host engine independently; `~/.orca/bots/ux/bot.json:4` (`agent`) already disagrees with `global/config/models.env:31` (`ROLE_UX`).
- **Hermes side:** `~/.hermes/config.yaml:80-119` (`model.default`, `model.provider`, `model.base_url`), `1373-1387` (`agent.reasoning_effort`, `agent.reasoning_overrides`), and `1894-1941` (`delegation.max_iterations`, commented `delegation.backends.model_map`, `delegation.backends.profile_routes`, `delegation.fallback_providers`) define a separate Hermes-native model and subagent layer; none of the 7 `~/.hermes/profiles/*/` have per-profile `config.yaml` files, and Hermes does not read `models.env` or `SWARM_MAX_WORKERS`.
- **Impact:** Updating `models.env` does not stay in sync with Orca `bot.json` or Hermes `config.yaml`, and Hermes's built-in `delegate_task` bypasses `delegate`, `model-blocks.env` quota tracking, and task-log writes.
- **Tier:** `Medium`
- **Smallest fix:** Keep `global/config/models.env` as the sole model-alias source for pipeline steps, align `~/.orca/bots/ux/bot.json` (`agent`) with `models.env:31`, and ensure both runtimes invoke pipeline workers exclusively through `delegate` (never Hermes `delegate_task`).

### 1.7 Asymmetric role rules between Orca role bots and Hermes multi-role profiles
- **Orca side:** `global/bots/souls.json:14,29-33,50-54,70-74` (and `~/.orca/bots/{product,ux,ui,dev}/SOUL.md`) encode role-specific pipeline constraints — Product `critique`, UX forbidding `critique` + sizing prompt + desk-research handoff, UI `~/.claude/skills` path + one-screen-at-a-time pilot rule + forbidding `critique`, and Dev build/review/polish flow.
- **Hermes side:** `global/bots/souls.json:97-210` (`~/.hermes/SOUL.md` and all 6 pipeline profiles) use generic Task Router bullets without those role constraints, and `~/.hermes/skills/` exposes only 2 of the ~40 design/coding skills present in `~/.claude/skills/`.
- **Impact:** Running UX, UI, or Dev steps through Hermes misses role gates enforced by Orca bots (e.g., forbidding `critique` on UX/UI, checking the first UI screen against the pilot, or loading UI design skills).
- **Tier:** `Medium`
- **Smallest fix:** Put every required role rule once in `global/skills/multi-model-pipeline/SKILL.md` §3, strip duplicate role bullets from `global/bots/souls.json`, and share one skills directory via `skills.external_dirs`.

### 1.8 To-Do bot behavior and template mismatch
- **Orca side:** `global/bots/souls.json:83` (`~/.orca/bots/to-do/SOUL.md:9-11`) tells the bot to run `todo.py digest --pull` and `todo.py list` and "Report results concisely", violating `AGENTS.md:57` and `global/bots/todo.md:16-17,51` (which mandate `todo.py digest --sync` and verbatim stdout).
- **Hermes side:** `global/bots/souls.json:103,217` (`~/.hermes/SOUL.md:17`, `~/.hermes/profiles/todo/SOUL.md:8-13`) run `todo.py digest --sync` verbatim with auto-done instructions, but hardcode `/home/ubuntu/product-workspace`; `global/scripts/todo.py:580-613,762` adds an Orca Bots section only when `orca` CLI is available, and `global/scripts/soulgen.py:23-27,40-59` drops the `## Replies` block for both non-pipeline To-Do bots.
- **Impact:** Identical "what's my to-do?" requests in Orca vs Hermes produce differently formatted digests, Orca skips syncing auto-completed items, and Hermes fails on Mac due to the VPS path.
- **Tier:** `Medium`
- **Smallest fix:** Deduplicate both `souls.json` To-Do entries to point at `global/bots/todo.md` with `todo.py digest --sync` verbatim and non-host-specific paths, and include `## Replies` in `global/scripts/soulgen.py:23-27`.

### 1.9 Stale Orca `MEMORY.md` entries overriding `SKILL.md`
- **Orca side:** `~/.orca/bots/dev/MEMORY.md:5` and `~/.orca/bots/ui/MEMORY.md:4` retain obsolete `PIPE-022` fallback chains (`Medium` and `★` disagree with `SKILL.md:284,286`), and `~/.orca/bots/ux/MEMORY.md:4,7` allows running `codex` critique directly and names `-run2` files (contradicting `global/bots/souls.json:25` and `global/bin/delegate:112-118`).
- **Hermes side:** `~/.hermes/memories/` and all `~/.hermes/profiles/*/memories/` are empty.
- **Impact:** Orca Dev, UI, and UX bots apply superseded fallbacks and in-place execution rules that Hermes does not, causing different model selections for the same request.
- **Tier:** `Minor`
- **Smallest fix:** Delete the superseded lines from `~/.orca/bots/{dev,ui,ux}/MEMORY.md` via `orca bot memory forget` so `SKILL.md` is the sole routing authority.

### 1.10 Interactive / Orca-only CLI assumptions in shared `global/bin/` tools
- **Orca side:** `global/bin/critique:53` blocks on interactive `read -r id` when `--task` is omitted; `global/bin/fallback:9-16`, `global/bin/agent:35`, and `~/.local/bin/role:32` require interactive stdin and/or `open_tab` (`global/bin/orca-kit-lib.sh:266-286`, calling `orca terminal create`); `global/bin/orca-kit-lib.sh:212-216` assumes macOS `pbcopy`; `global/bin/orca-kit-doctor:14,17,71-82` requires `orca` and checks `~/.orca/bots/*/bot.json` only.
- **Hermes side:** Hermes executes commands non-interactively without `orca` or `pbcopy` (`~/.hermes/config.yaml:444` `terminal.timeout` kills hung prompts), and `orca-kit-doctor` never inspects Hermes SOULs, skills, or config.
- **Impact:** `critique` hangs under Hermes if `--task` is omitted, interactive tab helpers fail or degrade outside Orca, and health checks miss Hermes drift.
- **Tier:** `Medium`
- **Smallest fix:** Make `global/bin/critique:53` fail fast non-interactively (`die` like `global/bin/delegate:109`), and delete the unused interactive tab wrappers (see §2).

### 1.11 Dual Notion-publish workflows and MCP server names
- **Orca side:** `global/standards/app-AGENTS.md:48` and `global/bin/orca-kit-lib.sh:235` (`mcp__claude_ai_Notion`) apply Product/UX updates via Notion MCP on `"push"`.
- **Hermes side:** `global/bin/orca-kit-lib.sh:235` pre-approves `mcp__Workers` for VPS headless Claude, while `global/bin/notion-update-page:9-13,44,282,367-377,440,775` (not symlinked in `~/.local/bin`, not cited in `SKILL.md` or `app-AGENTS.md`) implements a separate draft-branch + `"publish <hash>"` + `/etc/hermes/.env` (`OPENCODE_API_KEY`) flow with a hardcoded fallback project branch name.
- **Impact:** Product/UX Notion updates use different tools, credentials, and approval triggers across runtimes.
- **Tier:** `Medium`
- **Smallest fix:** Pick one Notion-update mechanism for both runtimes (Notion MCP per `app-AGENTS.md:48`, or `notion-update-page` symlinked in `~/.local/bin` reading `$KIT_HOME/keys.env`) and remove the other.

### 1.12 Stale model ID and fixed-bug notes in `SKILL.md` references
- **Orca side:** `global/config/models.env:8` (`M_LUNA`) holds the current Luna model ID, and `global/skills/multi-model-pipeline/pipeline-log.py:236-237` already overwrites `run_id` and `time` on `append-run`.
- **Hermes side:** `global/skills/multi-model-pipeline/references/invoking-workers.md:7` hardcodes an older unprefixed Luna model ID and `invoking-workers.md:60` cites only `/etc/hermes/.env`, while `references/dry-run-procedure.md:31-33` still reports the fixed `setdefault` bug (contradicting `references/invoking-workers.md:71`).
- **Impact:** Hermes workers following `invoking-workers.md` hit a wrong model ID or missing env file instead of using `delegate` and `models.env`.
- **Tier:** `Minor`
- **Smallest fix:** Delete the hardcoded model IDs/env paths in `references/invoking-workers.md:5-13,60` (use `delegate`) and delete the obsolete known-issue block in `references/dry-run-procedure.md:31-33`.

## 2. Removable steps

- `global/bin/hermes-delegate:1-18` — Thin wrapper duplicating `delegate`; moving `pipeline-codex` auto-detection into `global/bin/orca-kit-lib.sh:245` eliminates a whole parallel CLI entrypoint.
- `global/bin/fallback:1-42` — Interactive stdin + Orca-tab manual takeover script superseded by `delegate --fallback` (`global/bin/delegate:469-616`) and unusable on Hermes.
- `global/bin/agent:1-35` and `~/.local/bin/role:1-32` — Legacy interactive Orca-tab launchers (`role` isn't tracked in `global/bin/` and still points to the dead `pipelines.md` stub at `~/.local/bin/role:21`), superseded by bots and `delegate`.
- `global/process/pipelines.md:1-3` (and its check at `global/bin/orca-kit-doctor:52-56`) — Empty 3-line redirect stub whose only caller is legacy `~/.local/bin/role:21`.
- `indexes/tasks.yaml:1-26` (and mentions in `AGENTS.md:15`, `global/standards/handoffs.md:29`) — Unused legacy YAML backup never read by any script since `indexes/tasks.json` replaced it.
- `global/bin/repo-guard-autobind:1-151` — Hermes-only heuristic scanner that hardcodes `/home/ubuntu/product-workspace` (line 19), refuses ambiguous repos anyway, and duplicates `repo-guard bind`.
- `global/bin/delegate:171-213` (`strip_userinfo_print`) — 43-line shell copy of `global/bin/repo-guard:358-383` (`strip_userinfo`) maintained solely to print exit-9 hints.
- `global/bin/orca-kit-doctor:37,107` (`mimo` Codex profile check) and unused aliases `codex-ds`, `codex-glm`, `glm` in `global/bin/orca-kit-lib.sh:173` / `global/config/models.env:7,22-23` — Dead aliases and profile checks absent from `SKILL.md` §1 and §3.
- `global/skills/multi-model-pipeline/references/invoking-workers.md:5-13,57-62` — Direct HTTP `curl` worker recipes that bypass `delegate`, duplicate `orca-kit-doctor --live`, and hardcode stale model IDs and `/etc/hermes/.env`.
- `global/skills/multi-model-pipeline/references/dry-run-procedure.md:31-33` — Obsolete "Known open issue" block for an `append-run` bug already fixed in `global/skills/multi-model-pipeline/pipeline-log.py:236-237`.
- `global/skills/multi-model-pipeline/SKILL.md:185` and `global/bots/soul-template.md:10-12` (manual `repo-guard show` session-start prompt and manual pre-edit `repo-guard check`) — Redundant bot-prompt ceremony when `global/bin/delegate:249-310` already enforces `repo-guard check` on every `--edit` step.
- `global/skills/multi-model-pipeline/SKILL.md:228-229` and `global/skills/multi-model-pipeline/references/bug-fix-pipeline.md:28` (writing every multi-step / bug note to `.pipeline/plans/<task>.md` before delegating) — Duplicates the saved prompt file in `global/bin/delegate:128-150` and `docs/logs/<task-id>.md`.
- `global/skills/multi-model-pipeline/SKILL.md:216,221-225` and `global/skills/multi-model-pipeline/references/bug-fix-pipeline.md:58-59` (`.pipeline/pending/<run_id>.diff` snapshot + sha256 logging on "ship") — Unapplied duplicate of `git diff` on a branch where Git commits and PRs already capture the diff and SHA.
- `global/skills/multi-model-pipeline/SKILL.md:302-304` and `global/skills/multi-model-pipeline/references/bug-fix-pipeline.md:48` (mandatory separate read-only `ds-flash` review worker on every `Minor` 1-line fix) — Adds a second worker run and diff-file pipeline on trivial 1-line fixes that already require user diff approval (`SKILL.md:258`).
- `AGENTS.md:53` and `global/scripts/tasklock.py:1-294` (manual `claim`/`release` file locks in `indexes/tasks.json`) — Unused lock ceremony (`indexes/tasks.json:672` has zero active locks, `delegate` never calls `tasklock.py`, and single-writer git worktrees already isolate edits).
- `global/bots/souls.json:102,121,139,156,174,191,208` (`Slash commands are retired. Do not load skills/pipeline-roles.`) and `global/bots/souls.json:171` (duplicate Pre-flight Check bullet in `heartbreak`) — Historical leftovers (`skills/pipeline-roles` does not exist in `~/.hermes/skills/`, and Standing Rule #11 is already in `scope_line`).
- `global/process/dev.md:9,103` — Outdated pointer claiming model assignments live in `AGENTS.md` and an optional Architecture review step absent from `SKILL.md:113-119`.
- `~/.orca/bots/backups-PIPE-027/` and `~/.orca/bots/*/SOUL.md.bak-*` — Stale manual backups superseded by Git history and `soulgen.py`.

## 3. Top 3 priorities

1. **Unify the runner and skill discovery (Divergences 1.1 & 1.2):** Delete `global/bin/hermes-delegate`, move `pipeline-codex` detection into `global/bin/orca-kit-lib.sh:245`, make `global/bin/critique:53` non-interactive, symlink `repo-guard` into `~/.local/bin`, and expose `global/skills/multi-model-pipeline` to `~/.hermes/skills/` (or `skills.external_dirs`). Without this, Orca and Hermes literally cannot load the same spec or execute the same commands.
2. **Eliminate `repo-guard` runtime asymmetry and worktree breakage (Divergence 1.3):** Fix `global/bin/repo-guard:503` so git worktrees are not rejected as duplicate clones, add `ORCA_AGENT_SESSION_ID` to `~/.hermes/config.yaml:465` (`terminal.client_env_passthrough`), and remove the manual `repo-guard show`/`check` prompt ceremony from `soul-template.md` / `SKILL.md` so `delegate` enforces one consistent pre-edit check across runtimes.
3. **Resync and deduplicate bot definitions, paths, and memories (Divergences 1.4, 1.5, 1.7, 1.8 & 1.9):** Move role constraints out of `global/bots/souls.json` into `SKILL.md` §3, replace hardcoded `/home/ubuntu/...` and Mac-specific home paths, align To-Do bot specs to `global/bots/todo.md`, regenerate all Orca and Hermes `SOUL.md` files via `soulgen.py --platform all`, align `~/.orca/bots/ux/bot.json` with `models.env:31`, and clear stale Orca `MEMORY.md` overrides.

## 4. Not verified

- **Remote Hermes VPS host** (`/home/ubuntu/...`, `/etc/hermes/.env`, `/usr/local/bin/pipeline-codex`, VPS `~/.hermes/` config/profiles/skills/symlinks, and VPS cron jobs): unreachable from this local macOS checkout; live VPS state is unknown.
- **Orca app internals:** exact environment variables injected beyond `ORCA_AGENT_SESSION_ID`, how Orca maps `bot.json` `agent` names to underlying CLIs/models, and whether Orca reads `CLAUDE.md` vs `AGENTS.md` vs `SOUL.md` at session start are unknown.
- **Hermes runtime internals and plugins:** code inside `~/.hermes/plugins/` (including `orca-status`), `~/.hermes/state.db`, and credential/env files (`~/.hermes/.env`, `~/.hermes/auth.json`, `~/.config/orca-kit/keys.env`) were not read; exact runtime env forwarding and plugin behavior are unknown.
- **Live execution and uninspected test scripts:** read-only audit; neither `orca-kit-doctor --live`, `delegate`, nor unit/shell test suites were executed, and `global/bin/tests/test-repo-guard.sh`, `global/bin/tests/test-notion-update-page.py`, and `global/skills/multi-model-pipeline/test_pipeline_log.py` were not read.
- **App repositories outside this worktree** (`~/code/<app>`, `~/apps/<app>`, their `AGENTS.md`, `.pipeline/`, `.notion-update.json`, and `docs/logs/`): not inspected; per-app drift is unknown.
