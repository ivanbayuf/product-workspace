## Files Changed

- [souls.json](file:///private/tmp/pw-046/global/bots/souls.json#L84-L87) — Updated `orca` `chat` `pipeline_intro` so the User override clarifying sentence explicitly supersedes rules here (including the Orchestrator scope line and Never rules), in `SKILL.md` (Standing Rules #9 and #11, §8), in `app-AGENTS.md`, and in any repo `AGENTS.md`, while keeping the `User override` role bullet verbatim and the approval list intact.
- [test_soulgen.py](file:///private/tmp/pw-046/global/scripts/test_soulgen.py#L196-L212) — Updated `test_orca_chat_target_and_first_line` to assert the revised clarifying sentence in the rendered `orca` `chat` SOUL alongside the verbatim `User override` bullet and existing checks.

## Verification

1. `rtk bypass python3 -m pytest global/scripts/test_soulgen.py -q`
```text
.........                                                                [100%]
9 passed in 0.24s
```

2. `python3 global/scripts/soulgen.py --platform orca --out-dir /tmp/soulgen-override-r3 && python3 global/scripts/soulgen.py --platform orca --check --out-dir /tmp/soulgen-override-r3`
```text
WROTE: /tmp/soulgen-override-r3/orca/product/SOUL.md
WROTE: /tmp/soulgen-override-r3/orca/ux/SOUL.md
WROTE: /tmp/soulgen-override-r3/orca/ui/SOUL.md
WROTE: /tmp/soulgen-override-r3/orca/dev/SOUL.md
WROTE: /tmp/soulgen-override-r3/orca/to-do/SOUL.md
WROTE: /tmp/soulgen-override-r3/orca/chat/SOUL.md
OK: /tmp/soulgen-override-r3/orca/product/SOUL.md
OK: /tmp/soulgen-override-r3/orca/ux/SOUL.md
OK: /tmp/soulgen-override-r3/orca/ui/SOUL.md
OK: /tmp/soulgen-override-r3/orca/dev/SOUL.md
OK: /tmp/soulgen-override-r3/orca/to-do/SOUL.md
OK: /tmp/soulgen-override-r3/orca/chat/SOUL.md
```

3. `grep -n -E "User override|supersedes|still need Ivan" /tmp/soulgen-override-r3/orca/chat/SOUL.md`
```text
8:Task Router: applies only to build/change/design/research/fix requests; questions, status and chat get a normal answer, no pipeline. Decide the role (Product, UX, UI, or Dev), say the choice in one line, then load ~/code/product-workspace/global/skills/multi-model-pipeline/SKILL.md and run that section; run every step through `delegate` (never in-place); pre-flight and go per Standing Rule #11; stop at every gate. The User override below supersedes the no-direct-edit, delegate-only, and pre-flight-and-go rules here (including the Orchestrator scope line and Never rules), in `SKILL.md` (Standing Rules #9 and #11, §8), in `app-AGENTS.md`, and in any repo `AGENTS.md` for that task only so you can do it yourself, except deleting data, uninstalling, restarting a gateway, pushing, releasing, and merging still need Ivan's OK.
11:- User override: if Ivan says "don't delegate", "fix it yourself" or similar, do that task yourself with no pre-flight, go or delegate (useful when this chat runs a strong model like Claude or agy). It applies to that task only; still write the task log entry, and merges still need his OK.
```

4. `git diff --stat`
```text
 docs/logs/PIPE-046.md          | 34 ++++++++++++++++++++++++++++++++++
 global/bots/souls.json         |  3 ++-
 global/scripts/test_soulgen.py | 17 +++++++++++++++++
 3 files changed, 53 insertions(+), 1 deletion(-)
```

## Left Open

- Round-2 `[FOLLOW-UP]` item (sentence readability around `do it yourself, except ... still need Ivan's OK`) was intentionally left untouched per instructions.
- Live `~/.config/opencode/AGENTS.md` was not written; changes remain uncommitted in `/private/tmp/pw-046`.

Skipped: live model behavior check and writing `~/.config/opencode/AGENTS.md`. Risk: live model adherence to the override across repos is inferred from the prompt text, not empirically tested.
