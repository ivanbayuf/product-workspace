# LUNAXGEM-008 · Archive Luna x gem; orchestrators on Codex Luna high

## 2026-12-13 · dev · claude opus · Archive the bridge, switch Orca and Hermes to Codex Luna
- Ask: Ivan, "drop archive luna x gem bridge, it's not worth it, and change both orchestrator in orca and hermes to use direct codex luna, luna high", "orca dont need to use opencode, can use direct codex".
- Hosts (done live, before this PR):
  - Hermes: shared config.yaml (one inode, 10 hard links) edited in place: `model.provider: openai-codex`, `default: gpt-6-luna` (was gem-app / luna-x-gem). reasoning_effort was already high. Removed the `gem-app` provider entry. Backup: `~/.hermes/config-backups/config.yaml.pre-codex-luna-20261213-220220`. Gateway restarted and active. Default, todo and war-room each answered "ok" (4–5 s after warm-up).
  - Hermes: `gem-app-bridge.service` stopped and disabled. The refresh wrapper (`~/.hermes/scripts/product-workspace-refresh.sh`) now runs `global/scripts/hermes-refresh.sh`, falling back to the old path, and points the old script's bridge check at the installed copy so the merge cycle does not alert.
  - Orca: the 6 bots in `~/.orca/bots/*/bot.json` changed `"agent": "opencode"` (war-room `opencode2`) to `"codex"`; backups are `bot.json.bak-pre-codex-<ts>`. `~/.codex/config.toml` already has `model = "gpt-6-luna"` and `model_reasoning_effort = "high"`.
  - Mac: launchd `com.orca.gem-app-bridge` booted out; plist moved to `~/.orca/archive/`. `~/.config/opencode/opencode.json`: removed the gem-app provider; default model is now `opencode-go/hy4-flash` (OpenCode stays for delegate workers only). Backup next to it.
- Repo (this PR): bridge code moved to `global/archive/gem-app-bridge/` with a README. `hermes-refresh.sh` moved to `global/scripts/` without its bridge step. `orca-after-pull` lost its bridge step and its test was updated (ALL CASES PASS). AGENTS.md merge line and two comments updated. PR #145 closed.
- Still open for Ivan: Orca's default chat (no role bot) still uses its app setting "OpenCode (default)". Set it to Codex in Orca Settings; I found no file for it.
- Status: review

## 2026-12-13 · dev · claude opus · Merge
- Ask: Ivan, "merge".
- Did: closing entry, then `gh pr merge` for PR #147. Both machines pick it up on their next pull.
- Status: done
