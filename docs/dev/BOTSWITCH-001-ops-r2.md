Checks done: nginx already `disabled`/not running, no `SystemMaxUse` line in journald.conf, journals at 573.1M, npm cache 124M. Proceeding with the missing items.
# BOTSWITCH-001 — VPS Ops Round 2 (2026-12-05)

## Initial checks (exact output)
```
$ systemctl is-enabled nginx
disabled
$ systemctl is-active nginx
failed
$ grep -n "^SystemMaxUse" /etc/systemd/journald.conf
(no output — no active SystemMaxUse line existed; only commented line 27 "#SystemMaxUse=")
$ journalctl --disk-usage
Archived and active journals take up 573.1M in the file system.
$ du -sh /home/ubuntu/.npm
124M	/home/ubuntu/.npm
```
`failed` for nginx = not running; acceptable per instructions. Nothing in section A was needed — already disabled.

## A) nginx
Already `disabled` and not running. No action taken (idempotent no-op). Not uninstalled.

## B) Cleanup
- `npm cache clean --force` — run once. Cleared `_cacache`; npm warned "using --force" as expected.
  - Note: `/home/ubuntu/.npm` still totals 124M, entirely from `.npm/_npx/` (cached npx package installs). `npm cache clean` does not touch `_npx`; left as-is per scope.
- `sudo apt-get clean` — run, no output (success).
- `python3 -m pip cache purge` — output: `Files removed: 0`.
- `uv cache clean` — uv exists; output: `Clearing cache at: .cache/uv` / `No cache entries found`.
- `sudo journalctl --vacuum-time=7d` — run once; freed 0B (no archived journals older than 7d; reduction came from the journald cap below instead).
- Git history and HuggingFace cache: untouched.

## C) journald SystemMaxUse
Config did not contain `SystemMaxUse=500M`, so:
1. Backup: `/etc/systemd/journald.conf` → `/etc/systemd/journald.conf.bak-20261205_121824`
2. Replaced line 27 `#SystemMaxUse=` with `SystemMaxUse=500M` (no duplicate).
3. `sudo systemctl restart systemd-journald` — succeeded.

Verification:
```
$ grep -n "^SystemMaxUse" /etc/systemd/journald.conf
27:SystemMaxUse=500M
$ systemctl status systemd-journald --no-pager
● systemd-journald.service - Journal Service
     Loaded: loaded (/usr/lib/systemd/system/systemd-journald.service; static)
     Active: active (running) since Sat 2026-12-05 12:18:26 WIB; 3s ago
   Main PID: 931391 (systemd-journal)
   Status: "Processing requests..."
$ journalctl --disk-usage   (after restart)
Archived and active journals take up 459.0M in the file system.
```
Journal usage dropped 573.1M → 459.0M (≤ 500M cap) on restart. Note: the vacuum itself freed 0B because nothing was archived older than 7d.

## D) Final system state (exact output)
```
$ uptime
 12:18:38 up 8 days, 20:34,  0 user,  load average: 1.26, 0.74, 0.39

$ free -h
               total        used        free      shared  buff/cache   available
Mem:           1.9Gi       1.2Gi       402Mi       1.6Mi       510Mi       719Mi
Swap:          1.9Gi       773Mi       1.2Gi

$ swapon --show
NAME      TYPE SIZE USED PRIO
/swap.img file 1.9G 773.5M   -2

$ df -h
Filesystem      Size  Used Avail Use% Mounted on
tmpfs           197M  1.1M  196M   1% /run
/dev/vda2        40G   22G   17G  57% /
tmpfs           984M   48K  984M   1% /dev/shm
tmpfs           5.0M  4.0K  5.0M  1% /run/lock
tmpfs           197M  20K  197M  /run/user/1002
tmpfs           197M  28K  197M  /run/user/1000
tmpfs           197M  20K  197M  /run/user/0

$ systemctl --user list-units --type=service --state=running --no-pager
  UNIT                                        LOAD   ACTIVE SUB     DESCRIPTION
  at-spi-dbus-bus.service                     loaded active running Accessibility services bus
  dbus-:1.5-org.a11y.atspi.Registry@0.service loaded active running dbus-:1.5-org.a11y.atspi.Registry@0.service
  dbus-broker.service                         loaded active running D-Bus User Message Bus
  gpg-agent.service                           loaded active running GnuPG cryptographic agent and passphrase cache
  hermes-gateway.service                      loaded active running Hermes Agent Gateway - Messaging Platform Integration
  hermes-git-watcher.service                  loaded active running Hermes git webhook watcher (single managed instance)

6 loaded units listed.

$ ps -eo pid,rss,etime,args | grep -E "hermes|gateway" | grep -v grep   (abridged args for long lines)
   4886    5500  8-20:33:40 python3 /home/ubuntu/.hermes/scripts/git-webhook-watcher.py
 914983    4596      14:12 python3 /home/ubuntu/.hermes/cache/scratch/hermes_kernel_2dmhcrh0/hermes_kernel_runner.py
 930746    5472      00:44 opencode run --model opencode-go/glm-5.3-flash (this run's delegate wrapper)
 930747    3664      00:44 bash -c ... opencode run ... (same wrapper's bash)
4089408  424328  18:09:14 python3 -I -c ... gateway run   (hermes gateway main process, ~414M RSS)
4089471   10876  18:09:12 node /home/ubuntu/.hermes/plugins/weixinpay/dist/mcp-server.mjs
```

## Summary
| Item | State before | State after |
|---|---|---|
| nginx | disabled / not running | unchanged (already done) |
| npm cache `_cacache` | present | cleaned; `.npm/_npx/` (124M) remains, out of scope |
| apt cache | — | cleaned |
| pip cache | 0 entries | 0 entries |
| uv cache | 0 entries | 0 entries |
| journald disk usage | 573.1M (uncapped) | 459.0M, capped at 500M (`SystemMaxUse=500M`, line 27, service active) |
| Backup created | — | `/etc/systemd/journald.conf.bak-20261205_121824` |

DONE
