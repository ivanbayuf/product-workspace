Task log is empty; AGENTS.md is graphify-only, not relevant. Checking newbot2 contents and master/sample config inodes now.
newbot2 confirmed missing both files. Master and portfolio config.yaml already share inode 786674 (link count 9). Now checking .env key names and searching for any newbot2 Telegram token in local docs.
The delegate wrapper is saving my output to the target file already — noted. Now checking for any dedicated newbot2 Telegram token in local files, and reading the discovery doc for profile details.
No dedicated newbot2 token exists anywhere (searches over docs, backups, env files came up empty — the only `*.env*` hits reference profiles, not a token). Executing both steps now.
# BOTSWITCH-001 — newbot2 profile setup (dev / minor)

Date: 2026-12-05. Target: `/home/ubuntu/.hermes/profiles/newbot2` (portfolio-rebuild bot). Inputs read: `product-workspace/AGENTS.md`, `docs/logs/BOTSWITCH-001.md` (empty — no prior entry), `docs/dev/BOTSWITCH-001-discovery.md`, and the profile directory itself.

## Step 1 — config.yaml as hard link to master

Command: `ln -f /home/ubuntu/.hermes/config.yaml /home/ubuntu/.hermes/profiles/newbot2/config.yaml` (no `cp`, no `sed -i`, no atomic replace; the shared inode is untouched).

Before (exact output):

```
786674 9 /home/ubuntu/.hermes/config.yaml
786674 9 /home/ubuntu/.hermes/profiles/portfolio/config.yaml
ls: cannot access '/home/ubuntu/.hermes/profiles/newbot2/config.yaml': No such file or directory
ls: cannot access '/home/ubuntu/.hermes/profiles/newbot2/.env': No such file or directory
```

After (exact output, same commands):

```
786674 10 /home/ubuntu/.hermes/config.yaml
786674 10 /home/ubuntu/.hermes/profiles/portfolio/config.yaml
786674 10 /home/ubuntu/.hermes/profiles/newbot2/config.yaml
```

- Same inode `786674` for master, sample (`portfolio`), and `newbot2`; link count went 9 → exactly 10. ✅
- Byte-identity to master confirmed: `cmp` → `identical`.
- Matches discovery: all existing profile configs already shared inode `786674` with count 9; newbot2's link brings it to 10.

## Step 2 — .env for newbot2

Built from the **portfolio profile .env** (the portfolio-rebuild predecessor; its key set matches what other bot profiles use per the discovery doc). Lines starting `TELEGRAM_` or `LIGHTCLAW` stripped via a sed filter (not `-i`); file mode set to `600` to match the `newbot` profile's `.env`.

Command (values never printed):
```
sed -E '/^(TELEGRAM_|LIGHTCLAW)/d' /home/ubuntu/.hermes/profiles/portfolio/.env > /home/ubuntu/.hermes/profiles/newbot2/.env
chmod 600 /home/ubuntu/.hermes/profiles/newbot2/.env
```

Created `.env` — key names only (verification `cut -d= -f1 | grep -v '^#'`):

```
OPENCODE_API_KEY
AGNES_API_KEY
NVIDIA_API_KEY
OPENROUTER_API_KEY
ZAICODE_API_KEY
DEEPSEEK_API_KEY
GEMINI_API_KEY
```

Strip check (verification): `grep -iE '^(TELEGRAM_|LIGHTCLAW)' newbot2/.env` → no output, exit 1 — no `TELEGRAM_*` and no `LIGHTCLAW*` lines present. ✅ No other profile's token was copied and no token was invented.

## Telegram token — BLOCKER

Searches for a dedicated newbot2 Telegram token (all `*.md/txt/yaml/yml/json` mentioning `newbot2` under `/home/ubuntu`, token-pattern grep over hidden files, `~/.hermes/env-backups/`, `config-backups/`, `docs/`, vault, and all `*.env*` files) found none — only SOUL/souls.json/process references. `newbot2/.env` therefore has **no** `TELEGRAM_BOT_TOKEN` (same state as the `newbot` profile).

**BLOCKER: Ivan must paste the newbot2 Telegram token as text.** Once pasted, it can be appended as `TELEGRAM_BOT_TOKEN=...` to `/home/ubuntu/.hermes/profiles/newbot2/.env` (matching the portfolio profile's single-token layout; optionally `TELEGRAM_ALLOW_ALL_USERS=true` per the other profiles' pattern).

## Constraints honored

- Master `config.yaml` untouched (stat unchanged apart from link count, which the link itself increments; content byte-identical). No other profile modified; portfolio `.env` read-only.
- No gateway/cron/systemd/repo changes, no gateway restart, no `profile.yaml` or `SOUL.md` created (SOUL.md already exists in the profile; left as-is).
- No secrets printed anywhere; only key names shown.
- Only new files: `newbot2/config.yaml` (hard link) and `newbot2/.env`. Revert: `rm /home/ubuntu/.hermes/profiles/newbot2/config.yaml /home/ubuntu/.hermes/profiles/newbot2/.env`.

Not done / unknown: no test that the gateway picks up newbot2 (would require restart or token, both blocked); the .env was copied from the portfolio profile's current contents without diffing it against the master `.env` (portfolio's key set matches discovery's profile-key inventory, so this is believed complete — not verified against every profile individually).
