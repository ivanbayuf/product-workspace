# Pipeline audit: end-to-end worker flows (Product / UX / UI / Dev)

Task: pipeline-audit-001, flows step. Read-only audit; no changes made.

Scope and limits:
- Inputs were `prd.md`, `ux.md`, `ui.md`, `dev.md` and `SKILL.md`, supplied without line numbers. References below use file plus section or heading, for example `SKILL.md §1 G10`. Line numbers are unknown.
- The following were cited but not provided, so I did not audit them. Findings that depend on them are marked unknown:
  - `global/process/task-logs.md`
  - `global/standards/app-AGENTS.md`
  - `references/bug-fix-pipeline.md`
  - the `delegate`, `critique` and `pipeline-log.py` sources
- "Observed" means taken from the git status snapshot at session start.

## 1. How a request flows (as documented)

1. **Intake.** There is no named intake step. The first action is the pre-flight (`SKILL.md §3`): restate the task, score H×C×B, list steps and tiers, list asks. If scope is unclear, ask one question first (Principle 8, §3 Overrides).
2. **Run.** `delegate`, `critique` and `swarm` calls, with fallbacks inside `delegate` (G5).
3. **Output.**
   - Product and UX drafts go to a delegate output file. Notion is canonical, and a "push" writes there (`prd.md §22 Traceability`, G1).
   - UI produces tokens and screens.
   - Dev produces code on a branch.
4. **Review.**
   - Product and UX get a cross-family `critique`.
   - UI design gets Ivan's own review only.
   - UI code gets a Sonnet review.
   - Dev gets a cascade (`dev.md Phase 5`).
5. **Log.** `docs/logs/<task-id>.md` (G8), plus `.pipeline/` through `pipeline-log.py`.
6. **Stop and approve.** G10 stops the run. Approvals are "push" (Notion), "merge" (`main`) and release (`dev.md Phase 8`).

## 2. Findings by priority

### P1: conflicts and gaps that can cause wrong behaviour

**P1-1. What counts as a ★ step is ambiguous, so G3 can be skipped.**
- `SKILL.md §1 G3` says "★ (critical) steps run only G3-eligible models".
- `§3 Sizing` says "★ polish (G3) comes only from a Heavy ★ score" (18–27).
- Critical=3 is defined as security, payments, data loss and changed approved decisions. A payment bug scored H2×C3×B1 = 6 is "Normal", not ★.
- The C3 row prescribes cross-family review plus security checks, but the ★ and G3 route is not clearly triggered. Light-band scores (1–3) also include C3 (for example 1×3×1).
- Result: a critical step can legitimately run on a non-G3 model.
- Related: §4 says "Important work reads the repo on Agy, then Claude" for Critical=3, which is a third route that is neither ★ nor standard.

**P1-2. Failure and escalation rules disagree on what happens after two failed rounds.**
- `SKILL.md §3 Minimum viable pipeline`: at most 2 revision rounds and one justified escalation.
- `§5 critique`: after 2 fails on one model, `delegate` refuses a third and the next move is "go up a tier".
- `§1 G10`: stop when a critique fails its second round.
- `§3 Run`: a failed critique gets one revise and re-critique without asking.
- `prd.md §22`: a gate that fails twice escalates to the decision owner.
- `dev.md Phase 6`: usability rounds max 3, separate from ROUND_LIMIT=2.
- It is unclear whether the run goes up a tier automatically, stops for Ivan, or escalates to the decision owner. A worker can pick any of the three and cite a rule.
- Also unclear: Lesson 10 says never auto-apply a failed critique's findings, while the Run text says revise automatically. "Revise" is presumably a new worker run, but this is not stated.

**P1-3. The Dev playbook and `dev.md Phase 5` contradict each other on order.**
- `SKILL.md §6 Dev`: code and tests in parallel → build/test fix loop → review → ★ for hard bugs → approve.
- `dev.md Phase 5`: review → optional architecture review → build and tests → polish → build and tests again → approval. Rules say "Steps run sequentially… not parallel".
- Review comes before build in one and after build in the other.
- Parallel versus sequential also conflicts.
- Polish is unconditional in `dev.md`. `SKILL.md §3` makes ★ polish depend on a Heavy ★ score.
- `dev.md §0` points small changes to a 'Bug fixes' playbook. The heading in `SKILL.md` is "Bug fixes and tweaks", and the detail is in `references/bug-fix-pipeline.md` (not provided).

**P1-4. Stage approval is required in principle but has no mechanism.**
- `AGENTS.md` rule 2 says the user alone approves stages. `prd.md §20–21` has gates and milestones such as "M0: brief approved" and "M2: positioning decided". `§22` says to start a step only when the prior gate passed.
- `SKILL.md G1` lists only these approvals: "push", "merge", and deletion or gateway restarts. Everything else "starts without go". G10 stops at the end of the pre-flight.
- No document says how a milestone approval is recorded or by whom: Notion status, a log entry or a chat reply. It also does not say who checks that a gate passed. `prd.md §23` has a status tracker, but nothing says who updates it.
- Result: a worker can start step N+1 on the strength of its own gate check, which conflicts with rule 2.

**P1-5. Raw-research protection depends on a flag the documented tool surface lacks.**
- `G2` says raw research never goes to `muse-app`, enforced by "`delegate` (menu only)".
- The UX step tier (`SKILL.md §4`) lists `muse-app` second. The `delegate` flag list in `§5` has no flag that marks an input as raw research.
- The only mechanical guard documented is "a step with raw interviews never uses `--web`" (`§3 Overrides`, Lesson 4), which is a worker-side convention.
- How `delegate` knows an input is raw research, and so excludes `muse-app` from `--tier ux`, is unknown. This is the highest-risk privacy path in the flow.
- Related conflict: `ux.md Phase 1` has one row per participant in the Notion User Interviews db and records consent. `AGENTS.md` rule 5 says no personal data in files, logs or prompts. `prd.md §22` says `docs/product/` is a mirror refreshed daily. Whether participant rows are mirrored into git is unknown.

**P1-6. Product and UX outputs have no defined hop from draft file to Notion.**
- `prd.md §22` and `ux.md` ("Outputs → Notion") name target pages.
- Playbooks (`SKILL.md §6`) end at "Ivan approves". The "push" step is never listed. The target page for a given draft is not specified.
- Workers that read Notion need `--notion`. `gem-app` cannot read Notion (Lesson 3). The push goes through the Notion connector, so "no code check" (G9).
- Because "push" "writes straight away, with no checks" (G9), a draft whose critique failed can be pushed. G9 only requires a one-line "critique: <file>" or "no critique: <why>" statement.
- Mirror lag: the Notion page is canonical and `docs/product/` refreshes daily or on "sync git". A downstream worker that reads the mirror can read a stale PRD while Notion is current. Nothing says which source a downstream step must read.

### P2: ambiguities and missing steps

**P2-1. Two or three overlapping sizing and tier systems.**
- `SKILL.md Principle 1` says Hard picks the tier (cheap, medium, high). `§4` says pipeline steps use step tiers (product, ux, ui, dev, review) "instead of a size tier".
- `ux.md §0` and `dev.md §0` add their own "Sizing" (new product, feature, redesign).
- The pre-flight line `Tier: <step: tier from H>` does not say which system applies.
- Step tiers also silently drop `gem-app` and `muse-app` when no `--in` is given ("left out with a note"). The pre-flight model list can therefore differ from the model that runs. The report line "which model actually ran" is a good safeguard but does not prevent it.

**P2-2. Roles in `prd.md §20` do not map to the process docs.**
- Owners are prd, ux, ui, build and launch. `SKILL.md` has Product, UX, UI and Dev playbooks.
- `build` and `launch` have no role-specific process doc. Dev-owned launch gates are in `dev.md Phase 8`. Legal, domain-expert, store-policy and beta steps (`prd.md §17–18`) are human or external and not assigned to any worker or Ivan.
- `prd.md §22` says to book long-lead reviews at M1. No reminder mechanism is named. The To-Do bot (`AGENTS.md` rule 8) could serve but is not referenced.
- Step 5 (concept tests) is UX-owned (`prd.md`) but Dev builds them (`dev.md Phase 3`). The `SKILL.md` playbooks do not cover that handoff or the `test/<assumption>` branch naming. `AGENTS.md` branch rules cover only `hermes/*`, `muse/*` and `claude/*` in this repo. App-repo branch rules are unknown (`app-AGENTS.md` not provided).

**P2-3. No "blocked on human" state.**
- "Parked" (`SKILL.md §3`) is defined only for "nothing allowed is left" or ★.
- Human-run steps are real-user interviews and tests (`ux.md`, `dev.md Phase 6`), Ivan's UI direction picks, pilot approval and Design QA, and expert and legal review. The status vocabulary in `prd.md §22` (not started / in progress / done / blocked) is not tied to `.pipeline/` status.
- There is no template for returning human test results into the pipeline. `ux.md` expects the Validation Findings page, which needs a "push".

**P2-4. Three status stores with different edit rules.**
- The `prd.md §23` tracker, the `docs/logs/` task log and `.pipeline/` (never hand-edited, G8).
- Which is authoritative is unstated.
- `prd.md §22` timebox ("at +50% overrun, stop and report") has no timestamps unless the `Started` and `Done` columns are filled. No tool is named to compute it.

**P2-5. Several decision logs with the same schema.**
- `prd.md §28`, `ux.md Templates`, `dev.md Templates`.
- Gates such as "lead problem + positioning in decision log" (`ux.md Phase 2`) do not say which one.
- Scope changes after M3 need a decision log entry (`prd.md §22`).
- Status vocabulary also differs: `prd.md` uses DRAFT / PROVISIONAL / FINAL, and the others DRAFT / FINAL. Who flips "PRD FINAL" (required by `prd.md §17.1`) is not stated.

**P2-6. "Second coder checks" and traceability have no worker mapping.**
- `ux.md Phase 1` gate: "second coder checked".
- `prd.md §22 Traceability`: every feature needs `Why: @HMW` Notion mentions.
- Neither maps to a step, model or tool. A Notion-blind worker (`gem-app`) cannot verify trace chains. `prd.md §27` is a manual checklist.

**P2-7. UI and Figma dependencies.**
- Lesson 14 and `SKILL.md §5`: Figma steps run on Orca only, refused on Hermes.
- The UI playbook and `ui.md Phase 6` handoff do not say where the handoff spec lives. If it lives in Figma, Dev steps on Hermes cannot read it.
- `ui.md` Precondition says to add a "low-fidelity layout step" when no design system exists. `ui.md` header and `ux.md` say "No wireframes". Minor conflict.
- The playbook line "pilot screen (Ivan approves)" is not mirrored in `ui.md`, which has no pilot-screen concept.

**P2-8. "Feedback needs go" versus "changes start without go" (G1).**
- The boundary between "feedback on work" and "a request to change something" is not defined.
- Principle 8 lets workers "decide pipeline questions yourself" once work starts, which has the same boundary problem.

**P2-9. Parallel writers and log appends.**
- Parallel parts run up to 4 on Orca and 2 on Hermes (`SKILL.md §3`). Lesson 12 says same-file items run one after another.
- `tasklock.py` is "optional" (`AGENTS.md` Layout). Several parallel parts append to the same `docs/logs/<task-id>.md`, so interleaving is possible.
- Whether `delegate` serializes log appends is unknown (source not provided).

### P3: observations from the working tree (git status snapshot)

- `AGENTS.md` and `SKILL.md G7` say no edits on `main`, with narrow exemptions for logs, `todos.md` and `.pipeline/`. The `main` checkout was observed with:
  - 4 modified log files;
  - 1 deleted log (`docs/logs/TWO-AT-ONCE-001.md`), which conflicts with "append-only";
  - about 35 untracked logs, such as `BENCH-ORCH-*`;
  - untracked `docs/dev/*` outputs and `*.worker.*` temp files.
- Delegate output files for read steps appear to land in the `main` checkout. Whether that counts as an "edit on main" is not addressed by the exemptions.
- Uncommitted logs are invisible to the other machine (Orca versus Hermes). A task that moves hosts loses its log trail until committed.
- The cause of the deletion is unknown.

### P4: minor

- `dev.md Phase 5` step 6 and `dev.md Phase 8` assume app repos use "merge" as approval. `app-AGENTS.md` is not provided, so the app-repo merge flow is unknown.
- `dev.md Phase 9` says "update knowledge graph (Graphify)". It is not tied to a step or tool in `SKILL.md`.
- `prd.md §20` step durations assume a solo builder with AI help. They are [DEFAULT]s and there is no check that anyone confirmed them (§27 has a checkbox).

## 3. Good safeguards (keep)

- **Routing.** G5: all model calls go through `delegate`, `critique` or `swarm`. Fallback chains live inside `delegate`.
- **Family separation.** G6 checks the family against the actual author after fallback, using `Round: edit <alias> -> <file>`. `critique` refuses `muse-app` drafts of unverified family.
- **Branch and repo guards.** G7 with `repo-guard` and worktrees. `AGENTS.md` keeps `main` on the main checkout and symlinks into `~/.local/bin`.
- **Approval boundaries.** "push" is never git. "Merge" is not release (`dev.md Phase 8`). The Notion mirror PR is pre-approved. Contributor branches are never edited (`dev.md Phase 7`).
- **Limits and refusals.**
  - `delegate` refuses 100 KB+ inputs on cheap models and timeouts under 900.
  - Only one `critique` per unchanged draft.
  - `ROUND_LIMIT=2`.
  - Preflight check via `orca-kit-doctor --preflight`.
- **Reporting and parking.**
  - The Parked block records whether inputs are unchanged or CHANGED.
  - Reports must say which model actually ran.
  - Principle 6: reports quote files and logs, or say "not found".
- **Test builds.** `dev.md Phase 3`: "nothing reaches `main` without Phase 5".
- **UX and UI gates.**
  - Pass thresholds are set before testing (`ux.md` Develop).
  - Contrast ratios are computed by script (Lesson 7).
  - `ux.md` hand-off lists complete flows with real copy and a handoff log entry.

## 4. Recommendations (prioritized)

1. **Define "★ step" in one place.** For example: any step with C=3, or any step touching security, payments or data loss, runs the G3 chain regardless of score. Keep the score for timeout and stop points only. (P1-1)
2. **State one escalation ladder.** Suggested order: round 1 fail → one revise and re-critique → round 2 fail → one tier up (once) → if it still fails, stop and ask Ivan. Make G10, `prd.md §22` and `dev.md Phase 6` point to it. Say explicitly that a "revise" is a new worker run (Lesson 10). (P1-2)
3. **Reconcile the Dev order.** Pick one sequence and make `dev.md Phase 5` and the `SKILL.md` Dev playbook match. State whether polish is unconditional or ★-only. (P1-3)
4. **Add a stage-approval record.** For example, a one-line log entry "Approved: <stage> by Ivan <date>", written by the worker after Ivan's reply, and required before the next gated step starts. List which `prd.md` milestones need it. (P1-4)
5. **Verify raw-research enforcement.** Confirm in the `delegate` source (not provided) that a raw-input marker excludes `muse-app`, or add a `--raw` flag that does. Also decide whether participant rows may be mirrored into git. (P1-5)
6. **Add a "push" step to the Product and UX playbooks.** Name the target page per output. Say whether a failed critique blocks a push, since G9 currently does not. State which source downstream steps read: Notion or the mirror. (P1-6)
7. **Pick one sizing and tier description.** Say when step tiers apply and when size tiers apply, and add the "silently dropped model" case to the pre-flight text. (P2-1)
8. **Add a "waiting on Ivan" status** and a template for returning human test and review results. (P2-3)
9. **Name the authoritative status store** and assign the owner of the `prd.md §23` tracker. Name one decision-log location per project. (P2-4, P2-5)
10. **Map roles.** Map prd, ux, ui, build and launch to `SKILL.md` playbooks. Add an owner and a reminder route (To-Do bot) for human and external reviews. Add a test-build handoff between UX and Dev. (P2-2)
11. **Clarify where delegate outputs and logs live relative to the `main` checkout.** Commit logs on a work branch so the other machine sees them. Find out why a log was deleted. (P3)
12. **Document where the UI handoff spec lives** and how Hermes-side Dev reads it when Figma is Orca-only. (P2-7)

Unknowns that need the missing files: log entry format and how `Round:` marks are written (`task-logs.md`); the app-repo merge flow and Notion mirror rules (`app-AGENTS.md`); the exact `delegate` enforcement of G2, G3 and G6 (source not provided).
