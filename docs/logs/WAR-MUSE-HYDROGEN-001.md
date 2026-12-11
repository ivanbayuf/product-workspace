# Task log: WAR-MUSE-HYDROGEN-001

## 2026-12-11 · Dev · Codex · implementation and verification
- Read: `global/config/models.env`, `global/bin/orca-kit-lib.sh`, `global/bin/delegate`, War Room spec/script/test, and task rules on `feat/war-room-muse-hydrogen` at the current `main` base.
- Did: Started isolated War Room routing update in `/tmp/wt-war-room`; no main checkout logs or live Orca files touched.
- Found: Standard routing must serialize Muse calls; the new Gemini alias must share `gem-app` gating and quota state.
- Decided: Standard uses `muse-app`, `gem-app-hydrogen`, then `gem-app`; deep mode uses Claude Opus, AGY Neon, and Codex.
- Next: Implement alias and routing, then run the two requested shell tests.
- Status: in progress

## 2026-12-11 · Dev · Codex · implementation and verification
- Did: Added `gem-app-hydrogen` mapped to the `gem-app` quota pool and Gemini family, with the same `gemini-app` restrictions, then routed standard War Room through sequential Muse calls, hydrogen debate, and gem-app synthesis. Deep mode now selects Claude Opus, AGY Neon, and Codex. Updated routing tests.
- Verified: `bash -n` for the shell files, `python3 global/bin/war-room-round --help`, and `git diff --check` passed. `test-war-room-round.sh`: 21 checks, 0 failed. `test-repo-guard.sh`: 53 cases, 0 failed.
- Diff: six existing source/spec/test files changed, 129 insertions and 79 deletions; this task log is the seventh file. Worktree remains on `feat/war-room-muse-hydrogen` at `/tmp/wt-war-room`, uncommitted and ready for review.
- Safety: Did not touch main, existing user logs, live `~/.orca/`, or push.
- Status: Part 1 complete.

## 2026-12-11 · Dev · Codex · Muse cleanup capability check
- Read only: `global/bin/muse-app`, the Muse CLI/adapter, and the vendored client API declarations and transport methods.
- Found: There is no temporary, ephemeral, or incognito option. Without `--session-id`, the adapter creates a random session ID, initializes a dedicated side chat, and requires the service to acknowledge it as a thread. The CLI's `--session-id` option reuses a session; the SSH gateway rejects it and requires a fresh session.
- Found: The CLI and bundled client expose no conversation/thread deletion method. The inspected client only sends/streams chats, subscribes, and lists VMs; its transport has no delete-thread route. An undocumented server-side endpoint cannot be ruled out from this client inspection.
- Status: read-only cleanup check complete.
