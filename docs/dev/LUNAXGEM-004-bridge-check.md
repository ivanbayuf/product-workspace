# LUNAXGEM-004 bridge check (2026-12-13, read-only)

## Short answer
- **Ordinary chat and tool calls on the Luna X Gem route:** the fallback chain runs them. It tries `gpt-6-luna` through Codex first. If that fails, it tries `gemini-4-hydrogen-high` through agy. If that fails too, it tries `agnes-3.0-flash`. The default is `gpt-6-luna`.
- **`gem_think`:** `gemini-neon`, through the gem-app path. This is hard-coded as `THINK_MODEL`.
- **Live on the Mac:** the think tool is on, and the running code matches the repo.
- **Not checked:** which model actually answered any given past request, and the Hermes side (see Unknowns).

## Evidence

**1. Which model handles ordinary chat and tool calls**
- The bridge lists one model, `gemini-hydrogen`. It is shown to clients as `luna-x-gem` (`global/ai-connect/gem-app-bridge/server.mjs:74`).
- For `gemini-hydrogen`, the "tool" path (`tryToolFallback`, around line 816) calls `fallbackFn`, which is the fallback chain. Any other model gets a 502 "Tool execution refused" there.
- The chain is in `fallback.mjs`:
  - `CODEX_MODEL = 'gpt-6-luna'` (line 9) goes first, with 40% of the time budget.
  - `AGY_MODEL = 'gemini-4-hydrogen-high'`, CLI model `gemini-4-hydrogen`, effort `high` (lines 10–12), goes second, with 35% of the budget.
  - `AGNES_MODEL = 'agnes-3.0-flash'` (line 14) goes last, with the time that is left.
  - The result mode is one of `fallback_codex`, `fallback_agy` or `fallback_agnes`. Only a context overflow from Codex skips the other two and goes back to the client.
- On the tool path, Luna is whichever chain member answers. The bridge treats only those three modes as valid.
- A plain chat with no tools may go the direct gem-app route instead of this chain. I did not trace that part of the code in detail (see Unknowns).

**2. Which model handles `gem_think`**
- `THINK_TOOL_NAME = 'gem_think'` and `THINK_MODEL = 'gemini-neon'` (`server.mjs:77–78`).
- `askGemThink` calls `askFn({ model: THINK_MODEL, ... stream: true })`, the same gem-app path used for `gem-app/gemini-neon`.
- Flow:
  - On an "auto" turn, Luna gets the hidden `gem_think` tool added (`withThinkTool`).
  - If Luna calls it, the bridge asks gemini-neon and returns the answer as the tool result, then runs Luna again.
  - The client never sees `gem_think`.
- Limits seen in the code:
  - 2 real gem-app calls per client turn.
  - One overall deadline per message, `GEM_BRIDGE_TIMEOUT_SEC`, default 180 s per the log.
  - A think call needs at least 15 s left, after a 30 s reserve for Luna's last round.

**3. Live state on the Mac (Orca)**
- `curl http://127.0.0.1:41937/health` returned `{"ok":true,"service":"gem-app-openai-bridge","models":["gemini-hydrogen"]}`.
- The launchd job `com.orca.gem-app-bridge` is loaded. The node process is PID 13812, started Sun Dec 13 14:52:52 2026.
- The process environment has `GEM_BRIDGE_THINK=1`, `GEM_BRIDGE_MODELS=gemini-hydrogen` and `GEM_BRIDGE_PORT=41937`. I printed only those variables, not the rest of the environment.
- `~/.orca/gem-app-bridge/run-bridge.sh` sets `GEM_BRIDGE_THINK="${GEM_BRIDGE_THINK:-1}"`. I read it with key, token and secret lines filtered out.
- `diff -q` showed no difference between the installed `server.mjs` and `fallback.mjs` and the repo copies.
- `global/config/models.env` sets `M_GEM_APP="gemini-neon"` as the gem-app alias. This matches `THINK_MODEL`.
- The task log's last entry (status done) says PR #130 was merged as `4091667`, and that both Orca and Hermes were switched on. That matches what I saw on the Mac.

## Unknowns and caveats
- **Hermes not verified.** `~/.hermes/gem-app-bridge` does not exist on this Mac. The log says Hermes was turned on (`"think":true` in its startup line), but I could not check it from here. Unknown.
- **Which chain member answered any real request.** I did not read bridge logs or send a test request, so I did not confirm which of Codex, agy or Agnes answered recently. Unknown. In theory Luna could be agy or Agnes during a Codex outage.
- **Direct gem-app route for chats without tools.** I only confirmed the tool-fallback path (`tryToolFallback`) in detail. I did not read the request router, so I can't say whether a plain chat bypasses the chain. Unknown.
- **Codex model alias.** `gpt-6-luna` is the name inside `fallback.mjs`. I did not check that the Codex login accepts it right now.
- **Bridge restarted at 14:52,** after the log's "turned on" entry. Cause unknown. The new process has the think flag on.
- **Unrelated process.** A `node ./server.mjs` under ChatGPT.app (PID 35933) is also running. It is a different program, not this bridge.
