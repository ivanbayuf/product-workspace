# Private Muse gateway

Run Muse for explicit personal, non-commercial, read-only tasks on your own account. [Muse Gadget SDK terms](https://gadgets.muse.ai/sdk-terms)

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

For each call, set `MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal`. No model defaults or tiers depend on this opt-in.
