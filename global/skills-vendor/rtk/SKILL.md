---
name: rtk
description: Compress noisy shell output with RTK while keeping diffs exact.
---
# RTK (Output Compression)

- Prefix verbose build, test, lint, and git log/status commands with `rtk` when `rtk` is installed (e.g. `rtk git status`, `rtk git log -n 10`, `rtk npm test`, `rtk cargo test`, `rtk xcodebuild`).
- Never use `rtk` for `git diff` when generating patches or review diffs (`rtk` condenses diffs) — use plain `git diff`.
- If an `rtk` wrapper fails to spawn its target, fall back to `rtk bypass <cmd>` or the plain command.
