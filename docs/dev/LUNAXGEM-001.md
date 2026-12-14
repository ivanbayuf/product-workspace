# LUNAXGEM-001: luna-x-gem on Orca vs Hermes

Read-only inspection, done from the Orca host (`Ivans-MacBook-Pro.local`). I could not inspect Hermes directly. The Hermes side is inferred from repo scripts only.

## Summary

- `luna-x-gem` is not a separate model. It is a display alias for the bridge model id `gemini-hydrogen`.
- The alias exists only in the gem-app-bridge `server.mjs`. It is not in `global/config/models.env`, `orca-kit-lib.sh`, or `delegate`.
- A request for `gemini-hydrogen` with tools skips Gemini. It goes straight to the fallback chain in `fallback.mjs`: Codex (`gpt-6-luna`), then Antigravity (`gemini-4-hydrogen-high`), then Agnes.
- **Orca:** the running bridge has the newest code, the "hide hydrogen" change. That change is not on `main`.
- **Hermes:** `main` has an older, unhidden version of the alias. I could not verify what is installed or running there.

## Orca host

### Verified

- **Alias definition.** `~/.orca/gem-app-bridge/server.mjs:74` has `const MODEL_ALIASES = { 'luna-x-gem': 'gemini-hydrogen' };`. The comment on line 73 says "replaces gemini-hydrogen in model lists; the real id is still accepted when requested."
- **Model list.** `~/.orca/gem-app-bridge/server.mjs:699` filters the real id (`gemini-hydrogen`) out of `/v1/models` and adds the alias. This is the "hide hydrogen" change.
- **Request mapping.** `~/.orca/gem-app-bridge/server.mjs:719` maps `body.model` through `MODEL_ALIASES`. Both `luna-x-gem` and `gemini-hydrogen` resolve to `gemini-hydrogen`.
- **Runtime launcher.** `~/.orca/gem-app-bridge/run-bridge.sh` binds `127.0.0.1:41937`. It sets `GEM_BRIDGE_MODELS` to `gemini-hydrogen` by default, so the alias works only if that id is allowed. The API key comes from a 0600 key file under `~/.orca/secrets/`. I did not read it.
- **Process.** A `node /Users/ivanbayu/.orca/gem-app-bridge/server.mjs` process (PID 59618) was running. An unauthenticated `GET /healthz` returned `invalid_api_key`, so the bridge is up. I did not call `/v1/models`, so I did not confirm the live model list.
- **Fallback tests.** `global/ai-connect/gem-app-bridge/tests/fallback-agy.test.mjs` (lines 59, 99, 116, 152, 172, 218–254) covers `gemini-hydrogen` going straight to the fallback chain. It does not mention `luna-x-gem`.
- **Fallback constants.** `global/ai-connect/gem-app-bridge/fallback.mjs:9-10` sets `CODEX_MODEL = 'gpt-6-luna'` and `AGY_MODEL = 'gemini-4-hydrogen-high'`.
- **Bridge code vs repo.** The installed `~/.orca/gem-app-bridge/server.mjs` differs from `main` at exactly two lines (73 and 699). The installed copy is the same size (38.6K) as the branch version.
- **Source branch.** Branch `claude/luna-x-gem-hide-hydrogen` (worktree `/Users/ivanbayu/code/product-workspace-lunagem`, HEAD `76a2b4d`) is 3 commits ahead of `main`:
  - `8ca7c09`: route `gemini-hydrogen` straight to the Luna fallback chain.
  - `cec3dfe`: add the `luna-x-gem` display alias.
  - `76a2b4d`: hide `gemini-hydrogen` from the model list.

### Orca routing in the orca-kit

- The bot aliases `gem-app` and `gem-app-hydrogen` are separate from the bridge alias. `gem-app-hydrogen` is defined in `global/config/models.env:23` and `:54`, and in `global/bin/orca-kit-lib.sh:68, 230, 261, 276, 548, 1015-1017`.
- These bot aliases run via the `gemini-app` CLI with the model `gemini-hydrogen` (`orca-kit-lib.sh:1017`). They do not go through the bridge's `luna-x-gem` name.
- `global/bin/delegate` handles `gem-app-hydrogen` at lines 203, 211, 286, 297-299, 723, 1118, 1172.
- `luna-oc` (`models.env:10`, `M_LUNA="opencode-go/gpt-6-luna"`) is an unrelated opencode alias. Do not confuse it with `luna-x-gem`.

## Hermes host

### Verified from this machine

- **`~/.hermes` on this machine.** It holds only `project.yaml`, which points at the worktree `/Users/ivanbayu/code/.wt-war-room-codex-luna`. No bridge files and no model config are there.
- **How Hermes gets the bridge.** `global/ai-connect/gem-app-bridge/hermes-refresh.sh` is a Hermes cron watchdog that runs every minute.
  - Lines 122-123: it copies `server.mjs` and `fallback.mjs` from `$REPO/global/ai-connect/gem-app-bridge` to `$HOME/.hermes/gem-app-bridge`, where `$REPO` defaults to `$HOME/product-workspace` (line 21).
  - Lines 128-175: it runs `node --check`, installs with a rollback copy, restarts `gem-app-bridge.service` with `systemctl --user`, and checks health.
  - So Hermes gets whatever is on `main` after the ff-pull.
- **What Hermes would get today.** `main`'s `global/ai-connect/gem-app-bridge/server.mjs:73-74` has the alias with the comment "Display alias: shows in model lists, runs as gemini-hydrogen (Luna chain)." Line 699 appends the alias to the list but keeps `gemini-hydrogen` visible, so both ids show in `/v1/models`. Line 719 maps the alias to `gemini-hydrogen`. Lines 764 and 781 route `gemini-hydrogen` through the tool fallback and the direct route.
- **Hermes-side use of `~/.hermes/auth.json`.** `tests/managed.test.mjs` references `hermes-refresh.sh` (line 238). `fallback.mjs:120-129` reads `~/.hermes/auth.json` and calls `hermes-refresh.sh`. Both are in the repo. I did not read the auth file.

### Not verifiable

- What is installed in `$HOME/.hermes/gem-app-bridge/` on the Hermes host.
- Whether `gem-app-bridge.service` is running there, and its `GEM_BRIDGE_MODELS` setting. The model-list behaviour depends on it.
- Whether the Hermes clone is current with `origin/main`.
- Any Hermes profile or provider config that names `luna-x-gem`. No such file exists on this machine, and `grep` found no match in `~/.orca`, `~/.config/orca-kit`, `~/.local/bin`, or `~/.hermes`.

## Differences

| Item | Orca (running) | Hermes (expected from `main`) |
|---|---|---|
| Alias `luna-x-gem` → `gemini-hydrogen` | yes (`server.mjs:74`) | yes (`server.mjs:74`) |
| `gemini-hydrogen` shown in `/v1/models` | no, hidden (`:699`) | yes, still listed (`:699` on `main`) |
| Real id `gemini-hydrogen` still accepted | yes (`:719`) | yes |
| Tool turns go straight to the fallback chain | yes | yes (`main` `:764, :781`) |
| Install path | `~/.orca/gem-app-bridge/`, launched by `run-bridge.sh` | `~/.hermes/gem-app-bridge/`, copied by `hermes-refresh.sh` (installed state unverified) |
| Code source | hand-installed, matches branch `claude/luna-x-gem-hide-hydrogen` (not merged) | `main` via cron ff-pull |

## Gaps and risks

1. **Unmerged hide-hydrogen change.** Orca runs code that is not on `main`. If the branch is not merged, Hermes will never get the hidden-list behaviour. The next Hermes refresh keeps the older version.
2. **Reverse risk.** If someone re-copies `main` onto Orca, the hidden-list change is lost. A backup copy of the previous bridge exists at `~/.orca/gem-app-bridge/backups/20261212-165933/server.mjs`.
3. **No test for the alias.** No test mentions `luna-x-gem`, hide-hydrogen, or the `/v1/models` filter.
4. **Hermes state is unknown.** Confirm on the Hermes host. Run `cmp` of the installed bridge against `main`, check `systemctl --user status gem-app-bridge.service`, and check the model list from `/v1/models` with the API key. Do not print the key.

I did not edit, create, or delete any files. I did not read secret files or print keys.
