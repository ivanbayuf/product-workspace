# Gem-App OpenAI Tool Bridge (`gem-app-bridge`)

Localhost-only (`127.0.0.1:41937`) OpenAI-compatible HTTP bridge that lets `gem-app` (`gemini-neon` and `gemini-hydrogen`) act as an Orca (OpenCode) and Hermes (`hermes-agent`) chat operator with full access to declared tools (repo read/edit, `git`, `graphify`, Notion, Figma `figma-console`, `todo.py`, and Hermes/Orca scripts).

## How it works
1. Orca or Hermes sends `/v1/chat/completions` with OpenAI `tools` (and `tool_search` / `tool_describe` / `tool_call` for deferred MCP tools).
2. `server.mjs` formats a compact tool catalog (`MAX_TOOL_CATALOG_CHARS = 24_000`, `enum` hints, `140`-char descriptions) and instructs `gemini-app` to batch independent tool calls and emit `<tool_calls>[{"name":...,"arguments":{...}}]</tool_calls>`.
3. `parseToolCallsOutput()` normalizes `<tool_calls>` (arrays or single objects, `name`/`tool`/`tool_name`, `arguments`/`args`/`input`) into standard OpenAI `tool_calls` (both JSON and SSE streaming).
4. On malformed `<tool_calls>` or tool refusal, the bridge retries `gem-app` once with a strict correction prompt; if it still fails and `GEM_BRIDGE_TOOL_FALLBACK !== '0'`, it falls back via `fallback.mjs` (`agy` → `codex`).
5. `orca-after-pull` (Mac) and `hermes-refresh.sh` (VPS) automatically sync `server.mjs` and `fallback.mjs` to `~/.orca/gem-app-bridge/` and `~/.hermes/gem-app-bridge/`.

## Environment variables
- `GEM_BRIDGE_HOST` (default `127.0.0.1`, loopback only)
- `GEM_BRIDGE_PORT` (default `41937`)
- `GEM_BRIDGE_API_KEY` (required, >= 16 chars)
- `GEM_BRIDGE_MODELS` (default `gemini-neon,gemini-hydrogen`)
- `GEM_BRIDGE_TIMEOUT_SEC` (default `180`)
- `GEM_BRIDGE_MAX_CONCURRENT` (default `2`)
- `GEM_BRIDGE_TOOL_FALLBACK` (default `1`; set `0` to disable fallback on tool failure)
- `GEM_BRIDGE_AUTO_PATCH_CLI` (default `1`; set `0` to disable the atomic startup patch for pinned `gemini-app-cli@0.1.13` `native-provider.mjs` that preserves `continuationHandle` on post-output idle stalls; logs a structured `cli_continuation_patch` JSON event and skips unsupported CLI versions)
