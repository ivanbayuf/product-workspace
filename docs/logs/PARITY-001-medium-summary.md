### Files changed

- [SKILL.md](file:///Users/ivanbayu/code/product-workspace-parity-001/global/skills/multi-model-pipeline/SKILL.md): replaced `hermes-delegate` with `delegate`, consolidated role-specific rules from `souls.json` into §3, removed manual `repo-guard show`/`check` ceremony in Standing Rule #10, and removed `.pipeline/plans/` and `.pipeline/pending/` diff+sha256 steps.
- [bug-fix-pipeline.md](file:///Users/ivanbayu/code/product-workspace-parity-001/global/skills/multi-model-pipeline/references/bug-fix-pipeline.md): replaced `hermes-delegate` with `delegate` and removed `.pipeline/plans/` and `.pipeline/pending/` diff+sha256 steps while keeping all review and verification stages.
- [invoking-workers.md](file:///Users/ivanbayu/code/product-workspace-parity-001/global/skills/multi-model-pipeline/references/invoking-workers.md): removed direct HTTP/curl recipes, hardcoded model IDs, and `/etc/hermes/.env` references; documented `delegate` + `global/config/models.env` while keeping test-worker, non-vacuous test, and diff-truncation notes.
- [dry-run-procedure.md](file:///Users/ivanbayu/code/product-workspace-parity-001/global/skills/multi-model-pipeline/references/dry-run-procedure.md): removed the obsolete `append-run` `setdefault` known-issue block.
- [souls.json](file:///Users/ivanbayu/code/product-workspace-parity-001/global/bots/souls.json): removed duplicate role rules moved to `SKILL.md` §3, unified both To-Do entries around `global/bots/todo.md` and `python3 global/scripts/todo.py digest --sync`, replaced `/home/ubuntu/...` and `/Users/ivanbayu/...` paths with `~/...`, and removed retired slash-command and duplicate Pre-flight bullets while keeping `skills/multi-model-pipeline/SKILL.md` loading instructions.
- [soul-template.md](file:///Users/ivanbayu/code/product-workspace-parity-001/global/bots/soul-template.md): made the repo-binding block platform-neutral (removed `ORCA_AGENT_SESSION_ID` and manual `repo-guard show`/`check` ceremony prompts).
- [soulgen.py](file:///Users/ivanbayu/code/product-workspace-parity-001/global/scripts/soulgen.py): updated `_extract_shared_blocks` to include `## Replies` for non-pipeline To-Do bots.
- [app-AGENTS.md](file:///Users/ivanbayu/code/product-workspace-parity-001/global/standards/app-AGENTS.md): replaced `hermes-delegate` with `delegate`, removed host-specific paths, and unified Notion MCP and `notion-update-page` (`$KIT_HOME/keys.env`) under the same `"push"` approval trigger.
- [dev.md](file:///Users/ivanbayu/code/product-workspace-parity-001/global/process/dev.md): updated the model-assignment pointer to `SKILL.md` §3 (`global/config/models.env`) and removed the optional Architecture review step.
- [AGENTS.md](file:///Users/ivanbayu/code/product-workspace-parity-001/AGENTS.md) and [handoffs.md](file:///Users/ivanbayu/code/product-workspace-parity-001/global/standards/handoffs.md): removed `tasks.yaml` references; deleted dead files `global/process/pipelines.md` and `indexes/tasks.yaml`.

### Verification

- `git diff --stat`: 13 files changed (only the 11 edited files above plus the 2 deleted dead files; `73 insertions(+), 148 deletions(-)`).
- `python3 global/scripts/soulgen.py --out-dir /tmp/soulgen-check && python3 global/scripts/soulgen.py --check --out-dir /tmp/soulgen-check`: exited 0, all 13 generated `SOUL.md` files `OK`.
- `python3 global/scripts/soulgen.py --check`: exited 1 with expected `DRIFT` against live `~/.orca/bots` and `~/.hermes` (not modified per task constraints).
- `python3 -m unittest discover -s global/scripts -p 'test_*.py' -q`: ran 22 tests, 1 failure (`test_soulgen.py` line 26 asserts `"ORCA_AGENT_SESSION_ID"` in `dev_soul`, which was removed from `soul-template.md`; `test_soulgen.py` was not in the allowed-edits list).
- `grep -rn "hermes-delegate\|/home/ubuntu\|/Users/ivanbayu\|\.pipeline/plans\|\.pipeline/pending" ...`: `NONE FOUND`; `grep` for consolidated rule strings confirmed each appears once in `SKILL.md`.

### Open items

- [test_soulgen.py](file:///Users/ivanbayu/code/product-workspace-parity-001/global/scripts/test_soulgen.py) still asserts `ORCA_AGENT_SESSION_ID` and `repo-guard check` in generated `SOUL.md` files (not edited because it was outside the allowed file list).
- Live `~/.orca/bots/` and `~/.hermes/` `SOUL.md` files were not regenerated (outside repo scope).
