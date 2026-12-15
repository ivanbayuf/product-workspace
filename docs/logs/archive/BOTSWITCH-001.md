# Task log: BOTSWITCH-001

## 2026-12-05 · orchestrator · pre-flight (approved)

- Restate: automatic bot switching, max 3 online, orchestrator always on, all profiles kept, small systemd service (not cron). Plus nginx disable, newbot2 finish, .gitignore edit, cron history lookup, safe cache cleanup, system-state report.
- Triage: Dev build (new switcher, Step 1 code/tests by ds-flash + glm-flash, Step 3 review agy-neon); Dev minor (glm-flash) for config.yaml hard link, .env, .gitignore line; delegated ops; delegated discovery.
- User changes folded in:
  1. Remove "stop any bot idle over 30 min". Bots sleep only when a 4th needs a slot.
  2. Never evict a bot that is mid-task (active run, delegate, or lock). Skip it. If all 3 slots are busy with mid-task bots, the waiting bot retries on the next loop.
  3. Both changes must be covered by the probe.
- Gate: webhook check first. Any webhook => stop and ask before writing the switcher.
- Canonical rule: only the orchestrator is always on; every other bot sleeps by default.

## Worker note (main build)

Goal: one systemd user service that loops every 5s. For each stopped bot, check Telegram with getUpdates(timeout=0, no offset) so messages are not consumed. If pending messages exist, start that bot's gateway and stop checking it while it runs. If starting it would exceed 3 online gateways, stop the longest-idle eligible bot (never the orchestrator, never a mid-task bot). There is no idle-timeout stop: a bot stays up until it is evicted to make room. A mid-task bot is never evicted; skip it and try the next candidate. If no eligible candidate exists, the waiting bot stays pending and retries on the next loop. Add a flock guard so a manual launch cannot duplicate the service.

Expected: all profiles kept, only the orchestrator always on, at most 3 gateways online, no idle eviction, no mid-task eviction, waiting bots retried.

Constraints: never touch the orchestrator; keep every config.yaml hard-linked to the master; no cron for the loop; no nginx uninstall; leave git history and HuggingFace cache alone; do not change the 3 disabled cron jobs.

Done when: script + unit pass a text-mode probe with simulated getUpdates responses covering (a) normal start, (b) 4th bot evicts longest-idle, (c) mid-task bot skipped, (d) all 3 slots mid-task so the new bot waits and retries, (e) no idle-timeout stop, and the agy-neon review passes.

Verification: reproduce first with the probe. After the fix, rerun the same probe and paste its output. With no probe command, write `not verified: <why>`.

## 2026-12-05 12:13 · orchestrator · decision after discovery

- User decision: DROP the bot switcher. Keep the existing shared multiplex gateway. Do not create per-profile gateway units and do not touch the 3 paused cron jobs.
- Remaining approved items:
  1. `systemctl disable --now nginx` (do not uninstall).
  2. Finish `newbot2` (portfolio-rebuild): `config.yaml` as a hard link to master + its own `.env`. Never print or invent a token.
  3. Add `graphify-out/` to `.gitignore` in product-workspace; report the other dirty files; no commit, no deletes.
  4. Safe cleanup: npm, apt, pip/uv caches, journal older than 7 days, `SystemMaxUse=500M`. Leave git history and HuggingFace cache alone.
  5. Report RAM, swap, df after.
- Triage:
  - `[Dev / minor (glm-flash)] - .gitignore line, cause: missing ignore rule, revert: 1 line`
  - `[Dev / minor (glm-flash)] - newbot2 profile files, cause: profile incomplete, revert: remove the new files`
  - `[Ops / delegated (glm-flash)] - nginx disable + safe cleanup + state report`
- Constraint: product-workspace edits run in the `hermes/work` git-sync worktree, not the `main` checkout. No repo commit or push.

## 2026-12-05 12:11 · dev (delegated) · opencode-go/deepseek-v4.1-flash · READ-ONLY DISCOVERY for task BOTSWITCH-001. Change no files. Report findings in the output file only.  Context: VPS Ubun...
- Read: see task log
- Did: wrote → docs/dev/BOTSWITCH-001-discovery.md (15845 bytes, 355s)
- Found: BOTSWITCH-001 — Read-only discovery
- Decided: —
- Next: dev owner reviews docs/dev/BOTSWITCH-001-discovery.md and continues the pipeline
- Status: done
- Round: edit ds-flash

## 2026-12-05 12:25 · orchestrator · user correction (retire newbot2 + git unstage)

- User: retire newbot2 (move, never delete), gateway must stop loading it, config hard-link count back to 9; `git restore --staged graphify-out/` in the main checkout; then top 10 processes by RSS.
- Archive: `~/.hermes/profiles/newbot2` moved intact to `~/.hermes/archive/newbot2-20261205/`. Archived `config.yaml` replaced with a plain copy (cp + mv) to break the hard link while preserving content.
- Verified before/after: master config inode 786674, link count 10 -> 9; all 8 remaining profile configs inode 786674, count 9; archived config inode 1313524. `profiles/` now has 8 dirs.
- Gateway: profile discovery scans `~/.hermes/profiles/` and SIGUSR1 (`systemctl --user reload`) is a drain-aware relaunch, not an in-process reload. Live multiplex log at 12:23:11 listed 8 profiles with no newbot2. `systemctl --user reload hermes-gateway.service` sent 12:23:14. State: `draining`, `restart_requested=True`, active_agents=1 (this orchestrator turn). Restart completes after this turn ends; `gateway_state.json.served_profiles` still lists newbot2 until then, so `gateway list` shows it as served by the default multiplexer in the interim.
- Git: `git restore --staged graphify-out/` run in `/home/ubuntu/product-workspace` (main). Removed 154 intent-to-add index entries; `git ls-files graphify-out/` = 0, 154 files still on disk as untracked. No commit, no deletes. Other dirty files left alone.
- Top 10 by RSS captured and reported in chat.
- Constraints: no other profile touched, no cron/systemd unit changes, no nginx reinstall, no token invented.
