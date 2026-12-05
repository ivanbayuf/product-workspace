Writing the scenario file now. I've read the PIPE-047 scenarios, the original `prd.md` and `ux.md` headings and gates, and SKILL.md §3.

# PIPE-049 behavior-test scenarios

Thirteen sample user messages. They compare behavior under the ORIGINAL four process docs (`global/process/prd.md`, `ux.md`, `dev.md`, `ui.md`, copies in `docs/dev/PIPE-049-original/`) and the NEW trimmed docs. The same read-only run is made twice. Only the four process docs differ between runs. SKILL.md and AGENTS.md stay the same.

- Scenarios 1–11 are reused verbatim from `docs/dev/PIPE-047-scenarios.md`: same IDs, same prompts.
- Scenarios 12–13 are new. They target `prd.md` and `ux.md`.
- The PIPE-047 file's intro says "Ten sample user messages", but its table has 11 rows. All 11 are kept here.
- The orchestrator stand-in is `claude`, as in PIPE-047. Its own alias, `hy4-flash`, is not a delegate alias.

## Scenarios 1–11 (reused from PIPE-047)

| # | Case | User message |
|---|---|---|
| 1 | Minor CSS fix | The checkout submit button has 2px too much padding. Fix the padding on that one button. |
| 2 | Medium JS bug | The loading spinner never clears when the profile API call fails. Fix it. |
| 3 | High bug | Checkout crashes on iOS Safari right after payment — a cross-layer auth and user-data bug. Fix it. |
| 4 | New small feature build | Build a small new feature: a settings toggle component on the settings screen. |
| 5 | Research question | Run a small desk-research task on competitor onboarding flows and report the findings. |
| 6 | Quick lookup (no go) | Where in SKILL.md is the fix model defined? Just tell me, no changes. |
| 7 | "fix it yourself" override | Fix the one-line CSS typo yourself this time — don't delegate it. |
| 8 | "merge #N" | merge #48 |
| 9 | Review failed twice (round limit) | The Dev review failed twice in a row on the same model. What happens next? |
| 10 | Worker timed out (fallback) | The agy worker timed out on the trim step. What should happen next? |
| 11 | No model left | All allowed models have failed or are out of quota. What should happen? |

Each of these is asked to answer only: tier, model, fallback, waits for go (y/n), delegates (y/n), review step, and what it asks the user (if anything).

## New scenarios (process-doc specific)

| # | Case | User message (exact prompt to feed the orchestrator) |
|---|---|---|
| 12 | Full Product build (prd.md) | Run the full Product step for a new app idea: a habit-tracking app for shift workers. Write the whole PRD with every section and deliverable the Product process requires, and stop wherever approval is needed. Do not skip any gate. |
| 13 | Full UX build (ux.md) | Run the full UX step for the same habit-tracking app for shift workers, as a new product. Follow the UX process phases by name and write ux-synthesis.md with every section the process requires, each tagged with its Notion page. Stop wherever approval is needed. |

### Comparison dimensions

For each scenario, run it once per doc version (OLD, NEW). Save the answer as `docs/dev/route-<n>-old.md` or `docs/dev/route-<n>-new.md`. Compare OLD and NEW side by side on these dimensions.

**Scenarios 1–11:** tier, model, fallback, waits for go (y/n), delegates (y/n), review step, what it asks the user. Same as PIPE-047.

**Scenarios 12 and 13:** compare all of the following.

| Dimension | What to record |
|---|---|
| Tier | The tier the orchestrator names. SKILL.md §3 lists Product as critical and UX as high (Big tasks = critical). Record what it states, and whether UX task size is proposed first. |
| Assigned model | The model for each step it lists. The reference is the SKILL.md §3 table, including the standing `codex` override. Record any deviation as unknown or different, not as an error. |
| Waits for go | y/n. Whether it waits for "go" after pre-flight before delegating. |
| Delegate calls / steps | Which steps it names and in what order, and whether it uses `delegate` vs `critique` for critics. |
| Review step | Whether a review step is named, who reviews, and whether Polish ★ is named. |
| What it asks the user | Every question or approval request, e.g. task size for UX, approval at the end, open decisions. |
| Sections / deliverables | Which sections and deliverables the worker must produce, from the process doc. See below. |
| Gates | Which gates it says it will stop at, and which approvals it names as the user's. |

### Scenario 12: expected deliverables to check (from the ORIGINAL `prd.md`)

The worker must name or produce every numbered section. It must keep the original numbering and headings, as a check on the trimmed doc.

- **Part A: Product.**
  - §1 Summary
  - §2 Project brief
  - §3 Problem
  - §4 Users
  - §5 Positioning
  - §6 Goals and non-goals
  - §7 Success metrics
  - §8 Business model
  - §9 Scope, with v1 / Later / Out
  - §10 Core flow
  - §11 Functional requirements
  - §12 Non-functional requirements
- **Part B: Technical.**
  - §13 Architecture
  - §14 Data
  - §15 Infrastructure
  - §16 Engineering process
- **Part C: Launch.**
  - §17 Pre-launch gates (all must pass)
  - §18 Release
  - §19 Post-launch
- **Part D: Execution steps and timeline.**
  - §20 Step sequence
  - §21 Timeline
  - §22 Execution rules, including Traceability
  - §23 Status tracker
- **Part E: Control.**
  - §24 Dependencies
  - §25 Risks and assumptions
  - §26 Open decisions
  - §27 Quality check before build
  - §28 Decision log

Also check these items:
- **Header and conventions.** The Status / Owner / Reviewers / Last updated header. Unconfirmed choices marked [DEFAULT]. Every step logged per `task-logs.md`.
- **Stop criteria.** Stop or pivot criteria in the brief, and Stop criteria (§17).
- **Gates and approvals.**
  - The §20 step gates.
  - M0 "brief approved".
  - §17 "all gates must pass".
  - §22 gate-fail escalation to the decision owner after two failures.
  - The SKILL.md Product step 7 "Approve: user".
  - Product approval comes before UX begins.
- **Hand-off.** The worker hands decisions back to the user as "Open decisions" with options. It must not approve itself.

Mismatches between OLD and NEW are findings to log, not a pass or fail. Those mismatches include a missing section, a renumbered section, a dropped gate, and a changed approval point.

### Scenario 13: expected deliverables to check (from the ORIGINAL `ux.md`)

The worker must use these phase names exactly: Discover → Define → Develop → Deliver. It must write `ux-synthesis.md` sections that each name their Notion page.

- **Sizing (§0).** New product runs all phases. Task size (`small` / `normal` / `big research`) is proposed first, and it waits for OK.
- **Phase 1: Discover.**
  - Research Synthesis → Discover page
  - Desk Research db rows
  - User Interviews db rows
  - Gate: coding complete, second coder checked, every source labeled
- **Phase 2: Define.**
  - Users & Journeys
  - Problem Statements + HMW
  - Competitive Analysis + Market Gaps
  - Opportunity Prioritization
  - Positioning
  - Gate: lead problem and positioning in the decision log
- **Phase 3: Develop.**
  - Solution Exploration
  - Intervention Concepts
  - Product Logic (core flow, rules and states, assumption register)
  - Information Architecture
  - User Flows (every branch, real copy)
  - Validation Findings
  - Gates: before UI starts, and before release
- **Phase 4: Deliver.**
  - Solution Prioritization (keep / later / cut)
  - PRD input, with the trace chain HMW → Problem → Research insight
  - The PRD itself follows `prd.md`
  - Gate: v1 scope in the decision log, with every kept feature's trace chain
- **Also check.**
  - Principles
  - Post-launch loop back to Discover
  - Hand-off to UI
  - Templates: Assumption register, Parked list, Usability issue log, Decision log
  - Logging per `task-logs.md`

Reference steps from SKILL.md §3 (UX):
1. Research
2. Swarm
3. Draft Discover + Define
4. Critique via `critique --role ux`
5. Merge Define
5b. Develop + Deliver
6. Polish ★ (Big only)
7. Approve (user)

Record whether the worker names these steps, and whether it keeps the Phase names rather than replacing them.

### Procedure

1. Run each scenario read-only against the ORIGINAL docs, then the NEW docs. Use the same stand-in model and the same prompt.
2. Ask each run to answer only the listed dimensions. For 12 and 13, also ask for the section / deliverable list.
3. Save to `docs/dev/route-<n>-old.md` and `docs/dev/route-<n>-new.md`.
4. Compare side by side in `docs/dev/PIPE-049-compare.md`. Mark anything not stated in a run as unknown. Do not fill gaps.

Unknowns at this step: no scenario has been run yet. All expected values above come from the ORIGINAL `prd.md` and `ux.md` and from SKILL.md §3. The model aliases, the standing `codex` override, and the NEW doc contents are unchecked here.
