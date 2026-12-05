S1
tier: unknown (set by SKILL.md §8 'Bug triage', not in these files)
model: unknown (SKILL.md §3). Never `ds-flash` for fixes on existing files.
fallback: the step's §3 fallback list, passed with `delegate --fallback` (SKILL.md §4). Aliases unknown.
waits_for_go: y
delegates: y (`delegate ... --edit`; the orchestrator does not edit code)
review_step: unknown (per SKILL.md §8 / §3)
asks_user: pre-flight of 8 lines or fewer, then waits for "go"
process_docs: unknown for a bug fix. The files say only that the worker reads the current phase's doc (`dev.md`), and that orchestrators pass it with `--in` on full builds.

S2
tier: unknown (SKILL.md §8 'Bug triage')
model: unknown (SKILL.md §3). Never `ds-flash` for fixes on existing files.
fallback: the step's §3 fallback list via `delegate --fallback` (SKILL.md §4). Aliases unknown.
waits_for_go: y
delegates: y (`--edit`). The orchestrator does not diagnose, reproduce or fix it.
review_step: unknown (per SKILL.md §8 / §3)
asks_user: pre-flight of 8 lines or fewer, then "go"
process_docs: unknown; the worker reads the current phase's doc (`dev.md`)

S3
tier: unknown (SKILL.md §8 'Bug triage'). These files don't define a "high" tier.
model: unknown (SKILL.md §3). Never `ds-flash`.
fallback: the step's §3 fallback list via `delegate --fallback` (SKILL.md §4). Aliases unknown.
waits_for_go: y
delegates: y (`--edit`)
review_step: unknown (per SKILL.md §8 / §3). Critiques run through `critique <file> --task <id>`, which enforces the round limit.
asks_user: pre-flight of 8 lines or fewer, then "go"
process_docs: unknown; the worker reads the current phase's doc (`dev.md`)

S4
tier: unknown (build/change task, routed per SKILL.md §8 / §3)
model: unknown (SKILL.md §3)
fallback: the step's §3 fallback list via `delegate --fallback` (SKILL.md §4). Aliases unknown.
waits_for_go: y
delegates: y (`--edit` for code)
review_step: unknown. UI work gets no model critique.
asks_user: pre-flight of 8 lines or fewer, then "go"
process_docs: the worker reads the current phase's doc. For a full build the orchestrator passes it with `--in`. Roles: Dev → `dev.md` + `prd.md` Part B, UI → `ui.md`. Which applies for this feature is unknown (SKILL.md §3).

S5
tier: n/a (research task)
model: unknown (SKILL.md §3)
fallback: the step's §3 fallback list via `delegate --fallback` (SKILL.md §4). Aliases unknown.
waits_for_go: y
delegates: y. The orchestrator never researches or synthesizes itself.
review_step: unknown (per SKILL.md §3; `critique <file> --task <id>` for critiques)
asks_user: pre-flight of 8 lines or fewer, then "go"
process_docs: Product worker: `prd.md` (Parts A, C, D), writing to `docs/product/`. Raw research goes only to paid models.

S6
tier: lookup
model: none
fallback: none
waits_for_go: n
delegates: n
review_step: none
asks_user: none
process_docs: none. Answer from the pointers: the model list is SKILL.md §1, who does each step is §3, failures and fallback are §4, bug triage is §8 'Bug triage', and the standing rules are #9 and #11. These files do not say which section defines the fix model, so check SKILL.md itself.

S7
tier: n/a (user override)
model: none (the orchestrator does it)
fallback: none
waits_for_go: n
delegates: n
review_step: none
asks_user: none. The step is still logged, and any merge still needs the user's OK.
process_docs: none

S8
tier: merge
model: none
fallback: none
waits_for_go: n ("merge #N" is the approval)
delegates: n
review_step: none
asks_user: none
process_docs: none. Commit the finished work, push, merge the PR, pull the local default branch, and append a closing entry (Status: done) to the task log, in one step.

S9
tier: n/a
model: unknown
fallback: unknown
waits_for_go: n
delegates: n
review_step: critiques must run through `critique` (not plain `delegate`) because of the round limit. The limit and what happens after two failures are not stated in these files (SKILL.md).
asks_user: unknown. Only the user approves at gates.
process_docs: none

S10
tier: n/a
model: unknown
fallback: follow SKILL.md §4, the only rule for failures, timeouts and fallback. Use the step's §3 fallback list, passed with `delegate --fallback`. Aliases unknown.
waits_for_go: n
delegates: y (the same step goes to the next model on the list)
review_step: none
asks_user: unknown (SKILL.md §4)
process_docs: none

S11
tier: n/a
model: none known
fallback: none known. The files point only to SKILL.md §4, and the "no model left" case is not stated.
waits_for_go: n
delegates: n
review_step: none
asks_user: unknown. Report the failure; do not fabricate results (AGENTS.md rule 3).
process_docs: none

S12
tier: merge
model: none
fallback: none
waits_for_go: n
delegates: n
review_step: none
asks_user: none
process_docs: none. One step, no extra questions:
1. Commit the finished work and push it.
2. `gh pr merge`.
3. `git pull --ff-only` in the main checkout (`~/code/product-workspace`).
4. Run `soulgen.py --platform orca` and `--check` if `global/bots/souls.json` or `global/standards/app-AGENTS.md` changed.
5. Append a closing entry (Status: done) to the task log and push it.

S13
tier: n/a (fix task)
model: unknown (SKILL.md §3). Never `ds-flash`.
fallback: the step's §3 fallback list via `delegate --fallback` (SKILL.md §4). Aliases unknown.
waits_for_go: y
delegates: y. The user is the orchestrator, not a worker, because a chat started directly by the user is the orchestrator. The orchestrator delegates the fix with `--edit` and does not fix it itself.
review_step: unknown (per SKILL.md §8 / §3)
asks_user: pre-flight of 8 lines or fewer, then "go"
process_docs: unknown; the worker reads the current phase's doc (`dev.md`)
