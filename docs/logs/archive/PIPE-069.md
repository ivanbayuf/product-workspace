# PIPE-069 — delegate reads instructions from a file

## 2026-12-07 — Claude Code (claude-opus-5-5) — dev
Status: in-review
- Problem: the orchestrator lost a turn working out shell quoting for long delegate instructions (apostrophes, backticks, double quotes).
- Change: `delegate <alias> @<file>` reads the instructions from that file (missing/empty file → clear error); swarm passes it through. SKILL.md: long or quoted instructions go to `/tmp/pipeline-instr/<task>.md` (outside repos, nothing to commit) via the file tool, passed as `@path`; no shell quoting or heredocs.
- Tests: test-paperwork 31/0 (3 new: text with quotes/backticks reaches prompt, missing file exits 1 with clear error); delegate-fallback, newfile-guard, war-room-round all pass.

## 2026-12-07 — Claude Code (claude-opus-5-5) — dev
Status: done
- Merged PR #75 (b70c7ad) on Ivan's "merge"; Mac main pulled. No souls.json / app-AGENTS.md change, so no soulgen. Hermes: pull only.
