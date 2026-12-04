### Files changed
- [test_soulgen.py](file:///Users/ivanbayu/code/product-workspace-parity-001/global/scripts/test_soulgen.py): Updated stale `ORCA_AGENT_SESSION_ID` and `repo-guard check` assertions for the platform-neutral template, verified `## Replies` and `## Language` in generated files, and added `test_skill_md_has_role_rules_once` to confirm the four `SKILL.md` §3 role rule subsections appear once each.
- [soulgen.py](file:///Users/ivanbayu/code/product-workspace-parity-001/global/scripts/soulgen.py): Verified `_extract_shared_blocks` emits both `## Replies` and `## Language` (both sit before `## Never`), and replaced bare `template_text.index(...)` with a `ValueError` naming the missing heading.
- [SKILL.md](file:///Users/ivanbayu/code/product-workspace-parity-001/global/skills/multi-model-pipeline/SKILL.md): Restored the §7 `.pipeline/pending/<run_id>.diff` review-record sentence and the §8 `git diff > .pipeline/pending/<run>.diff && critique ...` chain while keeping `.pipeline/plans/` removed.
- [AGENTS.md](file:///Users/ivanbayu/code/product-workspace-parity-001/AGENTS.md): Narrowed the `.pipeline/` exemption to `pipeline-log.py` / `pending/` diff capture (removed `plans/`).
- [dev.md](file:///Users/ivanbayu/code/product-workspace-parity-001/global/process/dev.md): Restored step `2. **Architecture review (optional):** structure and testability.` in Phase 5 and renumbered steps 3–6 while keeping the updated model-assignment pointer.

### Verification

1. `python3 -m unittest discover -s global/scripts -p 'test_*.py' -q`:
```text
Ran 23 tests in 0.558s

OK
```

2. `python3 global/scripts/soulgen.py --out-dir /tmp/soulgen-r2 && python3 global/scripts/soulgen.py --check --out-dir /tmp/soulgen-r2`:
```text
WROTE: /tmp/soulgen-r2/orca/product/SOUL.md
WROTE: /tmp/soulgen-r2/orca/ux/SOUL.md
WROTE: /tmp/soulgen-r2/orca/ui/SOUL.md
WROTE: /tmp/soulgen-r2/orca/dev/SOUL.md
WROTE: /tmp/soulgen-r2/orca/to-do/SOUL.md
WROTE: /tmp/soulgen-r2/hermes/default/SOUL.md
WROTE: /tmp/soulgen-r2/hermes/general/SOUL.md
WROTE: /tmp/soulgen-r2/hermes/newbot2/SOUL.md
WROTE: /tmp/soulgen-r2/hermes/dadjoke/SOUL.md
WROTE: /tmp/soulgen-r2/hermes/heartbreak/SOUL.md
WROTE: /tmp/soulgen-r2/hermes/ielts/SOUL.md
WROTE: /tmp/soulgen-r2/hermes/meeting-transcriber/SOUL.md
WROTE: /tmp/soulgen-r2/hermes/todo/SOUL.md
OK: /tmp/soulgen-r2/orca/product/SOUL.md
OK: /tmp/soulgen-r2/orca/ux/SOUL.md
OK: /tmp/soulgen-r2/orca/ui/SOUL.md
OK: /tmp/soulgen-r2/orca/dev/SOUL.md
OK: /tmp/soulgen-r2/orca/to-do/SOUL.md
OK: /tmp/soulgen-r2/hermes/default/SOUL.md
OK: /tmp/soulgen-r2/hermes/general/SOUL.md
OK: /tmp/soulgen-r2/hermes/newbot2/SOUL.md
OK: /tmp/soulgen-r2/hermes/dadjoke/SOUL.md
OK: /tmp/soulgen-r2/hermes/heartbreak/SOUL.md
OK: /tmp/soulgen-r2/hermes/ielts/SOUL.md
OK: /tmp/soulgen-r2/hermes/meeting-transcriber/SOUL.md
OK: /tmp/soulgen-r2/hermes/todo/SOUL.md
```

3. `grep -rn 'tasks.yaml\|pipelines.md\|hermes-delegate' global/ AGENTS.md docs/ indexes/ || true` (narrowed for `global/ AGENTS.md` without truncation):
```text
global/bin/orca-kit-doctor:52:if [ -f "$skill" ] && [ -f "$doc_dir/pipelines.md" ]; then
global/bin/orca-kit-doctor:53:  grep -q "multi-model-pipeline/SKILL.md" "$doc_dir/pipelines.md" \
global/bin/orca-kit-doctor:54:    && ok "pipelines.md points at SKILL.md" \
global/bin/orca-kit-doctor:55:    || bad "pipelines.md does not point at SKILL.md (it must stay a pointer)"
global/bin/hermes-delegate:2:# hermes-delegate <alias> "<instructions>" [delegate args...]
```
All other matches in `docs/` and `indexes/tasks.json` are historical logs, reviews, or tasklock records. In `global/`, `orca-kit-doctor` guards its `pipelines.md` check with `-f`, and `global/bin/hermes-delegate` is the script itself; no active broken links remain.

4. `git diff --stat` (cumulative on branch `claude/parity-001-orca-hermes`; this pass edited only the five requested files):
```text
 AGENTS.md                                          |  4 +-
 global/bots/soul-template.md                       | 11 +---
 global/bots/souls.json                             | 66 +++++++---------------
 global/process/dev.md                              |  2 +-
 global/process/pipelines.md                        |  3 -
 global/scripts/soulgen.py                          | 13 +++--
 global/scripts/test_soulgen.py                     | 16 +++++-
 global/skills/multi-model-pipeline/SKILL.md        | 39 ++++++++-----
 .../references/bug-fix-pipeline.md                 | 17 +++---
 .../references/dry-run-procedure.md                |  4 --
 .../references/invoking-workers.md                 | 21 +------
 global/standards/app-AGENTS.md                     |  8 +--
 global/standards/handoffs.md                       |  2 +-
 indexes/tasks.yaml                                 | 26 ---------
 14 files changed, 87 insertions(+), 145 deletions(-)
```

### Open / skipped
- Live `~/.orca/bots` and `~/.hermes` `SOUL.md` files were not overwritten (generated into `/tmp/soulgen-r2` only).
- `global/bin/hermes-delegate` still exists in `global/bin/` if retiring it is part of a separate step.
