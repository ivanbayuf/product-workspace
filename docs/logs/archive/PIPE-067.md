# Task log: PIPE-067

## 2026-12-07 · Claude Code (user: "okay go", "continue") · less orchestrator paperwork
- Read: opencode DB, last 3 days, 118 orchestrator turns with delegate/critique (718 min): model work ~61%, orchestrator ~39% (gaps after a worker median 25 s / mean 75 s, after a critique mean 111 s; 117 hand-written `python3 -c` reads of worker outputs and Notion JSON). Orchestrator is a flash model (hy4-flash): weak at judging long text, so mechanical signals beat judgment.
- Did:
  - (a) `delegate`: workers end with a `===SUMMARY===` block (STATUS, GIST, NEEDS IVAN, OPEN); delegate cuts it from the deliverable and prints it with `READ FULL: yes|no` (yes when the block is missing, status isn't done, needs Ivan, or OPEN isn't none). `critique` prints `READ FULL` per critic (fail → yes).
  - (b) `global/bin/swarm`: one call runs a swarm step's aliases in parallel and merges the answers (`## Source: <alias>`); fails if fewer than --min (2) succeed.
  - (c) `global/bin/review-round`: round 2 in one call: fixer fixes only the [BLOCKING] items (`delegate --edit`), then `critique --prev`; single-file drafts only, Dev diffs stay manual.
  - (d) `global/bin/notion-md`: reads a saved Notion MCP tool-output file (page markdown with truncation warning, or result list); read-only.
  - SKILL.md "Worker results" rule; app-AGENTS.md: summaries only for moving on, full output whenever Ivan asks about/discusses/challenges results or is shown content. Summary-only reads and review-round are an Orca trial; Hermes keeps full reads until Ivan enables it.
- Checks: new test-paperwork 20/20 (stub models); delegate-fallback, newfile-guard, repo-guard, round-limit, war-room-round pass; pytest 86; soulgen all-platform check OK. Live: hy4-flash 20 s and agy-med 31 s both wrote a valid summary block, cut from the deliverable; after tightening the OPEN wording both gave `READ FULL: no` on a clean step (first wording sent general caveats to OPEN → always yes).
- Found: one live hy4-flash run stalled at OpenCode init (log stops at "init", no session) for ~8 min; second time in two days, in a fresh /tmp git repo. Not caused by this change; delegate's timeout would kill it. Open item.
- Next: user merges; Mac: symlink swarm, review-round, notion-md into ~/.local/bin; Hermes: pull + same symlinks.
- Status: ready for merge

## 2026-12-07 14:30 · Claude Code · close
- PR #73 merged to main with user approval; Mac main pulled; swarm, review-round, notion-md symlinked into ~/.local/bin; soulgen --platform orca + --check OK (app-AGENTS.md changed). Hermes: pull + symlinks; keeps full reads until Ivan enables the trial.
- Status: done
