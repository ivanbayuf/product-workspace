# LUNAXGEM-005 · gem_think uses gemini-hydrogen

## 2026-12-13 · dev · claude opus · Switch gem_think model from gemini-neon to gemini-hydrogen
- Read: global/ai-connect/gem-app-bridge/server.mjs (THINK_MODEL, askGemThink), tests/fallback-agy.test.mjs
- Did: THINK_MODEL 'gemini-neon' → 'gemini-hydrogen' (Ivan asked). askGemThink calls gemini-app directly, so this does not loop back into the luna-x-gem route. Updated the one test that checked the model.
- Tests: node --test tests/ → 30 pass, 2 fail; the same 2 (hermes-refresh rollback/readiness) fail on main without this change.
- Next: Ivan says merge → orca-after-pull / hermes-refresh install it; restart both bridges.
- Status: review

## 2026-12-13 · dev · claude opus · Merged
- Did: merged PR #133 → main 5985360 (CI tests pass). Mac: orca-after-pull installed the new server.mjs and restarted the bridge; /health ok, models ["gemini-hydrogen"].
- Hermes: picks it up through hermes-refresh.sh; not checked from here.
- Next: —
- Status: done
