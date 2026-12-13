# Private Muse gateway

Run Muse for explicit personal, non-commercial tasks on your own account: read-only steps,
advisory code review (`delegate muse-app ... --advisory-review`), and controlled code writing /
bug fixing (`CONSUMER_EDIT_ENABLED=1` with `delegate muse-app ... --edit --edit-files ... --edit-test ...`).
Muse counts as its own model family (Ivan, 2026-12-13: "Muse is not gemini model"), so it checks other
families' work as part of the checker rule (`critique`, `delegate --tier review --review-of`, controlled edits). [Muse Gadget SDK terms](https://gadgets.muse.ai/sdk-terms)

Install the pinned adapter on the Hermes VPS. Create an owner-only state directory and ensure the credential files are owner-readable only. Place a private executable at `~/.local/bin/muse-gateway` on the VPS:

```sh
#!/bin/sh
unset MUSE_GATEWAY_SSH
export MUSE_GATEWAY_OWNER=1 MUSE_APP_ENABLED=1
export MUSE_CREDENTIALS_DIR="$HOME/.local/state/muse-gateway"
exec "$HOME/code/product-workspace/global/bin/muse-app" "$@"
```

Point Hermes' installed `muse-app` launcher at this executable. On Orca, set `MUSE_GATEWAY_SSH` to a private, trusted SSH host alias for this VPS. Install its verified SSH host key in advance. The adapter opens a noninteractive SSH session and sends the prompt over stdin. Both callers reach the same credential directory and per-user kernel lock. There is no public service.

Before cutover, stop local Muse activity and move the Mac credential directory out of the active path while holding the adapter lock. Transfer the pairing files through encrypted SSH directly to the owner-only directory. After a live request refreshes credentials, the VPS copy is authoritative. For rollback, drain VPS calls before restoring the current VPS state to the Mac and disabling the VPS launcher.

For each call, set `MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1` (explicit caller attestation that inputs contain no unauthorized third-party data or proprietary material). `MUSE_SENSITIVE_DATA=1` is always rejected at preflight. No model defaults or tiers depend on this opt-in.

## Shared worker thread (optional, off by default)

By default every call opens a new side chat, so each automated run adds a thread to the Muse sidebar.
To send automated calls to one dedicated thread instead:

- Turn it on per call with `--reuse-session`, or for every call with `MUSE_REUSE_SESSION=1` (this is how
  `delegate`, `swarm` and `war-room-round` pick it up). `MUSE_EPHEMERAL_NEW_SESSION=1` always wins and gives a
  one-off thread without touching the stored one.
- The thread ID is kept where Muse actually runs (the gateway owner on the Hermes VPS when `MUSE_GATEWAY_SSH`
  is set), in `${MUSE_SESSION_FILE:-$HOME/.orca/muse-worker-session.id}`, mode 0600. A missing folder is created
  0700. The file is read and changed only while the Muse host lock is held. Orca only sends the on/off switch over
  SSH, never a session ID or a path, so the owner host must run a checkout that has this change.
- Each prompt sent into an existing shared thread starts with `[NEW INDEPENDENT TASK — IGNORE PRIOR THREAD TURNS]`.
  This only asks the model to ignore earlier turns: it can still see them.
- `muse-app --reset-session` with no prompt forgets the stored thread (no Muse call); with a prompt it starts the
  new thread at once.
- Optional cap: a new thread starts after `MUSE_SESSION_MAX_TURNS` turns (default 20, `0` = no cap), or
  `--session-max-turns <n>`.
- An unsafe session file (a symlink, another owner, or readable by others) stops the call with
  `SESSION_FILE_INSECURE`; a malformed one is replaced by a new thread.

## SDK Licensing vs. Service Authorization
- **SDK software license:** The vendored `vendor/muse-client` code is licensed under the Apache License 2.0 (`vendor/muse-client/LICENSE`).
- **Service & token authorization:** Access to the Muse service and Gadget SDK Token is governed separately by the [Muse Gadget SDK Token Terms of Use](https://gadgets.muse.ai/sdk-terms) (Meta Platforms, Inc.), which restricts use to personal, non-commercial use on your own account, imposes a 50-device cap, prohibits sharing tokens or accessing others' data, and is designated non-supported and revocable without notice. Apache 2.0 on the SDK source code does not grant commercial or unrestricted service rights.
