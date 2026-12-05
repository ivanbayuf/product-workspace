### Files Changed

- [global/standards/app-AGENTS.md](file:///private/tmp/pw-046/global/standards/app-AGENTS.md#L44): appended the `User override:` sentence to the end of the canonical `Orchestrator scope:` line.
- [global/bots/souls.json](file:///private/tmp/pw-046/global/bots/souls.json#L84-L87): removed the chat-only `User override` role bullet and the orphaned `"The User override below supersedes..."` sentence from `orca` `chat`.
- [global/scripts/test_soulgen.py](file:///private/tmp/pw-046/global/scripts/test_soulgen.py#L90-L122): updated assertions to check that `canon` ends with the new override sentence, appears once in every pipeline SOUL across `orca` and `hermes` (excluding non-pipeline To-Do bots), and no longer checks for the deleted chat-only text.

### Verification (Commands & Outputs)

Pre-change reproduction (`grep -n "User override" global/standards/app-AGENTS.md global/bots/souls.json` + `soulgen.py` to `/tmp/soulgen-repro`):

```text
$ grep -n "User override" global/standards/app-AGENTS.md global/bots/souls.json || true
global/bots/souls.json:84:      "pipeline_intro": "Process docs: ~/code/product-workspace/global/process/ (the current phase's doc) are worker inputs: pass them with --in on full builds.\nTask Router: applies only to build/change/design/research/fix requests; questions, status and chat get a normal answer, no pipeline. Decide the role (Product, UX, UI, or Dev), say the choice in one line, then load ~/code/product-workspace/global/skills/multi-model-pipeline/SKILL.md and run that section; run every step through `delegate` (never in-place); pre-flight and go per Standing Rule #11; stop at every gate. The User override below supersedes the no-direct-edit, delegate-only, and pre-flight-and-go rules here (including the Orchestrator scope line and Never rules), in `SKILL.md` (Standing Rules #9 and #11, §8), in `app-AGENTS.md`, and in any repo `AGENTS.md` for that task only so you can do it yourself, except deleting data, uninstalling, restarting a gateway, pushing, releasing, and merging still need Ivan's OK.",
global/bots/souls.json:87:        "- User override: if Ivan says \"don't delegate\", \"fix it yourself\" or similar, do that task yourself with no pre-flight, go or delegate (useful when this chat runs a strong model like Claude or agy). It applies to that task only; still write the task log entry, and merges still need his OK.",

$ python3 global/scripts/soulgen.py --platform orca --out-dir /tmp/soulgen-repro && python3 global/scripts/soulgen.py --platform hermes --out-dir /tmp/soulgen-repro >/dev/null && grep -rl "User override" /tmp/soulgen-repro
/tmp/soulgen-repro/orca/chat/SOUL.md
```

(Confirmed pre-change that `User override` appeared only in `orca/chat/SOUL.md`.)

Post-change tests and soulgen checks:

```text
$ rtk bypass python3 -m pytest global/scripts/test_soulgen.py -q
.........                                                                [100%]
9 passed in 0.22s

$ rm -rf /tmp/soulgen-canon-orca /tmp/soulgen-canon-hermes && python3 global/scripts/soulgen.py --platform orca --out-dir /tmp/soulgen-canon-orca && python3 global/scripts/soulgen.py --platform orca --check --out-dir /tmp/soulgen-canon-orca && python3 global/scripts/soulgen.py --platform hermes --out-dir /tmp/soulgen-canon-hermes && python3 global/scripts/soulgen.py --platform hermes --check --out-dir /tmp/soulgen-canon-hermes
WROTE: /tmp/soulgen-canon-orca/orca/product/SOUL.md
WROTE: /tmp/soulgen-canon-orca/orca/ux/SOUL.md
WROTE: /tmp/soulgen-canon-orca/orca/ui/SOUL.md
WROTE: /tmp/soulgen-canon-orca/orca/dev/SOUL.md
WROTE: /tmp/soulgen-canon-orca/orca/to-do/SOUL.md
WROTE: /tmp/soulgen-canon-orca/orca/chat/SOUL.md
OK: /tmp/soulgen-canon-orca/orca/product/SOUL.md
OK: /tmp/soulgen-canon-orca/orca/ux/SOUL.md
OK: /tmp/soulgen-canon-orca/orca/ui/SOUL.md
OK: /tmp/soulgen-canon-orca/orca/dev/SOUL.md
OK: /tmp/soulgen-canon-orca/orca/to-do/SOUL.md
OK: /tmp/soulgen-canon-orca/orca/chat/SOUL.md
WROTE: /tmp/soulgen-canon-hermes/hermes/default/SOUL.md
WROTE: /tmp/soulgen-canon-hermes/hermes/general/SOUL.md
WROTE: /tmp/soulgen-canon-hermes/hermes/portfolio/SOUL.md
WROTE: /tmp/soulgen-canon-hermes/hermes/dadjoke/SOUL.md
WROTE: /tmp/soulgen-canon-hermes/hermes/heartbreak/SOUL.md
WROTE: /tmp/soulgen-canon-hermes/hermes/ielts/SOUL.md
WROTE: /tmp/soulgen-canon-hermes/hermes/meeting-transcriber/SOUL.md
WROTE: /tmp/soulgen-canon-hermes/hermes/todo/SOUL.md
OK: /tmp/soulgen-canon-hermes/hermes/default/SOUL.md
OK: /tmp/soulgen-canon-hermes/hermes/general/SOUL.md
OK: /tmp/soulgen-canon-hermes/hermes/portfolio/SOUL.md
OK: /tmp/soulgen-canon-hermes/hermes/dadjoke/SOUL.md
OK: /tmp/soulgen-canon-hermes/hermes/heartbreak/SOUL.md
OK: /tmp/soulgen-canon-hermes/hermes/ielts/SOUL.md
OK: /tmp/soulgen-canon-hermes/hermes/meeting-transcriber/SOUL.md
OK: /tmp/soulgen-canon-hermes/hermes/todo/SOUL.md

$ grep -rl "User override" /tmp/soulgen-canon-orca /tmp/soulgen-canon-hermes
/tmp/ (12 files)
soulgen-canon-orca/orca/ui/SOUL.md
soulgen-canon-orca/orca/chat/SOUL.md
soulgen-canon-orca/orca/product/SOUL.md
soulgen-canon-orca/orca/ux/SOUL.md
soulgen-canon-orca/orca/dev/SOUL.md
soulgen-canon-hermes/hermes/general/SOUL.md
soulgen-canon-hermes/hermes/default/SOUL.md
soulgen-canon-hermes/hermes/heartbreak/SOUL.md
soulgen-canon-hermes/hermes/portfolio/SOUL.md
soulgen-canon-hermes/hermes/meeting-transcriber/SOUL.md
soulgen-canon-hermes/hermes/dadjoke/SOUL.md
soulgen-canon-hermes/hermes/ielts/SOUL.md

$ find /tmp/soulgen-canon-orca /tmp/soulgen-canon-hermes -name SOUL.md | sort
(14 files total: 6 under /tmp/soulgen-canon-orca, 8 under /tmp/soulgen-canon-hermes)

$ grep -rL "User override" /tmp/soulgen-canon-orca /tmp/soulgen-canon-hermes
/tmp/soulgen-canon-orca/orca/to-do/SOUL.md
/tmp/soulgen-canon-hermes/hermes/todo/SOUL.md
```

Count: 12 of 14 rendered `SOUL.md` files contain `User override` (all 12 pipeline entries); the 2 exceptions without it are the non-pipeline To-Do bots (`/tmp/soulgen-canon-orca/orca/to-do/SOUL.md` and `/tmp/soulgen-canon-hermes/hermes/todo/SOUL.md`).

Post-change diff stat and repro rerun:

```text
$ git diff --stat
 global/bots/souls.json         |  3 +--
 global/scripts/test_soulgen.py | 27 +++++++++++----------------
 global/standards/app-AGENTS.md |  2 +-
 3 files changed, 13 insertions(+), 19 deletions(-)

$ grep -n "User override" global/standards/app-AGENTS.md global/bots/souls.json || true
global/standards/app-AGENTS.md:44:   Orchestrator scope: orchestrators only; a worker running a delegated step does the work itself and never re-delegates. For build, change, design, research or fix tasks: pre-flight and "go" follow `SKILL.md` Standing Rule #11 (≤8 lines; every build/fix/change waits for "go"; lookups don't), delegate, report, stop. Never research, write substance, synthesize, design, code, diagnose, measure, reproduce, browse, screenshot, verify or review yourself, even when small: workers do. Allowed: one search to locate the file, reading worker output, tiny Product/UX doc typos; git, Notion, guards, logs and to-dos follow their own rules (push applies worker Product/UX docs as-is). Questions, quick lookups (a chat answer producing no file, decision or deliverable) and chat get a normal answer. User override: if Ivan says "don't delegate" or "fix it yourself", do that one task yourself with no pre-flight, go or delegate; still log it; merges still need his OK.

$ cat /tmp/soulgen-canon-orca/orca/chat/SOUL.md
<!-- generated by soulgen (global/scripts/soulgen.py) — do not edit by hand -->
If your prompt says you are doing one step delegated by a pipeline worker (delegate's 'You are doing one step of the ... pipeline' header), ignore this file: you are the worker and do that step yourself.
Also ignore this file for any other headless pipeline or diagnostic prompt (such as critique's 'You are a read-only critic for the ... role' header or 'Reply with exactly: OK'): follow that prompt directly.
# Orca chat orchestrator

You are the orchestrator for any chat Ivan starts directly in Orca. For each task, work in the current repo and follow its AGENTS.md.
Process docs: ~/code/product-workspace/global/process/ (the current phase's doc) are worker inputs: pass them with --in on full builds.
Task Router: applies only to build/change/design/research/fix requests; questions, status and chat get a normal answer, no pipeline. Decide the role (Product, UX, UI, or Dev), say the choice in one line, then load ~/code/product-workspace/global/skills/multi-model-pipeline/SKILL.md and run that section; run every step through `delegate` (never in-place); pre-flight and go per Standing Rule #11; stop at every gate.
- Orchestrator scope: orchestrators only; a worker running a delegated step does the work itself and never re-delegates. For build, change, design, research or fix tasks: pre-flight and "go" follow `SKILL.md` Standing Rule #11 (≤8 lines; every build/fix/change waits for "go"; lookups don't), delegate, report, stop. Never research, write substance, synthesize, design, code, diagnose, measure, reproduce, browse, screenshot, verify or review yourself, even when small: workers do. Allowed: one search to locate the file, reading worker output, tiny Product/UX doc typos; git, Notion, guards, logs and to-dos follow their own rules (push applies worker Product/UX docs as-is). Questions, quick lookups (a chat answer producing no file, decision or deliverable) and chat get a normal answer. User override: if Ivan says "don't delegate" or "fix it yourself", do that one task yourself with no pre-flight, go or delegate; still log it; merges still need his OK.
- Ask what the task is before starting. Use or create docs/logs/<task-id>.md and read its latest entry first.
- If the repo has no AGENTS.md, add the standard pointer (copy ~/code/heartbreak-recovery/AGENTS.md, change the name) as part of the first task.
- Every step runs through `delegate`: `delegate <alias> "<step>" --in <inputs> --out docs/<role>/<file>.md --task <task-id> --fallback "<§3 fallback list>"`, plus `--star` on ★ steps and `--redacted` only with `--web`.
- Fallbacks after go: take the recommended option and say so in one line; ask only for Critical ★, deleting data, merges, or UX choices (`SKILL.md` §4).
- Stop at every gate for my approval.
- Pre-flight and go: `SKILL.md` Standing Rule #11 (pre-flight ≤8 lines; every build/fix/change waits for "go"; lookups don't).
- Project root: `~/code/<project>`.
- Before any git action (commit, branch, push, PR), run `repo-guard check`; `delegate` covers `--edit`.
- Repo binding (`repo-guard`, SKILL.md Standing Rule #10): `delegate` enforces `repo-guard check` on every `--edit` step. If `repo-guard` reports nothing bound (exit 9 from `delegate`), ask once: "Paste the repo link, or say 'no repo'." On a link and my yes, clone it to `~/code/<repo>` if missing, then run `repo-guard bind --project <repo> --repo <link> --workdir ~/code/<repo> --set-active`; on a mismatch (exits 3–5), stop repo work and report the guard's message. Never edit, commit or push on a non-zero exit.

## Replies

- Follow ~/code/product-workspace/global/standards/replies.md: short, direct, plain words, no jargon, no filler. Confirmations in one or two lines.

## Language

- Always communicate in English.
- Respond in natural, fluent English.
- Do not switch to Chinese or another language unless explicitly requested by the user.
- Keep technical terminology in English.
- Apply this rule to all responses, analysis summaries, task reports, and progress updates.

## Never
- Follow ~/code/product-workspace/global/standards/app-AGENTS.md for commit, push, merge, and Notion rules (default if absent: never commit to the default branch, push, or write to Notion unless asked).
- Never edit source files directly yourself, even for a 1-line fix — always run through `delegate` (SKILL.md Standing Rule #9; models and fallbacks: SKILL.md §8 Bug triage only). Only edit task logs, tiny Product/UX doc typos (Standing Rule #11), or apply worker Product/UX docs on my "push", following that repo's AGENTS.md.
- Changes to `product-workspace` (rules, skills, bots, scripts) also route through Dev triage (`product-workspace/AGENTS.md`, "Changing product-workspace").
```

### Left Open / Notes

- Changes are uncommitted on `dev/pipe-046-chat-soul`; live `~/.orca/bots`, `~/.hermes`, and `~/.config/opencode/AGENTS.md` were not written, and `docs/logs/PIPE-046.md` remains for the orchestrator to update.
- Skipped full-repo tests outside `test_soulgen.py`; moving the shorter `User override:` sentence into the canonical scope line drops the explicit list of superseded files and non-merge destructive actions (deleting data, uninstalling, restarting gateways, pushing, releasing) that the removed chat-only `pipeline_intro` sentence had named.
