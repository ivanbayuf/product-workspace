# LUNAXGEM-007 · Luna → Gem → delegate

## 2026-12-13 · dev · claude opus · Luna hands work to Gem, Gem's delegate goes straight to the bot
- Ask: Ivan, "i want luna > gem > delegate build", "make it lean". Fixes the misread in LUNAXGEM-006, which removed Gem entirely when only Luna's second turn was meant to go.
- Did: gem-app-bridge server.mjs. With GEM_BRIDGE_THINK=1, Luna gets a hidden gem_think tool on "auto" turns that carry client tools. When Luna calls it, Gem (gemini-hydrogen) gets the task and replies with one `delegate <worker> "<instructions>" --out <file>` line, and the bridge returns it as a call to the client's shell tool (the first tool with a string `command`). Luna gets no second turn. A question from Gem goes to the user as text. If Gem fails, refuses or writes an unsafe line, Luna answers alone. isSafeDelegateLine accepts one line only: no newline, $ or backtick, and no ; | & < > outside double quotes.
- Why a text line: Gem would not write tool calls ("shell tool execution is unavailable on this turn") but did write the right delegate command as text.
- Tests: node --test → 29 pass, 2 fail (the same 2 hermes-refresh tests fail on main). New test: handoff with and without streaming, Gem question, Gem failure/unsafe/refusal → one Luna fallback round.
- Live (Mac, spare port 41999, not the running bridge): "hey" → Luna alone, 1 s. PRD → delegate claude, 14 s. Typo fix → delegate codex, 10 s. Competitor research → delegate gem-app, 11 s.
- Not checked: the shell tool name and its `command` field in the real Orca and Hermes tool lists (the test used a `bash` tool with `command`).
- Hosts: GEM_BRIDGE_THINK=1 is already set in both run-bridge.sh files, so a merge turns this on for Orca and Hermes at once.
- Status: review
