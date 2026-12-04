## High-tier fix on `claude/parity-001-orca-hermes`: done, nothing committed

**Changed in this run**
- **Deleted:** `global/bin/hermes-delegate`, `fallback`, `agent` and `repo-guard-autobind`.
- `global/bin/orca-kit-lib.sh`: `headless_cmd` now finds `pipeline-codex` itself, and `DELEGATE_CODEX_EXEC` still overrides it. The `,Bash` line is untouched.
- `global/bin/critique`: with no `--task` and no existing log, it now stops with an error instead of prompting. With no `--task` but an existing log, it still uses the newest one.
- `global/bin/repo-guard`: a worktree sharing the bound checkout's common git dir is no longer a "duplicate clone".
- `global/bin/orca-kit-doctor`: removed the `pipelines` check and the stale pointer check.
- `global/bin/delegate`: dropped the "Try: fallback" hint, which pointed at a deleted script.
- `global/bin/tests/test-delegate-fallback.sh`: removed case 19 (it tested `fallback`) and added 14b (`Bash`) and 14c (`pipeline-codex`).
- `global/bin/tests/test-repo-guard.sh`: added the worktree case.
- `global/bots/souls.json`:
  - Restored the gate and Pre-flight rules on all pipeline bots, and the digest rule on both To-Do bots.
  - Restored the fallback and data-rule bullets on the Orca UX and UI bots.
  - Product and UX intros now name their rules subsections.
  - `~/projects/dad-joke-battle` is now `~/code/dad-joke-battle`.
- `global/bots/soul-template.md`: added the project-root line and the `repo-guard check` safety line.
- `global/skills/multi-model-pipeline/SKILL.md`: added the same safety line.
- `global/config/models.env`: added `PROJECTS_ROOT`.
- `global/scripts/soulgen.py`: removed `_platform_blocks`, `_platform` and the unused `import re`, and renamed the two variables.
- `global/scripts/test_soulgen.py`: added key-phrase and marker tests.

I read "every bot entry" as: gate and Pre-flight rules for pipeline bots only, since To-Do bots act without waiting for "go". The Hermes multi-role bots already carry a fallback line and the data rule, so they got no extra UX/UI bullets.

**Reproduced before, rechecked after**

| Check | Before | After |
|---|---|---|
| `pipeline-codex` on PATH | `codex exec --sandbox read-only …` | `pipeline-codex --sandbox read-only …` |
| `critique f.md`, no log | `Task id for the log (e.g. UX-014):` (waits for input) | `error: no task log found in docs/logs/. Pass --task <id>.` (exit 1) |
| Worktree case in `repo-guard` | `not ok 7 … expected exit 0, got 4` | `ok 7 - a worktree sharing the git common dir is not a duplicate clone` |
| `orca-kit-doctor` | `✗ …/global/process/pipelines.md missing` | no `pipelines` line |

**Test results**

| Suite | Before edits | After edits |
|---|---|---|
| `test-delegate-fallback.sh` | `checks passed: 173, failed: 0` | `checks passed: 171, failed: 0`, `ALL CASES PASS` |
| `test-delegate-newfile-guard.sh` | `9, failed: 0` | `9, failed: 0` |
| `test-repo-guard.sh` | `48 cases, 0 failed` | `49 cases, 0 failed` |
| `pytest global/bin/tests/` | `no tests ran` | `no tests ran`, **exit 5** |
| `pytest test-notion-update-page.py` | not run | `13 passed` |
| `unittest` in `global/scripts` | `Ran 23 … OK` | `Ran 25 … OK` |

- **pytest:** the folder command collects nothing because the file name has hyphens, so I ran the file directly.
- **`sed` noise:** `test-repo-guard.sh` prints `sed: … invalid command code f`, both before and after.
- **`Bash` check output:**
```
case 14b: headless_cmd allows Bash for mode=edit only
  ok   edit has Bash
  ok   read has no Bash
```
- **`soulgen`:** writing to `/tmp/soulgen-r3` and then `--check` gave `OK` for all 13 files.
- **`git diff --stat`:** `26 files changed, 201 insertions(+), 426 deletions(-)`. This includes the earlier batches' uncommitted changes. This run touched only the files listed above.

**Left open**
1. **Orca conflict:** the new safety line tells bots to run `repo-guard check`, but that command has no Orca skip (only `delegate` does). An unbound Orca bot will get exit 2 before git actions, although Standing Rule #10 says Orca skips the guard. This needs your decision.
2. **Dad-joke path:** if the VPS checkout is still under `~/projects`, it needs moving and rebinding.
3. **`PROJECTS_ROOT`:** no script reads it yet, and the bot text still says `~/code`.
4. **Host cleanup:** any `~/.local/bin` links or scheduled jobs pointing at the four deleted scripts will break after merge. I didn't check the host.
5. **`pipeline-codex` side effect:** on the VPS, `delegate` and `critique` now run codex from `/home/pipeline-work`, so check that it can see the repo files. Not tested on the VPS.
6. **Possibly dead helpers:** `open_tab` and `interactive_cmd` now have no callers in `global/bin`. I left them in.
7. **Not done here:** live SOUL files were not regenerated, and I wrote no task-log entry because `docs/logs/` was off limits.
