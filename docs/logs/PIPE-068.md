# PIPE-068 — inline inputs to cut worker file-read round trips

## 2026-12-07 — Claude Code (claude-opus-5-5) — dev
Status: in-review
- Finding: each file a worker opens is one model round trip (~10 s). OpenCode DB, last 178 worker runs: critique median 5 model calls / 99 s (≤2 calls: 28 s); delegate median 2 calls / 24 s. War Room claude leg 113 s from ~8 sequential reads.
- Change: `inline_files` in orca-kit-lib.sh; `delegate --inline` (read steps) embeds --in text, skips task-log read, falls back to paths over 60 KB / folder / binary; `critique` inlines the reviewed file (+ --prev) by default; `war-room-round` always passes `--inline`; SKILL.md one line.
- Tests: test-paperwork 28/0 (8 new inline checks), delegate-fallback, newfile-guard, war-room-round, repo-guard 53/0, round-limit 33/0, pytest 86 — all pass.
- Live: War Room round 1 (incl. cross-critique) 75 s; claude leg 20 s (was 113 s). Live critique: critics no longer open the draft (2 calls each), but glm-flash spent 200 s on its first model call and 190 s writing (total 427 s) — model latency, not round trips; not fixed here.
- Wording: critics told to check every claim against its source and open any source not inlined (so inlining never discourages verification).
- Not done: no tool-disabling for inlined Claude steps (prompt says don't open files; enough so far).

## 2026-12-07 — Claude Code (claude-opus-5-5) — dev
Status: done
- Merged PR #74 (d785daa) on Ivan's "merge"; Mac main pulled. No souls.json / app-AGENTS.md change, so no soulgen. Hermes: pull only, no new symlinks.
