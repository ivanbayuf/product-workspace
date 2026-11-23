# Gate 5 — Git webhook sync listener (main → VPS/Hermes)

**Status: REVIEW ONLY. Nothing here is installed, enabled, exposed, or running.**
Every step below requires explicit user approval first (architecture handoff §6).

## What it does

GitHub `push` to `main` → webhook → Caddy path `/webhooks/git` → listener on
`127.0.0.1:9876` (never public) → signature check → delivery dedupe → single
serialized sync worker: fetch authoritative `main` → recovery ref
`backup/pre-sync-<ts>` → merge `origin/main` into `hermes/work` in a dedicated
worktree (the shared clone is never checked out of `main`) → push fast-forward
only → record `last-synced-commit` → append-only log. Conflict → merge abort,
both sides preserved, notification file for the Hermes cron poller.

Invariants: never force-push, never `reset --clean`, never discard work, never
trust the payload (always re-fetch), at-most-once per delivery id.

## Delivery durability (crash/restart recovery)

Accepted deliveries are persisted to `state/pending/<id>.json` (write + fsync +
atomic rename) **before** the 200 acknowledgement, and the id is appended to
`state/completed-deliveries` (fsync) **only after** processing finishes. On
startup the listener re-enqueues every pending record. Syncs are serialized
(`flock`) and idempotent (`last-synced-commit`), so a resumed delivery can
never reconcile the same change twice. Outcomes `synced` / `skipped` /
`conflict` / `paused` complete the delivery; `error` keeps it pending for the
next restart or a manual `--sync-now`. Delivery ids are validated
(`[A-Za-z0-9-]{1,64}`) before use as filenames.

## Install (each step needs approval)

1. Merge the Gate 5 PR (code into the repo — still not running).
2. Generate the secret (0600, listener refuses otherwise):
   `mkdir -p ~/.config/git-sync && openssl rand -hex 32 > ~/.config/git-sync/webhook-secret && chmod 600 ~/.config/git-sync/webhook-secret`
3. Install + start the service:
   `sudo cp deploy/git-sync/git-sync.service /etc/systemd/system/ && sudo systemctl daemon-reload && sudo systemctl enable --now git-sync`
4. Caddy (see `caddyfile.patch`): backup → 3-line addition → `caddy validate` → `caddy reload caddy`.
5. Create the GitHub webhook: `bash deploy/git-sync/create-webhook.sh`
6. Notification poller: Hermes cron job every 10 min reading
   `~/.local/state/git-sync/notifications/` → posts new files to Ivan's chat → marks consumed.
7. Verification suite (below).

## Verification (all must pass)

1. `systemctl status git-sync` → active; log shows `listener starting`.
2. Signed test delivery twice → log shows exactly one `outcome=synced` and one `outcome=duplicate`.
3. Forged signature / wrong secret → HTTP 401, `outcome=rejected`.
4. Push a test commit to `main` via PR → within seconds `last-synced-commit` matches `origin/main`, `hermes/work` contains it.
5. Conflict drill (deliberately divergent edit on both sides) → `outcome=conflict`, notification file created, both branches intact, `backup/pre-sync-*` exists.
6. External probe `curl https://43.128.84.30.sslip.io/webhooks/git -X POST` without signature → 401 (nothing unauthenticated gets through).

## Rollback (any time, no data loss)

1. GitHub: delete the webhook (`gh api -X DELETE repos/ivanbayuf/product-workspace/hooks/<id>`).
2. Caddy: restore `/etc/caddy/Caddyfile.bak-<date>` (or remove the handle block) → `caddy validate` → `caddy reload caddy`.
3. Service: `sudo systemctl disable --now git-sync && sudo rm /etc/systemd/system/git-sync.service && sudo systemctl daemon-reload`.
4. Secrets/state: `shred -u ~/.config/git-sync/webhook-secret; rm -rf ~/.local/state/git-sync`.
5. Recovery refs: `git update-ref -d refs/heads/backup/pre-sync-<ts>` (optional; history in Git is untouched either way).
6. Listener code stays in the repo harmlessly, or revert the PR.

## Open decisions (flagged, not blocking)

- Secret location is `~/.config/git-sync/webhook-secret` (0600, separate from shared env — least privilege).
- Recovery-ref retention: keep last 10 (pruned automatically).
- Notification delivery: file-drop + Hermes cron (chosen to avoid giving the listener any chat/bot credentials).
- Queue/monitoring/alerting beyond the log: not built (single listener, `Restart=on-failure`).

## Resource impact

~40 MB RAM, negligible CPU, one process, binds loopback only. Fits the
one-pipeline-at-a-time memory rule; VPS has ~1 GB free.
