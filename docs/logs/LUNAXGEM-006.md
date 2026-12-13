# LUNAXGEM-006 · Remove the gem_think loop

## 2026-12-13 · dev · claude opus · Remove luna → Gem → luna think loop
- Ask: Ivan, "okay but remove the loop, it's unnecessary, the back and forth delegating" (keep luna in front, drop the think tool).
- Did: gem-app-bridge server.mjs: removed gem_think (THINK_* constants, askGemThink, withThinkTool), the `think` option, the think rounds in the luna-x-gem route and the GEM_BRIDGE_THINK read. luna-x-gem now sends the client's message to Luna once (Codex luna, then Agy, then Agnes) and returns the one answer.
- Tests: replaced the two think tests with one test (one round, client tools unchanged, no gem-app call, extra choices dropped); removed the askGemThink stream test. node --test → 28 pass, 2 fail; the same 2 (hermes-refresh rollback/readiness) fail on main.
- Hosts: Orca and Hermes run-bridge.sh still export GEM_BRIDGE_THINK=1 (LUNAXGEM-004). After this merge nothing reads it, so it is harmless; can be deleted by hand later.
- Next: Ivan says merge → orca-after-pull / hermes-refresh install it and restart the bridges.
- Status: review
