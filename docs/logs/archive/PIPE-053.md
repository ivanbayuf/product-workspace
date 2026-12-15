# Task log: PIPE-053

## 2026-12-06 08:19 · dev (delegated) · antigravity (gemini-4-hydrogen-medium) · Goal: make todo.py treat 'done (...)' and 'deployed...' log statuses as done, stop bots from adding review [FOLLOW-UP] n...
- Read: global/scripts/todo.py, global/scripts/test_todo.py, global/skills/multi-model-pipeline/SKILL.md, docs/logs/PIPE-047-PROBE.md
- Did: not started: needs binding; no model ran
- Found: repo-guard: no binding for profile 'default'; run: repo-guard bind --profile default --project <slug> --repo <url> --workdir <path>
- Decided: —
- Next: Ivan runs the bind command shown, then re-runs the step
- Status: blocked

## 2026-12-06 08:25 · Antigravity (user override: option 3 / "fix it yourself") · Keep digest/to-dos clean
- Read: `global/scripts/todo.py`, `global/scripts/test_todo.py`, `global/skills/multi-model-pipeline/SKILL.md`, `docs/logs/PIPE-047-PROBE.md`
- Did: edited 4 files in `/Users/ivanbayu/code/.wt-pipe-053` (`dev/pipe-053-clean-todos` off `main` `9471c2a`):
  - `global/scripts/todo.py`: added `"deployed"` to `DONE_STATUSES` and updated `_normalize_status` with `DONE_STATUS_PREFIX_RE` so `done (...)` / `deployed...` statuses normalize cleanly while keeping `not done` / `done_check` open.
  - `global/scripts/test_todo.py`: added `test_digest_treats_done_with_notes_and_deployed_as_done` (covering `done (note...)`, `deployed, ...`, `deployed clean`, `not done`, and `done_check`).
  - `global/skills/multi-model-pipeline/SKILL.md` (`line 184`): stopped bots from adding review `[FOLLOW-UP]` nitpicks to `todo.py` (keep them in the critique/task log instead).
  - `docs/logs/PIPE-047-PROBE.md`: appended closing `Status: done` entry (`PIPE-047` merged in PR `#48`).
- Checks: `/Users/ivanbayu/Library/Python/3.9/bin/pytest global/scripts -q` → `63 passed in 7.07s`; `soulgen.py --out-dir /tmp/soulgen-pipe053 --check` → `14/14 OK`; bad-input `python3 global/scripts/todo.py done 9999` → `error: open to-do #9999 not found`.
- Decided: open PR for user merge approval (no self-merge; will close `#33–#38` via `todo.py done` after merge).
- Next: user reviews PR and says `merge` to merge to `main`.
- Status: ready for merge

## 2026-12-06 08:27 · Antigravity · close
- PR #53 merged to main with user approval (`todo.py`, `test_todo.py`, `SKILL.md:184`, `PIPE-047-PROBE.md`); marked to-dos #33–#38 done.
- Checks on Mac main: `soulgen.py --platform orca --check` 6/6 OK; `pytest global/scripts -q` 63 passed in 7.69s.
- Status: done
