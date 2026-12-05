## Files changed

- [SKILL.md](file:///private/tmp/pipe-047/global/skills/multi-model-pipeline/SKILL.md) — restored verbatim original wording from [.orig-SKILL.md](file:///private/tmp/pipe-047/.orig-SKILL.md) for the 8 SKILL.md `[BLOCKING]` rules (#40, #56, #78, #97, #115, #143, #165, #174) while leaving the authorized §4/§5 deletions and `[FOLLOW-UP]` items untouched.
- [bug-fix-pipeline.md](file:///private/tmp/pipe-047/global/skills/multi-model-pipeline/references/bug-fix-pipeline.md) — restored the four verbatim Stage 2 bullets from [.orig-bugfix.md](file:///private/tmp/pipe-047/.orig-bugfix.md) for `[BLOCKING]` rule #181.

Only the 9 listed rules in [.pipe-047-fix-spec.md](file:///private/tmp/pipe-047/.pipe-047-fix-spec.md) changed relative to the pre-fix state, and the protected files ([app-AGENTS.md](file:///private/tmp/pipe-047/global/standards/app-AGENTS.md) and [souls.json](file:///private/tmp/pipe-047/global/bots/souls.json)) remain untouched.

## Restored rules

1. **Review #40 (`SKILL.md` L78, Product rules):** `- Fix small factual typos in docs yourself (a wrong date, name, number, link or spelling; Standing Rule #11 exception); put product decisions under "Open decisions" with options.`
2. **Review #56 (`SKILL.md` L98, UX rules):** `- Fix small factual typos in docs yourself (a wrong date, name, number, link or spelling; Standing Rule #11 exception); put product questions under "Open decisions" with options.`
3. **Review #78 (`SKILL.md` L130, Dev rules):** `- Failing tests: delegate to the model §3 Dev assigns for the fix loop (\`delegate <alias> "Fix: <failure>" --in <log> --out docs/dev/<task-id>-fix.md --task <task-id> --edit --fallback "<§3 fallback list>"\`; for UI bug fixes, use §8 UI bug triage rules instead; \`claude\` is the last fallback and the switch is reported in one line).`
4. **Review #97 (`SKILL.md` L156, §5 Parking and resume):** `- Resume uses the same prompt format. No separate interactive mode. On resume, compare input fingerprints, warn and offer rerun if any changed, and never rerun from scratch silently.`
5. **Review #115 (`SKILL.md` L176, §6 Standing Rule #11):** `- After "go", never ask pipeline questions. Take the recommended option yourself and say so in one line: a review that did not run → rerun once with the next reviewer; Minor \`glm-flash\` fails twice → \`agy-med\`; round limit → escalate one tier. Ask only for Critical ★, deleting data, merges, or UX choices (or when no allowed model remains).`
6. **Review #143 (`SKILL.md` L221, §8 Run types):** `- Touch-up: run owning step only, PROPOSE the downstream steps that use its output (do not run until user says so).`
7. **Review #165 (`SKILL.md` L257, §8 Verification):** `- Doc/rule-only: \`git diff --stat\` (targets only) + a \`grep\` check or quoted lines showing the new rule text, with no duplicate copies.`
8. **Review #174 (`SKILL.md` L290, §8 Dry runs):** `- Record every mismatch as one line in \`.pipeline/observations.jsonl\`: \`{expected, happened, classification}\` — classification is \`code bug in pipeline-log.py\`, \`skill-following issue\`, or \`to classify after run\`. Do NOT patch code or SKILL.md mid-run, even when the bug is obvious; fixing during the run destroys the evidence the user asked for.`
9. **Review #181 (`references/bug-fix-pipeline.md` L19–22, Stage 2):**
   - `- Minor: the worker reads the code path and states the cause. No browser.`
   - `- Medium and above: the worker runs the project's E2E or probe command, or the narrowest script that shows the failure, and records the failing output.`
   - `- Doc/rule-only or \`product-workspace\` script/bot changes: follow the reproduction and verification rules in \`SKILL.md §8 'Verification'\`.`
   - `- If it does not reproduce: the worker stops without editing and reports the evidence. The orchestrator relays it in the §4 park format: (1) fix from the report as described, (2) ask for more repro detail, (3) close as not reproducible.`

## Verification

- **Word counts (`rtk bypass wc -w global/skills/multi-model-pipeline/SKILL.md global/skills/multi-model-pipeline/references/bug-fix-pipeline.md`):**
  - `4466 global/skills/multi-model-pipeline/SKILL.md`
  - `726 global/skills/multi-model-pipeline/references/bug-fix-pipeline.md`
  - `5192 total`
- **`git diff --stat`:**
  - `docs/dev/PIPE-047-rules.md | 194 ++++++++++`
  - `docs/logs/PIPE-047.md | 28 ++`
  - `global/skills/multi-model-pipeline/SKILL.md | 412 +++++++++------------`
  - `global/skills/multi-model-pipeline/references/bug-fix-pipeline.md | 83 ++---`
  - `global/skills/multi-model-pipeline/references/commands.md | 18 +`
  - `global/skills/multi-model-pipeline/references/run-log.md | 3 +`
  - `6 files changed, 440 insertions(+), 298 deletions(-)`
- **`python3 global/scripts/soulgen.py --platform orca --check`:** exited 0 with `OK:` for `/Users/ivanbayu/.orca/bots/product/SOUL.md`, `ux/SOUL.md`, `ui/SOUL.md`, `dev/SOUL.md`, `to-do/SOUL.md`, and `/Users/ivanbayu/.config/opencode/AGENTS.md`.
- **`python3 -m pytest global/scripts -q`:** direct invocation failed in the `rtk` wrapper (`rtk: Failed to run pytest: Failed to spawn process: No such file or directory (os error 2)`); re-ran with `rtk bypass python3 -m pytest global/scripts -q` → `62 passed in 5.46s`.
- **Protected files & rule grep:** `rtk bypass git status --short global/standards/app-AGENTS.md global/bots/souls.json` and `git diff` returned empty (`PROTECTED_OK`); `grep -nE` confirmed each of the 9 restored rules appears at its expected line with no duplicates.

## Left open

- Review round 2 re-critique, regenerating `.pipeline/pending/PIPE-047.diff`, and the 10-scenario behavior equivalence test were not run (outside this fix step).
- All `[FOLLOW-UP]` items in [PIPE-047-review.md](file:///private/tmp/pipe-047/docs/dev/PIPE-047-review.md) and the explicitly authorized §4/§5 deletions remain out of scope and unchanged; nothing was committed or pushed.
