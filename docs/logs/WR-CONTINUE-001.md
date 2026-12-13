# WR-CONTINUE-001 — Keep Muse's marker-less reply; War Room continues when a debater fails

## 2026-12-13 — Dev (Claude Code)
- Problem: War Room on Hermes (23:40) stopped because Muse's critique came back without `===END===` (MISSING_COMPLETION_MARKER); the Muse connector discarded the text and War Room stops on any Muse failure. The same prompt resent once passed (16s, marker present).
- Decision: Ivan: keep the reply (1) and, as a general rule for any model, drop a failed debater and continue with the others (3).
- Change: `muse-app.mjs` passes a marker-less reply through; delegate/critique/swarm already keep it as `<out>.partial`. `war-room-round`: a failed debater step (Muse after one call, others after one retry) is dropped, with a `note:` line and `state.json` `skipped`; fewer than 2 answers stops the round (exit 3); the synthesizer keeps its old rule. `war-room.md` and AGENTS.md updated.
- Test: test-war-room-round.sh 42/42; muse-adapter 15/15; muse-session 11/11.
- Status: in review

## 2026-12-13 — Merge (Claude Code)
- Ivan said "merge"; PR #153 merged. Mac and Hermes pick it up on their next pull.
- Status: done
