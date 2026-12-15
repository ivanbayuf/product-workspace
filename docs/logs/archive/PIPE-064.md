# Task log: PIPE-064

## 2026-12-06 18:50 · Claude Code (user: "keep two, go") · critique: no parallel runs on one draft; atomic output names
- Read: Heartbreak tab's report (11:36:02Z two identical `critique` calls → `2026-12-06-hy4-flash-4.md` had two `## Issues` blocks and two VERDICT lines); `global/bin/critique`.
- Found: the bot called `critique` once per model, not knowing one call runs both critics. `critique` picked the next free output name by checking existence only, so two runs at once wrote the same file.
- Did:
  - `critique`: lock per reviewed file (`$KIT_HOME/locks/critique-<cksum>`, holds pid, removed on exit; a dead holder's lock is taken over). A second call on the same draft exits with "critique already running for <file>. One critique call runs both critics…".
  - `critique`: output name is claimed atomically (noclobber), so parallel critiques of different drafts never share a file.
  - SKILL.md Product + UX rules: "One `critique` call runs both critics: call it once per draft, never once per model."
  - Critics stay two (user: "keep two").
- Checks: `test-delegate-fallback.sh` 354 passed (new case 65: second call refused, only one critic ran, lock released, stale lock taken over).
- Next: user merges; Hermes pulls.
- Status: ready for merge

## 2026-12-06 18:47 · Claude Code · close
- PR #66 merged to main with user approval; Mac main pulled (live `critique` via ~/.local/bin symlink). No soulgen needed.
- Status: done
