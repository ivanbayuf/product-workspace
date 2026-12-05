# BOTSWITCH-001 — Read-only discovery

Discovery run: 2026-12-05 ~12:06–12:10 WIB on VPS `VM-0-9-ubuntu` (user `ubuntu`). All commands were read-only; no files were created or modified by this step. The task output file itself is written by the delegate harness, not by this discovery.

---

## 1. Profiles, orchestrator, webhook status

Profiles under `/home/ubuntu/.hermes/profiles/` (9): `dadjoke`, `general`, `heartbreak`, `ielts`, `meeting-transcriber`, `newbot`, `newbot2`, `portfolio`, `todo`.

**Orchestrator:** the always-on orchestrator is the **`default` profile** (`HERMES_HOME=/home/ubuntu/.hermes`), not a directory under `profiles/`. Evidence:
- `hermes-gateway.service` runs `hermes gateway run` with `HERMES_HOME=/home/ubuntu/.hermes`.
- `/home/ubuntu/.hermes/SOUL.md` is titled `# Hermes (default)` and contains the `Orchestrator scope:` block.
- `/home/ubuntu/.hermes/logs/gateway.log` shows Ivan's orchestrator message at `2026-12-05 12:04:07` (`"Go, with two changes: (1) remove \"stops any bot idle over 30 min\"..."`) received by PID 4089408.
- `repo-guard status --all` binds `default` → `product-workspace`.
- `profiles/general` is a separate everyday-chat bot (`# General bot`, "everyday conversation bot"), not the orchestrator.

**Current gateway topology:** one multiplex gateway (PID 4089408) serves every profile. `hermes gateway list`:
```
✓ default (current) — PID 4089408
✓ dadjoke — PID 4089408
✓ general — PID 4089408
✓ heartbreak — PID 4089408
✓ ielts — PID 4089408
✓ meeting-transcriber — PID 4089408
✓ newbot — PID 4089408
✓ newbot2 — PID 4089408
✓ portfolio — PID 4089408
✓ todo — PID 4089408
```
So every profile is currently online in one process; none is "stopped".

### WEBHOOK SUMMARY

Tokens were read from each `.env` locally and used only in the `getWebhookInfo` URL; no token is printed. Result JSON had `ok=true`, empty `url`, `pending_update_count=0` in every case.

| profile | polling/webhook | evidence |
|---|---|---|
| default (`~/.hermes`) | polling | `getWebhookInfo`: `url=""`, `pending_update_count=0` |
| dadjoke | polling | `getWebhookInfo`: `url=""`, `pending_update_count=0` |
| general | polling | `getWebhookInfo`: `url=""`, `pending_update_count=0` |
| heartbreak | polling | `getWebhookInfo`: `url=""`, `pending_update_count=0` |
| ielts | polling | `getWebhookInfo`: `url=""`, `pending_update_count=0` |
| meeting-transcriber | polling | `getWebhookInfo`: `url=""`, `pending_update_count=0` |
| portfolio | polling | `getWebhookInfo`: `url=""`, `pending_update_count=0` |
| todo | polling | `getWebhookInfo`: `url=""`, `pending_update_count=0` |
| newbot | no token | `.env` has no `TELEGRAM_BOT_TOKEN` (keys only: AGNES/DEEPSEEK/GEMINI/NVIDIA/OPENCODE) |
| newbot2 | no `.env` | profile dir has no `.env` at all |

Caveats:
- `meeting-transcriber/.env` contains **two** `TELEGRAM_BOT_TOKEN=` lines (and two `TELEGRAM_ALLOW_ALL_USERS=`); the last value was used.
- `pending_update_count=0` is expected while the multiplex gateway is actively polling every token (it consumes updates).
- **No webhook exists on any bot.** The pre-flight gate ("any webhook ⇒ stop and ask") passes.

---

## 2. Gateway start/stop command and units

### Current unit (single, shared)
`/home/ubuntu/.config/systemd/user/hermes-gateway.service`:
- `ExecStart="/home/ubuntu/.hermes/hermes-agent/.hermes/bin/hermes" "gateway" "run"`
- `Environment="HERMES_HOME=/home/ubuntu/.hermes"`
- `ExecReload=/bin/kill -USR1 $MAINPID`
- `Restart=always`, `RestartSec=5`
- Drop-ins: `10-acli-env.conf` (`EnvironmentFile=-/home/ubuntu/.hermes/.env`), `20-sidecar-shutdown.conf` (`KillMode=control-group`, `KillSignal=SIGINT`, `ExecStop=`, `TimeoutStopSec=7s`).

### Exact commands (from `hermes gateway --help`)
- Run foreground: `hermes gateway run`
- Start service: `hermes gateway start` (or `systemctl --user start hermes-gateway.service`)
- Stop service: `hermes gateway stop` (options `--system`, `--all`, `-y/--interrupt`); or `systemctl --user stop hermes-gateway.service`
- Restart: `hermes gateway restart`
- Status: `hermes gateway status` / `hermes gateway list`
- Per-profile separate gateway: `hermes -p <name> gateway start --force` — help text warns: *"Start a separate gateway for this profile even when the default multiplexer already serves it (not recommended: two pollers on one bot token, port conflicts)"*.
- Per-profile stop has no separate per-profile service; `gateway stop --all` stops all gateway processes.

### Units present
- `hermes-gateway.service` (enabled, active, shared)
- `hermes-git-watcher.service` (enabled, active)
- `git-updates.service` + `git-updates.timer` (enabled, active)
- `fallback-notify.service` + `.timer`
- **No per-profile systemd unit exists** (`/home/ubuntu/.config/systemd/user/` and `/etc/systemd/system/` have none).
- User linger is enabled (`Linger=yes`).

---

## 3. Gateway startup timing

Measured from `journalctl --user -u hermes-gateway.service` for the shared multiplex gateway:
- Service `Started` → Hermes banner: ~3 s.
- Service `Started` → first `[Telegram] Connected to Telegram (polling mode)` (default profile):
  - 2026-11-26 01:41:09 → 01:41:31 = **22 s**
  - 2026-11-26 02:53:00 → 02:53:21 = **21 s**
  - 2026-11-26 10:02:40 → 10:03:00 = **20 s**
  - 2026-12-04 18:09:24 → 18:09:45 = **21 s** (banner at 18:09:27)
- Each additional multiplexed Telegram profile then connects about **11–12 s apart** (e.g. 18:09:45 default, 18:09:57 general, 18:10:08 heartbreak, … 18:10:55 portfolio, 18:10:55+ todo with retries). Full fleet was ~2 minutes on 2026-12-04 because Telegram IPv4 retries occurred.

Per-profile `gateway start --force` startup was **not measured** (no separate profile gateway was started during this read-only run).

Suggested command Ivan can run to time one profile start (starts a bot, so not read-only):
```
S=/home/ubuntu/.hermes/hermes-agent/.hermes/bin/hermes
t0=$(date +%s)
HERMES_HOME=/home/ubuntu/.hermes/profiles/general $S gateway start --force
until grep -q "Connected to Telegram (polling mode)" \
  /home/ubuntu/.hermes/profiles/general/logs/gateway.log 2>/dev/null; do sleep 1; done
echo "$(( $(date +%s) - t0 ))s"
```

---

## 4. The 3 disabled Hermes cron jobs

These are Hermes scheduler jobs in `/home/ubuntu/.hermes/cron/jobs.json` (not OS crontab). All three have `enabled: false`, `state: "paused"`, `paused_reason: null` in the current file.

| id | name | schedule | paused_at (WIB, +07:00) | reason recorded in session log |
|---|---|---|---|---|
| `42ca9e11d2b0` | `git-update-reporter` | every 15m | `2026-12-02T08:47:33.138527+07:00` | "Replaced by git-updates (1m realtime) 08990a9b5d34 — this one announced product-workspace twice and only every 15m" |
| `b86cefbaf823` | `pipeline-skill-master ff-pull watchdog (10m)` | every 10m | `2026-12-02T08:47:33.159534+07:00` | "Replaced by git-updates (1m realtime) 08990a9b5d34 — pull logic merged into one job" |
| `08990a9b5d34` | `git-updates (realtime 1m)` | every 1m | `2026-12-02T09:00:22.478448+07:00` | "Superseded: systemd timer git-updates.timer now checks every 30s and posts via Bot API (no 60s cron tick delay)" |

Source of reasons: `/home/ubuntu/.hermes/context-memory/20261201_020007_aebc6262/transcript.md` (calls to `cronjob_manage action=pause` with `paused_reason`), and the assistant summary in the same transcript: *"The old Hermes cron job `git-update-reporter` (every 15m) is paused (`enabled=false`), so there is only one watcher now, not two."* The `paused_reason` field was not persisted by the tool — it is `null` in `jobs.json`.

What was checked:
- `crontab -l`: two active OS jobs only (`relink-configs.sh` every 1 min; browser-reaper every 30 min). No Hermes gateway jobs in OS cron.
- `/etc/cron.d`, `/etc/crontab`, `/etc/cron.daily|hourly|weekly`: only system jobs (e2scrub, sgagent, sysstat, yunjing, logrotate, etc.).
- `/home/ubuntu/.hermes/cron/` (`jobs.json`, `deliveries.db`, `executions.db`, `output/`), plus `~/.hermes/logs/*`.
- `/home/ubuntu/product-workspace/docs/logs/`: **no task log** documents the cron disabling. (Closest matches are only the BOTSWITCH-001 log's "do not change the 3 disabled cron jobs" and an unrelated PIPE-007 mention of `pipeline-skill-master`.)

The replacement path exists: `git-updates.timer` runs every 30 s and `git-updates.service` calls `~/.hermes/scripts/git-updates-notify.sh`; `hermes-git-watcher.service` also runs `git-webhook-watcher.py`. Nothing was re-enabled.

---

## 5. newbot2 / portfolio-rebuild state

### newbot2
`/home/ubuntu/.hermes/profiles/newbot2/` exists but is incomplete:
- `config.yaml`: **missing**
- `.env`: **missing**
- `profile.yaml`: **missing**
- Present: `SOUL.md` (stock Hermes text), `state.db`, `gateway.lock`, `cron/`, `platforms/`, `skills/`, `logs/`, etc.
- No Telegram token, so it cannot poll Telegram and is not a working bot yet.

### portfolio-rebuild
- Profile directory `/home/ubuntu/.hermes/profiles/portfolio/` exists.
- `config.yaml`: present, hard link to master — inode `786674`, link count `9` (same inode as `/home/ubuntu/.hermes/config.yaml` and every other profile config).
- `.env`: present, own inode `1333378`.
- Repo `~/code/portfolio-rebuild` is a symlink → `/home/ubuntu/portfolio-rebuild`; `origin` = `https://github.com/ivanbayuf/portfolio-rebuild.git`; `git status --short` is clean.

### `config.yaml` hard-link check (all profiles)
```
786674 9 /home/ubuntu/.hermes/config.yaml
786674 9 /home/ubuntu/.hermes/profiles/{dadjoke,general,heartbreak,ielts,meeting-transcriber,newbot,portfolio,todo}/config.yaml
```
All present configs share inode `786674` with link count `9` (master + 8 profile files). `newbot2` has no config to compare.

### `.env` key names (keys only, values never read out)
- **dadjoke / general / portfolio:** `AGNES_API_KEY, DEEPSEEK_API_KEY, GEMINI_API_KEY, NVIDIA_API_KEY, OPENCODE_API_KEY, OPENROUTER_API_KEY, TELEGRAM_ALLOW_ALL_USERS, TELEGRAM_BOT_TOKEN, ZAICODE_API_KEY`
- **heartbreak / ielts:** `AGNES_API_KEY, BROWSERBASE_ADVANCED_STEALTH, BROWSERBASE_PROXIES, BROWSER_INACTIVITY_TIMEOUT, BROWSER_SESSION_TIMEOUT, DEEPSEEK_API_KEY, GEMINI_API_KEY, IMAGE_TOOLS_DEBUG, LIGHTCLAW_ALLOW_ALL_USERS, LIGHTCLAW_API_KEY_200055158948, LIGHTCLAWBOT_HOME_CHANNEL, LIGHTCLAW_SITE, MOA_TOOLS_DEBUG, NVIDIA_API_KEY, OPENCODE_API_KEY, OPENROUTER_API_KEY, TELEGRAM_ALLOW_ALL_USERS, TELEGRAM_BOT_TOKEN, TERMINAL_LIFETIME_SECONDS, TERMINAL_MODAL_IMAGE, TERMINAL_TIMEOUT, VISION_TOOLS_DEBUG, WEB_TOOLS_DEBUG, WECOM_ALLOW_ALL_USERS, WECOM_GROUP_POLICY, YUANBAO_ALLOW_ALL_USERS, ZAICODE_API_KEY, ZAICODE_BASE_URL`
- **meeting-transcriber:** same family as heartbreak/ielts but no `GEMINI_API_KEY`; adds `NVIDIA_BASE_URL`; **duplicate** `TELEGRAM_ALLOW_ALL_USERS` and `TELEGRAM_BOT_TOKEN`.
- **newbot:** `AGNES_API_KEY, DEEPSEEK_API_KEY, GEMINI_API_KEY, NVIDIA_API_KEY, OPENCODE_API_KEY` (no Telegram keys).
- **newbot2:** no `.env`.
- **todo:** `AGNES_API_KEY, BROWSERBASE_ADVANCED_STEALTH, BROWSERBASE_PROXIES, BROWSER_INACTIVITY_TIMEOUT, BROWSER_SESSION_TIMEOUT, DEEPSEEK_API_KEY, IMAGE_TOOLS_DEBUG, MCP_FIGMA_CONSOLE_API_KEY, MOA_TOOLS_DEBUG, NVIDIA_API_KEY, NVIDIA_BASE_URL, OPENCODE_API_KEY, OPENROUTER_API_KEY, TELEGRAM_ALLOW_ALL_USERS, TELEGRAM_BOT_TOKEN, TELEGRAM_HOME_CHANNEL, TERMINAL_LIFETIME_SECONDS, TERMINAL_MODAL_IMAGE, TERMINAL_TIMEOUT, VISION_TOOLS_DEBUG, WEB_TOOLS_DEBUG, WECOM_ALLOW_ALL_USERS, WECOM_GROUP_POLICY, YUANBAO_ALLOW_ALL_USERS, ZAICODE_API_KEY, ZAICODE_BASE_URL`

---

## 6. product-workspace git state and repo-guard

`git status --short` in `/home/ubuntu/product-workspace` (branch `main`): 154 `A`, 2 `M`, 9 `??`.
- Staged adds: `graphify-out/` tree (154 files incl. cache, graph.json, GRAPH_REPORT.md, manifest.json, graph.html) and `.pipeline/pending/EFFORT-003.diff`.
- Modified: `docs/logs/PARITY-002.md`, `docs/logs/PIPE-033.md`.
- Untracked: `.pipeline/pending/TRACE-001.diff`, `docs/dev/BOTSWITCH-001-discovery.md`, `docs/logs/BOTSWITCH-001.md`, `global/skills/worker-operations/{delegated-doc-edit-verification,delegated-edit-verification,repo-checkout-lock-operations,verification-reporting,vps-verification-operations}/`, `graphify-out/cache/last_query_stamp`.

**`graphify-out/` is NOT ignored:** `git check-ignore -v graphify-out/` returns exit 1, and `.gitignore` has no `graphify` entry. It is currently staged (`A`).

**repo-guard binding state** (`repo-guard status --all`, exit 0):
```
default             product-workspace     .../product-workspace     /home/ubuntu/code/product-workspace      0
dadjoke             dad-joke-battle       .../dad-joke-battle       /home/ubuntu/code/dad-joke-battle        0
heartbreak          heartbreak-recovery   .../heartbreak-recovery   /home/ubuntu/code/heartbreak-recovery    0
meeting-transcriber meeting-transcriber   .../meeting-transcriber   /home/ubuntu/code/meeting-transcriber    0
portfolio           portfolio-rebuild     .../portfolio-rebuild     /home/ubuntu/code/portfolio-rebuild      0
```
Unbound: `general`, `ielts`, `newbot`, `newbot2`, `todo`.

---

## 7. System state

- **uptime:** `12:09:17 up 8 days, 20:24, 0 users, load average: 0.48, 0.41, 0.23`
- **free -h:** total 1.9Gi, used 1.2Gi, free 132Mi, buff/cache 772Mi, available 711Mi; swap 1.9Gi, used 603Mi.
- **swapon:** `/swap.img  file  1.9G  603.6M  -2`
- **df -h:** `/dev/vda2 40G 25G 14G 65% /`; tmpfs mounts normal.
- **systemctl --user running services:** `hermes-gateway.service`, `hermes-git-watcher.service` (plus dbus/gpg/at-spi).
- **user timers:** `git-updates.timer` (30 s), `fallback-notify.timer`, `launchpadlib-cache-clean.timer`.
- **Hermes/gateway processes:**
  - `4089408` — main `hermes ... gateway run` (RSS ~448 MB, uptime 17 h 59 m; parent `systemd --user` 4731)
  - `4089471` — `weixinpay` MCP node
  - `914983` — Hermes kernel runner
  - `4886` — `git-webhook-watcher.py`
  - `915712` — transient `opencode` process running this discovery
- **nginx:** `is-active` = `failed`; `is-enabled` = `enabled`; `Active: failed (Result: exit-code) since Sat 2026-11-28 10:24:23 WIB`.
- **Observed gateway warning:** `Stale systemd unit detected: hermes-gateway.service has TimeoutStopSec=7s but drain_timeout=0s cron_drain_timeout=30s (expected >=70s). systemd may SIGKILL the gateway mid-drain.`

---

## Blockers

1. **Architecture mismatch (primary).** One multiplex gateway (PID 4089408) already serves all 9 profiles; `hermes gateway list` shows every profile online under the same PID. There are no per-profile systemd units. The only per-profile start path is `hermes -p <name> gateway start --force`, whose own help says it is not recommended ("two pollers on one bot token, port conflicts"). A switcher that "starts/stops per-profile gateways to keep max 3 online" does not match the current one-gateway design.
2. **Concurrent `getUpdates` race.** Each bot is currently polled by the running gateway ("Connected to Telegram (polling mode)" per profile). A second `getUpdates(timeout=0)` probe on the same token competes with that poller: Telegram permits one long-poll consumer per token, so probes can return 409 Conflict, or consume/steal the update the gateway would have handled. This directly affects the planned "check stopped bots via getUpdates" probe while the multiplexer is running.
3. **No webhook blocker.** None found; all tokens returned an empty webhook URL.
4. **Gateway stop safety.** Active unit uses `TimeoutStopSec=7s`, while the gateway logs that it expects `>=70s` to drain; systemd may SIGKILL mid-drain on stop/restart.
5. **Incomplete profiles.** `newbot2` has no `config.yaml`, no `.env`, no token, no `profile.yaml`; `newbot` has no Telegram token. `meeting-transcriber/.env` has duplicate `TELEGRAM_BOT_TOKEN` lines.
6. **nginx** is `enabled` but `failed` since 2026-11-28 10:24:23 WIB.
