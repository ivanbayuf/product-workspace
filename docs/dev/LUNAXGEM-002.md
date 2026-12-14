# LUNAXGEM-002: How the gem-app bridge works

Everything below comes from reading source in `/Users/ivanbayu/code/product-workspace/global/ai-connect/gem-app-bridge/`, unless a section says it is host state. I changed nothing and ran no tests. I read no secret values. Where a file held a key, I masked it.

Paths in this doc are relative to `global/ai-connect/gem-app-bridge/` unless they start with `global/`.

## 1. What it is (source-verified)

- It is a local HTTP server that speaks an OpenAI-style API, in one file: `server.mjs:1-13`.
- It lets OpenCode and Orca's model picker use `gem-app/gemini-neon` without changing Orca.app (`server.mjs:3-5`).
- Behind it are two paths: the `gemini-app` CLI (the direct path) and a provider chain in `fallback.mjs`.
- Files: `server.mjs` (965 lines, HTTP, auth, routing), `fallback.mjs` (551 lines, Codex → agy → Agnes), `hermes-refresh.sh` (235 lines, Hermes deploy watchdog), and `tests/`.

## 2. HTTP/API flow (`server.mjs`)

Routes (`server.mjs:681-934`):

| Route | Auth | Behavior |
|---|---|---|
| `GET /health` | none (684) | `{ok:true, service:'gem-app-openai-bridge', models:[...]}` |
| `GET /v1/models` | Bearer | Lists the allowed models, plus alias ids whose target is allowed (695-706). |
| `POST /v1/chat/completions` | Bearer | Chat, streaming or not (708-932). |
| Anything else | Bearer (checked first) | 404 JSON (934). |

Auth is checked before any route except `/health`, so an unauthenticated 404 never happens: unknown paths return 401 first.

Chat request flow:
1. The body is read as JSON, capped at 8 MB (`MAX_BODY_BYTES`, 26; `readJsonBody`, 617-642). A bad body gives 400, and an oversized one gives 413.
2. The model is resolved (see section 3).
3. `buildChatPrompt` (286-301) flattens `messages` into one text prompt, because the `gemini-app` CLI takes plain text.
   - It trims system and developer messages to 2,500 chars (99, 141-143).
   - It truncates tool output to 40,000 chars (100).
   - It drops older history to fit a 44,000-char budget (101, 149-181).
   - It returns 413 if the latest user message still does not fit. The hard cap is 60,000 chars (102, 280-299).
4. If `tools` are present and `tool_choice` is not `'none'`, tools are "enabled" (287).
   - A compact tool catalog is appended with serializer rules and a `<tool_calls>[...]</tool_calls>` format (254-284).
   - The catalog is capped at 14,000 chars (103).
   - If the tools list has no named function tool, the request gets 400 (289-291).
5. A prompt that comes out empty gets 400 (730-734).
6. Calls to `gemini-app` are serialized by a promise queue, one in flight at a time (673-679). The comment calls this "single-account safety".
7. Non-streaming (891-931):
   - The bridge runs `trackedAskFn` through the queue.
   - Any failure gives 502 "Gem-app request failed." (894-900).
   - If tools were enabled, it parses the reply with `parseToolCallsOutput` (313-363).
   - Valid calls become OpenAI `tool_calls` with `call_<24 hex>` ids, and `finish_reason: 'tool_calls'`.
   - Malformed output, or text that looks like a "can't run tools" refusal (`isToolExecutionRefusal`, 364-377), triggers the tool fallback (904-910).
   - Usage fields are always 0 (928).
8. Streaming (783-881):
   - The bridge sends SSE chunks of `chat.completion.chunk`, then `[DONE]`.
   - When tools are enabled, the upstream call is made non-streaming and the result is emitted as chunks (826-858). Otherwise the upstream deltas are buffered, then replayed after the call finishes (828-832, 854-855). So the stream is not truly live.
   - Gemini citation markers like `[span_N](start_span)` are stripped (379-419).
   - A failure before any output gives 502 JSON. A failure after output appends `[gem-app bridge error: request failed after output]` and ends the stream normally (865-879).

How `gemini-app` is called:
- `runGeminiAppAskOptimized` (597-615) first tries to import the CLI module and call `runGeminiCli` in-process (509-595).
- If the module cannot be found, it spawns the `gemini-app` binary with `ask -m <model> [--no-stream] --timeout N` and the prompt on stdin (426-507).
- The CLI module path comes from `GEMINI_APP_CLI_MODULE`, or is found from `GEM_BRIDGE_CLI_PATH`, `GEMINI_APP_BIN`, `~/.npm-global/bin/gemini-app`, or `PATH` (27-69).
- The child gets only an allowlisted environment: `PATH`, `HOME`, locale, `TMPDIR`, XDG dirs, and SSL cert vars (421-424).
- The hard kill is `timeoutSec + 10` seconds (473, 542).
- Only metadata is logged: mode, model, stream, tool count, prompt chars, status, duration (740-753). There is no prompt or response logging.

## 3. Model aliasing

- `MODEL_ALIASES = { 'luna-x-gem': 'gemini-hydrogen' }` (`server.mjs:73-74`).
- The allowed list comes from `GEM_BRIDGE_MODELS`, comma-separated, default `gemini-neon` (`parseModels` 76-82; startup 950).
- Resolution (`server.mjs:719-720`):
  - If the requested model is an alias, it maps to the target.
  - Otherwise a leading `gem-app/` is stripped.
  - A model not in the allowed list silently falls back to the first allowed model. There is no "model not found" error.
- `/v1/models` lists `luna-x-gem` only if `gemini-hydrogen` is allowed (699).
- The response model name differs by path:
  - On the CLI path, the response `model` is the resolved id, such as `gemini-hydrogen` (792, 917).
  - On the fallback path, the completion keeps the caller's `body.model`, so the alias is echoed: Codex `fallback.mjs:209`, Agnes `fallback.mjs:523`, agy `fallback.mjs:433`.

## 4. Authentication

Inbound to the bridge:
- It refuses any host outside `127.0.0.1`, `localhost`, or `::1` (`server.mjs:25, 663-665`).
- The key `GEM_BRIDGE_API_KEY` must be at least 16 characters, or startup throws (666-668).
- Each request must send `Authorization: Bearer <key>`, compared with `crypto.timingSafeEqual` (385-390, 688-693).
- `/health` needs no auth (684).
- At startup, `clearCredentialEnvironment` (940-952) deletes every env var whose name matches a KEY/TOKEN/SECRET/COOKIE/PASSWORD/CREDENTIAL/AUTH pattern. It runs after the API key is read, so the key stays in memory but not in `process.env`. A test covers this (`tests/managed.test.mjs:79`).

Outbound credentials for the fallback providers (`fallback.mjs`):

| Provider | Credential source |
|---|---|
| Codex | OAuth access token plus account id, read from `~/.hermes/auth.json` (`openai-codex` provider or credential pool, sorted by priority), then `$CODEX_HOME/auth.json` or `~/.codex/auth.json` (119-145). The account id can be decoded from the JWT claim (106-117). |
| agy | No key in the bridge. It spawns the local `agy` CLI. The binary comes from `ANTIGRAVITY_COMMAND`, then `PATH`, then `~/.local/bin/agy` (281-292). It runs with an allowlisted env (294-297). |
| Agnes | Bearer key read from the file named by `GEM_BRIDGE_AGNES_KEY_FILE`, or `agnes.key` next to `fallback.mjs` (444-454). |

A side effect of the env scrub, from my reading of the code (not tested): `GEM_BRIDGE_AGNES_KEY_FILE` contains `_KEY_`, so the startup scrub at `server.mjs:942` appears to delete it. The read at `fallback.mjs:445` happens later, per call. When the server is started through the main entry, that override would then be ignored, and the bridge would always use the `agnes.key` file next to `fallback.mjs`. I did not run this.

## 5. Provider routing and fallbacks

Which path a request takes depends on the resolved model.

**`gemini-hydrogen` (and so `luna-x-gem`) is "direct route"** (`server.mjs:781`). It never calls `gemini-app`:
- Streaming: `fullText` is `''` (822), then `tryToolFallback` runs (842-843).
- Non-streaming: `tryToolFallback` runs directly (883-889).
- The bridge has no sign of "gemini-app first, then fall back" for this model, even though the alias comment says "Luna chain" (73).

**Any other model, such as `gemini-neon`, uses `gemini-app` through the queue.**
- If the model output is malformed or looks like a tool refusal, it calls `tryToolFallback`.
- `tryToolFallback` returns 502 "Tool execution refused." for every model except `gemini-hydrogen` (763-768). So for `gemini-neon`, tool refusals become 502, not a fallback.

**The fallback chain** (`runFallbackWithAdapters`, `fallback.mjs:527-547`) has a shared deadline equal to the timeout (default 180 s; `server.mjs:951`, `fallback.mjs:15`):
1. **Codex:** budget is 40% of the timeout (534). It is `POST https://chatgpt.com/backend-api/codex/responses`, model `gpt-6-luna`, reasoning effort high, `store:false`, `stream:true` (8-9, 219-252). Messages are translated to Responses format (41-85). The result is validated: declared tools only, required or named `tool_choice` honored, arguments must be a JSON object (173-217).
2. **agy:** budget is 35% (535). It runs `agy --input-format stream-json --output-format stream-json --disable-slash-commands --model gemini-4-hydrogen --effort high` (10-12, 376-442). Tool calls are parsed from the text and validated (322-374). A quota or rate-limit error is flagged with code `AGY_QUOTA` (421-422).
3. **Agnes:** gets whatever time is left. It is `POST https://apihub.agnes-ai.com/v1/chat/completions`, model `agnes-3.0-flash`, with `tool_choice` (default auto) and no streaming (13-14, 456-525). Tool calls are validated, and a refusal with no tool calls is treated as failure (520-522).

Errors from the first two providers are swallowed (`catch {}`). Only the Agnes error escapes. The server turns any chain failure into 502 "Tool fallback failed." (`server.mjs:774-777`). It also rejects a result whose `mode` is not one of the three fallback modes (771).

## 6. Startup and configuration

Run as `node server.mjs`. The entry guard compares `import.meta.url` with `file://${process.argv[1]}` (`server.mjs:946`), so a symlinked or odd path may not start it. I did not test this.

Environment read at startup (`server.mjs:946-952`):
- `GEM_BRIDGE_HOST` (default `127.0.0.1`)
- `GEM_BRIDGE_PORT` (default `41937`)
- `GEM_BRIDGE_API_KEY` (required)
- `GEM_BRIDGE_MODELS` (default `gemini-neon`)
- `GEM_BRIDGE_TIMEOUT_SEC` (default `180`)

Optional paths read elsewhere:
- `GEMINI_APP_CLI_MODULE`, `GEM_BRIDGE_CLI_PATH`, `GEMINI_APP_BIN`
- `CODEX_HOME`, `ANTIGRAVITY_COMMAND`, `GEM_BRIDGE_AGNES_KEY_FILE`

On success it prints one JSON line: `{status:'listening', host, port, models}` (955-963).

The repo has no service definition for the bridge: no systemd unit and no plist.

## 7. Orca vs Hermes

### Source-verified (repo)
- **Hermes deploy:** `hermes-refresh.sh` is a Hermes cron watchdog that runs every minute (lines 1-10).
  - It fast-forward-pulls `$HOME/product-workspace` only if on `main` (95-101, 113).
  - It copies `server.mjs` and `fallback.mjs` to `$HOME/.hermes/gem-app-bridge/` (`BRIDGE_DEST`, 123, 128-180).
    - It runs `node --check` on both files first (135).
    - It stages the new files and keeps the old ones as `.old` (141-149).
    - It restarts `systemctl --user restart gem-app-bridge.service` (155).
    - It retries `http://127.0.0.1:41937/health` up to 5 times, requiring `ok:true` (127, 157-163).
    - On failure it rolls back, restarts again, and records a "failed" signature so the same source is not retried (168-176, 130-134).
  - It does not copy `tests/`, and it does not set the bridge's environment.
  - It also regenerates the SOUL files and checks the skill symlinks (182-221).
- **Credential order:** `fallback.mjs:119-145` tries `~/.hermes/auth.json` first, then `~/.codex/auth.json`. The code does not branch on host. It only shows where it looks, and the Hermes path comes first.
- **Orca deploy path:** the repo has no Orca deploy script for the bridge. I found no bridge references under `global/bin`, `global/config`, `global/bots`, or `global/skills` (grep for `GEM_BRIDGE`, `gem-app-bridge`, `luna-x-gem`, `41937`).
- **`delegate` and `gem-app`:** `global/bin/orca-kit-lib.sh:1014-1017` builds the `gem-app` and `gem-app-hydrogen` worker commands from `M_GEM_APP` and `M_GEM_APP_HYDROGEN` in `global/config/models.env:23`. It does not reference the bridge. I read only the start of that case (about 15 lines), not the rest of the command.

### Host state, checked read-only on this machine (the Orca host)
- `~/Library/LaunchAgents/com.orca.gem-app-bridge.plist` exists. I did not read its values.
- `~/.orca/gem-app-bridge/` holds `server.mjs`, `fallback.mjs`, `run-bridge.sh`, `agnes.key` (not read), `backups/`, `tests/`, and `server.mjs.bak-pre-json-exp`.
- `run-bridge.sh` (key lines masked):
  - It sets `PATH`.
  - It exports `GEMINI_APP_BIN` as `/Users/ivanbayu/.npm-global/bin/gemini-app`.
  - It exports `GEM_BRIDGE_HOST=127.0.0.1`.
  - Port defaults to 41937.
  - `GEM_BRIDGE_MODELS` defaults to `gemini-hydrogen`.
  - The API key comes from a key file with a 0600 check.
  - It ends with `exec node …/server.mjs`.
- A live `GET /health` on `127.0.0.1:41937` returned `{"ok":true,"service":"gem-app-openai-bridge","models":["gemini-hydrogen"]}`.
- `cmp` of `~/.orca/gem-app-bridge/fallback.mjs` against the repo copy: identical. `cmp` of `server.mjs`: different, first at line 73. LUNAXGEM-001 says the Orca copy has an unmerged "hide hydrogen" change. I did not diff beyond line 73, so I cannot confirm what the difference is.
- The repo `server.mjs` would also list `luna-x-gem` when `gemini-hydrogen` is allowed (`server.mjs:699`). The live Orca `/v1/models` list was not fetched, because that needs the key. Only `/health` was checked.

### Cannot be verified from here (Hermes host and others)
- Whether `~/.hermes/gem-app-bridge/` exists there. It does not exist on this machine.
- The systemd unit `gem-app-bridge.service` is not in the repo, so its environment (key, models, port) is unknown.
- Whether the Hermes clone is current with `origin/main`, or whether that service is running.
- Whether Hermes has working credentials in `~/.hermes/auth.json`, or a `agnes.key`.
- Whether `agy` is installed on either host, and whether any provider (Codex, agy, Agnes) is currently reachable or within quota.
- Any Orca or Hermes provider config that points at the bridge as `gem-app/…` or `luna-x-gem`. I did not search for it beyond what is stated above.

## 8. Things worth knowing (source-verified unless marked)

- `gemini-hydrogen` never uses `gemini-app` on this code, even though the alias comment (`server.mjs:73`) says it "runs as gemini-hydrogen (Luna chain)". If the intent was "gemini-app first", the code does not do that for this model.
- An unknown model silently becomes the first allowed model (`server.mjs:720`). That is the likeliest way a request ends up on an unintended route.
- The queue serializes only the `gemini-app` path. Fallback calls are not queued, so several can run at once (`server.mjs:673-679, 822, 883`).
- Fallback responses report usage as 0, and the SSE stream is replayed after completion, not live.
- Tests exist at `tests/fallback-agy.test.mjs` and `tests/managed.test.mjs`. I did not run them.
