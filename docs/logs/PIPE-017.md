# Task log: PIPE-017

## 2026-11-29 15:58 · orchestration · antigravity (gemini-4-hydrogen-medium) · Close backlog items #1-#8
- Read: .pipeline/plans/backlog.md, global/bin/fallback, global/bin/orca-kit-doctor, README.md, AGENTS.md, ~/code/smoke-test/AGENTS.md, ~/code/heartbreak-recovery/AGENTS.md (0186b2f)
- Did:
  - #1, #7, #8: Updated `global/bin/fallback` chains to match `SKILL.md` v1.3.0 / `models.env`, fixed option 2 label (`§3 fallback list`), and added `is_alias` + failed-alias loop validation; added Case 19 to `test-delegate-fallback.sh`.
  - #2, #5: Added `Bot routing sync` check (`ROLE_*` vs `~/.orca/bots/*/bot.json`) and worktree-scoped `doc_dir` (`$(repo_root)/global/process`) to `global/bin/orca-kit-doctor`.
  - #3: Updated stale "Hermes-managed" wording in `README.md` and `AGENTS.md` to "Orca bots (`~/.orca/bots`) and Hermes workers".
  - #4: Synced `~/code/smoke-test/AGENTS.md` lines 17–19 with `~/code/heartbreak-recovery/AGENTS.md` (committed `80f1ea8` in `smoke-test`).
  - #6: Closed as already live and tested in `delegate --fallback`.
  - Marked #1–#8 `CLOSED` in `.pipeline/plans/backlog.md`, leaving #10 (`codex` reset ~2026-12-15) open.
- Found: `test-delegate-fallback.sh` passed 77/77 checks across 20 cases (0 failed); `orca-kit-doctor` passes in worktree and reports `ux` drift (`claude` vs `opencode2`) as expected; `todo.py digest` now shows `1` open backlog item.
- Decided (Ivan): Requested fixing all actionable backlog items.
- Next: Revisit backlog #10 after Codex quota resets (~2026-12-15).
- Status: done
