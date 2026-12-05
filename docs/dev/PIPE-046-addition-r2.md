### Files Changed
- [global/bots/souls.json](file:///private/tmp/pw-046/global/bots/souls.json#L84): Added one clarifying sentence immediately after the Task Router text in `orca` `chat`'s `pipeline_intro` stating that the User override supersedes the no-direct-edit, delegate-only, and pre-flight-and-go rules in this file (including the Orchestrator scope line and Never rules) for that task only, while keeping deleting data, uninstalling, restarting a gateway, pushing, releasing, and merging gated on Ivan's OK. The round-1 `User override` role bullet was kept verbatim.
- [global/scripts/test_soulgen.py](file:///private/tmp/pw-046/global/scripts/test_soulgen.py#L196-L209): Extended `test_orca_chat_target_and_first_line` to assert the new clarifying sentence is present in the rendered `chat` SOUL alongside the existing `User override` and exact-bullet checks.

### Verification

1. `rtk bypass python3 -m pytest global/scripts/test_soulgen.py -q`
```text
.........                                                                [100%]
9 passed in 0.23s
```

2. `python3 global/scripts/soulgen.py --platform orca --out-dir /tmp/soulgen-override-r2 && python3 global/scripts/soulgen.py --platform orca --check --out-dir /tmp/soulgen-override-r2`
```text
WROTE: /tmp/soulgen-override-r2/orca/product/SOUL.md
WROTE: /tmp/soulgen-override-r2/orca/ux/SOUL.md
WROTE: /tmp/soulgen-override-r2/orca/ui/SOUL.md
WROTE: /tmp/soulgen-override-r2/orca/dev/SOUL.md
WROTE: /tmp/soulgen-override-r2/orca/to-do/SOUL.md
WROTE: /tmp/soulgen-override-r2/orca/chat/SOUL.md
OK: /tmp/soulgen-override-r2/orca/product/SOUL.md
OK: /tmp/soulgen-override-r2/orca/ux/SOUL.md
OK: /tmp/soulgen-override-r2/orca/ui/SOUL.md
OK: /tmp/soulgen-override-r2/orca/dev/SOUL.md
OK: /tmp/soulgen-override-r2/orca/to-do/SOUL.md
OK: /tmp/soulgen-override-r2/orca/chat/SOUL.md
```

3. `grep -n -E "User override|supersedes|still need Ivan" /tmp/soulgen-override-r2/orca/chat/SOUL.md`
```text
8:Task Router: applies only to build/change/design/research/fix requests; questions, status and chat get a normal answer, no pipeline. Decide the role (Product, UX, UI, or Dev), say the choice in one line, then load ~/code/product-workspace/global/skills/multi-model-pipeline/SKILL.md and run that section; run every step through `delegate` (never in-place); pre-flight and go per Standing Rule #11; stop at every gate. The User override below supersedes the no-direct-edit, delegate-only, and pre-flight-and-go rules in this file (including the Orchestrator scope line and Never rules) for that task only so you can do it yourself, except deleting data, uninstalling, restarting a gateway, pushing, releasing, and merging still need Ivan's OK.
11:- User override: if Ivan says "don't delegate", "fix it yourself" or similar, do that task yourself with no pre-flight, go or delegate (useful when this chat runs a strong model like Claude or agy). It applies to that task only; still write the task log entry, and merges still need his OK.
```

4. `git diff --stat`
```text
 docs/logs/PIPE-046.md          | 17 +++++++++++++++++
 global/bots/souls.json         |  3 ++-
 global/scripts/test_soulgen.py | 15 +++++++++++++++
 3 files changed, 34 insertions(+), 1 deletion(-)
```
(`docs/logs/PIPE-046.md` had prior uncommitted pipeline log entries; only `global/bots/souls.json` and `global/scripts/test_soulgen.py` were edited in this step.)

### Open / Skipped
- Live `~/.config/opencode/AGENTS.md` was not written, and nothing was committed or pushed.
- Skipped the two `[FOLLOW-UP]` items from `2026-12-05-claude-10.md` and live model-behavior testing; risk is that a model could still misread the trigger if phrased loosely until follow-ups are addressed.
