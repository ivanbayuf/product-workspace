## Files Changed

- [global/bots/soul-template.md](file:///private/tmp/pw-046/global/bots/soul-template.md#L6-L8) — Added one shared precedence and approval-safeguard line immediately after `- {{scope_line}}` so every rendered pipeline SOUL (Orca and Hermes, excluding non-pipeline To-Do SOULs) states that the `User override` supersedes no-direct-edit, delegate-only, and pre-flight rules in the SOUL, `SKILL.md` (Standing Rules #9 and #11, §8), `app-AGENTS.md`, and repo `AGENTS.md` for that one task only, while keeping deleting data, uninstalling, restarting a gateway, pushing, releasing, and merging behind Ivan's OK.
- [global/scripts/test_soulgen.py](file:///private/tmp/pw-046/global/scripts/test_soulgen.py#L108-L129) — Asserted that the precedence/approval line appears once in every rendered pipeline SOUL across `orca` and `hermes` and does not appear in non-pipeline To-Do SOULs.
- [global/standards/app-AGENTS.md](file:///private/tmp/pw-046/global/standards/app-AGENTS.md#L44) and [global/bots/souls.json](file:///private/tmp/pw-046/global/bots/souls.json#L80-L92) — Unchanged in round 2; retain round-1 edits (canonical `Orchestrator scope:` ending verbatim with the user's `User override:` sentence, chat-only override bullet/sentence removed, `first_line`/`second_line` untouched).

## Verification

- `rtk bypass python3 -m pytest global/scripts/test_soulgen.py -q`
  > .........                                                                [100%]
  > 9 passed in 0.24s

- `python3 global/scripts/soulgen.py --platform orca --out-dir /tmp/soulgen-canon-r2` and `python3 global/scripts/soulgen.py --platform orca --check --out-dir /tmp/soulgen-canon-r2`
  > WROTE: /tmp/soulgen-canon-r2/orca/product/SOUL.md
  > WROTE: /tmp/soulgen-canon-r2/orca/ux/SOUL.md
  > WROTE: /tmp/soulgen-canon-r2/orca/ui/SOUL.md
  > WROTE: /tmp/soulgen-canon-r2/orca/dev/SOUL.md
  > WROTE: /tmp/soulgen-canon-r2/orca/to-do/SOUL.md
  > WROTE: /tmp/soulgen-canon-r2/orca/chat/SOUL.md
  > OK: /tmp/soulgen-canon-r2/orca/product/SOUL.md
  > OK: /tmp/soulgen-canon-r2/orca/ux/SOUL.md
  > OK: /tmp/soulgen-canon-r2/orca/ui/SOUL.md
  > OK: /tmp/soulgen-canon-r2/orca/dev/SOUL.md
  > OK: /tmp/soulgen-canon-r2/orca/to-do/SOUL.md
  > OK: /tmp/soulgen-canon-r2/orca/chat/SOUL.md

- `python3 global/scripts/soulgen.py --platform hermes --out-dir /tmp/soulgen-canon-hermes-r2` and `python3 global/scripts/soulgen.py --platform hermes --check --out-dir /tmp/soulgen-canon-hermes-r2`
  > WROTE: /tmp/soulgen-canon-hermes-r2/hermes/default/SOUL.md
  > WROTE: /tmp/soulgen-canon-hermes-r2/hermes/general/SOUL.md
  > WROTE: /tmp/soulgen-canon-hermes-r2/hermes/portfolio/SOUL.md
  > WROTE: /tmp/soulgen-canon-hermes-r2/hermes/dadjoke/SOUL.md
  > WROTE: /tmp/soulgen-canon-hermes-r2/hermes/heartbreak/SOUL.md
  > WROTE: /tmp/soulgen-canon-hermes-r2/hermes/ielts/SOUL.md
  > WROTE: /tmp/soulgen-canon-hermes-r2/hermes/meeting-transcriber/SOUL.md
  > WROTE: /tmp/soulgen-canon-hermes-r2/hermes/todo/SOUL.md
  > OK: /tmp/soulgen-canon-hermes-r2/hermes/default/SOUL.md
  > OK: /tmp/soulgen-canon-hermes-r2/hermes/general/SOUL.md
  > OK: /tmp/soulgen-canon-hermes-r2/hermes/portfolio/SOUL.md
  > OK: /tmp/soulgen-canon-hermes-r2/hermes/dadjoke/SOUL.md
  > OK: /tmp/soulgen-canon-hermes-r2/hermes/heartbreak/SOUL.md
  > OK: /tmp/soulgen-canon-hermes-r2/hermes/ielts/SOUL.md
  > OK: /tmp/soulgen-canon-hermes-r2/hermes/meeting-transcriber/SOUL.md
  > OK: /tmp/soulgen-canon-hermes-r2/hermes/todo/SOUL.md

- `grep -rl "User override" /tmp/soulgen-canon-r2 /tmp/soulgen-canon-hermes-r2`
  > /tmp/soulgen-canon-r2/orca/ui/SOUL.md
  > /tmp/soulgen-canon-r2/orca/chat/SOUL.md
  > /tmp/soulgen-canon-r2/orca/product/SOUL.md
  > /tmp/soulgen-canon-r2/orca/ux/SOUL.md
  > /tmp/soulgen-canon-r2/orca/dev/SOUL.md
  > /tmp/soulgen-canon-hermes-r2/hermes/general/SOUL.md
  > /tmp/soulgen-canon-hermes-r2/hermes/default/SOUL.md
  > /tmp/soulgen-canon-hermes-r2/hermes/heartbreak/SOUL.md
  > /tmp/soulgen-canon-hermes-r2/hermes/portfolio/SOUL.md
  > /tmp/soulgen-canon-hermes-r2/hermes/meeting-transcriber/SOUL.md
  > /tmp/soulgen-canon-hermes-r2/hermes/dadjoke/SOUL.md
  > /tmp/soulgen-canon-hermes-r2/hermes/ielts/SOUL.md

- `grep -rL "User override" /tmp/soulgen-canon-r2 /tmp/soulgen-canon-hermes-r2` (only the two To-Do SOULs omit it)
  > /tmp/soulgen-canon-r2/orca/to-do/SOUL.md
  > /tmp/soulgen-canon-hermes-r2/hermes/todo/SOUL.md

- `grep -n "takes precedence" /tmp/soulgen-canon-r2/orca/chat/SOUL.md`
  > 10:- The User override in the scope line above takes precedence over the no-direct-edit, delegate-only and pre-flight rules in this file, in `SKILL.md` (Standing Rules #9 and #11, §8), in `app-AGENTS.md`, and in any repo `AGENTS.md`, for that one task only; deleting data, uninstalling, restarting a gateway, pushing, releasing and merging still need Ivan's OK.

- `git diff --stat`
  >  docs/logs/PIPE-046.md          | 17 +++++++++++++++++
  >  global/bots/soul-template.md   |  1 +
  >  global/bots/souls.json         |  3 +--
  >  global/scripts/test_soulgen.py | 37 +++++++++++++++++++++----------------
  >  global/standards/app-AGENTS.md |  2 +-
  >  5 files changed, 41 insertions(+), 19 deletions(-)

## Open Items

- Follow-up items #3 and #4 from [2026-12-05-claude-13.md](file:///private/tmp/pw-046/docs/dev/critiques/2026-12-05-claude-13.md#L22-L31) were intentionally skipped per instructions, and changes remain uncommitted in the worktree (`docs/logs/PIPE-046.md` already had prior entries from earlier rounds).
- Skipped writing live `~/.orca/bots`, `~/.hermes`, or `~/.config/opencode/AGENTS.md` and skipped other repo tests; risk is that live bot files stay on the prior generation until `soulgen.py` is run post-merge from `main`.
