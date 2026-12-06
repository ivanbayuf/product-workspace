PIPE-049 step 1: rules checklist for the four ORIGINAL process docs.

Source files, read in full: `docs/dev/PIPE-049-original/{prd,ux,dev,ui}.md`. Word counts match the task: prd 2498, ux 1452, dev 1269, ui 1141.

## How to use

- Each item is `<file>-<n>`. A reviewer marks [BLOCKING] if the trimmed doc drops the item or changes its meaning.
- **Q** means the original wording is quoted. A shorter rewrite could change scope, an exception, a number, a model or role name, the step order, or a deliverable. Keep the quoted words or something provably equivalent.
- **Uniq** is `U`, `R` or `?`:
  - `U` = unique to this file as far as I could see.
  - `R` = also stated in a file I saw (SKILL.md, app-AGENTS.md, AGENTS.md, task-logs.md). The trim may point to that file, but only if the target really says it.
  - `?` = I could not check. I did not read the full SKILL.md or the "Notion structure" section of app-AGENTS.md. Treat `?` as `U`.
- Tables, column headers, templates, code blocks and section numbers count as rules. Items that say "table" must keep every column and every listed row label.

## Part 1. Headings other files depend on (do not delete or rename)

### Filename dependencies
- `global/bin/orca-kit-lib.sh:514-517` maps role to `$PROCESS_DIR/{prd,ux,ui,dev}.md`. The four filenames and the folder `global/process/` must not change.
- `global/bots/souls.json` (the four `pipeline_intro` strings), `AGENTS.md:7` and `global/standards/app-AGENTS.md:5,9,12` name the files. They say `prd.md` (Parts A, C, D) for Product, `dev.md` + `prd.md` Part B for Dev, and "mirroring `ux.md` / `prd.md`" for the Notion tree.
- `indexes/tasks.json` lists `global/process/dev.md` (line 583). It also lists `global/bots/{dev,ux,ui}.md` and `global/templates/prd.md`, which are different files and not in scope.

### Headings and anchors cited from outside the four files
| Heading or anchor in original | Cited by |
|---|---|
| `ux.md` phase names **Discover → Define → Develop → Deliver** | `SKILL.md:86`; `app-AGENTS.md:12` (Notion tree); `prd.md` §20 rows 2, 3, 5, 7; `dev.md` Phase 3, 6, 7 |
| `ux.md` **Post-launch** (heading "Post-launch (loop back to Discover)") | `prd.md` §20 row 17 ("`ux.md` Post-launch") |
| `ux.md` **Develop** with its two named validations "concept test" and "usability test" | `dev.md` Phase 3 ("`ux.md` Develop (concept test)") and Phase 6 ("(usability test)"); `ui.md` Phase 7 and Phase 6 step 2; `prd.md` §20 row 11 |
| `ux.md` "Notion structure" coupling: Notion page and db names used as outputs. The exact names are listed in UX-ref below. | `app-AGENTS.md` "Notion structure" (not read, unknown) and the live Notion tree |
| `ui.md` **Phase 2** (Design system, tokens) | `dev.md` Phase 2 ("Tokens from `ui.md` Phase 2") |
| `ui.md` **Phase 7** (Build–test loop) | `dev.md` Phase 6; `ux.md` Develop (usability test); `prd.md` §20 row 11 ("`ui.md` P7") |
| `ui.md` **P1–2, P3–6, P7, P8** (phase numbers) | `prd.md` §20 rows 8, 9, 11, 13 |
| `ui.md` Phase 3/4 (cited inside ui.md itself) | `ui.md` Phase 7 step 3 |
| `prd.md` **Part A / Part B / Part C** | `dev.md` header ("scope, Part B", "release (`prd.md` Part C)"), Phase 1 ("`prd.md` Part B"); `prd.md` §20 rows 1, 4, 6; `app-AGENTS.md:9`; `souls.json` (Dev: "`prd.md` Part B"; Product: "Parts A, C, D") |
| `prd.md` **§9, §11, §13, §14, §15, §16, §17, §18, §19** (section numbers) | `dev.md` Phases 1, 2, 4, 8 and the Release checklist; `prd.md` §20 rows 10, 12, 14–17 |
| `prd.md` **§20** (step table), **§22 Execution rules**, **§27**, **§28** | Not cited outside the four files in my grep. §22 contains the `#### Traceability` heading, which `docs/dev/TRACE-001-*` and critique notes discuss as history. Whether `documentation.md` or `app-AGENTS.md` link to it: unknown. |
| `dev.md` **Phase 5: Review cascade** | `SKILL.md:120` restates its order. `docs/dev/AUDIT-001-*` and `critiques/2026-12-04-agy-sonnet.md` cite it as a heading (historical). Keep the heading so those still resolve. |
| `dev.md` "§0 Sizing", pointer to `SKILL.md §8 'Bug triage'` | `AUDIT-001-*` and `AUDIT-001-FIX-b4-summary.md` (historical notes). The pointer to `SKILL.md §8 'Bug triage'` must stay. |

### UX-ref: Notion names that must stay verbatim (ux.md outputs)
- Discover: Research Synthesis (Discover page), Desk Research db, User Interviews db.
- Define children: Users & Journeys; Problem Statements + HMW; Competitive Analysis + Market Gaps; Opportunity Prioritization; Positioning.
- Develop children: Solution Exploration; Intervention Concepts; Product Logic; Information Architecture; User Flows; Validation Findings.
- Deliver children: Solution Prioritization; PRD.
- Also named: "Park list" / "Parked", "decision log".

### Not checked
I could not grep `~/code/{dad-joke-battle,heartbreak-recovery,meeting-transcriber,portfolio-rebuild}/docs`. The shell asked for approval and none was available. Links from app repos into these headings are unknown. Treat every heading in Part 1 as protected.

References inside `docs/dev/*`, `docs/logs/*` and `critiques/` are historical records. They are not live links and are not a constraint.

## Part 2. prd.md checklist (original 2498 words)

| ID | Rule / requirement / template | Q | Uniq |
|---|---|---|---|
| prd-1 | Header block: `Status: [DRAFT / PROVISIONAL / FINAL]`; `Owner: [name] \| Reviewers: [design, engineering, domain expert, legal] \| Last updated: [date]` | Q | U |
| prd-2 | "Use this for any product. Replace [brackets]. Mark unconfirmed choices as [DEFAULT]." | Q | U |
| prd-3 | "This file defines **what** to build and **how it ships**. How it's researched and designed lives in `ux.md` and `ui.md`." (cross-ref to ux.md and ui.md) | Q | U |
| prd-4 | Logging: "log every step per `task-logs.md`. A step isn't done until its log entry is written." | Q | R (task-logs.md) |
| prd-5 | Structure: Part A Product (§1–12), Part B Technical (§13–16), Part C Launch (§17–19), Part D Execution steps and timeline (§20–23), Part E Control (§24–28). Section NUMBERS are cited elsewhere (see Part 1). | | U |
| prd-6 | §1 Summary: "Two or three sentences: the problem, the user, the solution, and what it is not." | Q | U |
| prd-7 | §2 Project brief: Goal; Constraints (time, budget, team, platforms); Decision owner; "Stop or pivot criteria: [evidence that would make you stop, narrow, or pivot]" | Q | U |
| prd-8 | §3 Problem: Statement "one sentence about the user's problem, not the solution"; Evidence "[source] — verified / unverified / assumed"; Current alternatives "what users do today and where it fails"; Why now | Q | U |
| prd-9 | §4 Users: Primary "described by motivation, behavior, and context. Demographics only if they change the design."; Secondary / stakeholders (e.g. admins, partners, reviewers); Not served ("explicitly excluded users") | Q | U |
| prd-10 | §5 Positioning, three lines: what the product is (one line); what it is not (one line); differentiator vs alternatives ("one line, with evidence") | Q | U |
| prd-11 | §6 Goals and non-goals: "Goals (3 or fewer)" numbered list; Non-goals list | Q | U |
| prd-12 | §7 Success metrics table. Columns: Type, Metric, Baseline, Target, Window, Measured by. Rows: Outcome (primary), Engagement ("core action per user per week"), Quality ("crash-free sessions, error rate"), Safety / trust ("incidents, flags, reports", Target "Monitor"), Business ("installs, conversion, revenue") | Q | U |
| prd-13 | §7 rule: "Label self-reported measures as self-reported. Business metrics are not proof of value." | Q | U |
| prd-14 | §8 Business model: Pricing [free / freemium / subscription / one-time]; what's free vs paid and "what must always be free (e.g., safety features)"; Revisit point "when you'll review pricing, with what data" | Q | U |
| prd-15 | §9 Scope. "v1 (must have) — smallest set that delivers the core value end to end." Table columns: #, Capability, Goal it serves, Evidence or assumption. "Later (could have) — with the evidence that would unpark each." "Out (will not have) — with the reason." | Q | U |
| prd-16 | §10 Core flow: "Step by step. For each step: success outcome and failure state." | Q | U |
| prd-17 | §11 Functional requirements table. Columns: ID, Requirement (testable), Goal, Acceptance test. Example row FR-1: "User completes the core action in 3 taps or fewer", goal G1. The FR acceptance test is the Dev gate. | Q | U |
| prd-18 | §12 Non-functional requirements, seven items: Platforms (OS and versions, devices); Performance (cold start, response time on a reference device); Offline; Accessibility (e.g. WCAG 2.2 AA); Localization (languages, formats, text expansion); Security & privacy (baseline); Availability (uptime target, if server) | Q | U |
| prd-19 | §13 Client, eight items: Framework (reason); Language ("TypeScript strict"); Structure (`features/`, `components/`, `data/`, `content/`, `tests/`); State ("Rule: database is the source of truth."); Navigation; Local storage (engine, encryption, migrations); Notifications (local / push); Content ("versioned files, not hard-coded strings.") | Q | U |
| prd-20 | §13 Server (if needed), five items: Approach (none in v1 / BaaS / custom API, with reason); API (REST / GraphQL, versioning rule); Auth (method, token lifetime, refresh storage); Authorization ("users access only their own data (e.g., row-level security). No service keys in the client."); Jobs | Q | U |
| prd-21 | §13 Third-party services table. Columns: Service, Purpose, Data it receives, Sensitive data allowed?, Cost, Fallback | | U |
| prd-22 | §14 Data Inventory table. Columns: Data, Purpose, Stored where, Sensitive?, Retention, Deletion | | U |
| prd-23 | §14 Local schema example code block (id TEXT PRIMARY KEY uuid; created_at INTEGER NOT NULL unix ms; updated_at; [field]) | | U |
| prd-24 | §14 Server schema example code block (users: id UUID PK, email TEXT UNIQUE NOT NULL, created_at TIMESTAMPTZ NOT NULL, deleted_at NULL; [table]: id, user_id REFERENCES users(id) ON DELETE CASCADE, [field]) | | U |
| prd-25 | §14 Rules, five: "Numbered, tested migrations. No silent data loss."; "Indexes for every query the core flow makes."; "Encryption in transit (TLS) and at rest; sensitive fields encrypted on device."; "Analytics: event names and counts only. No free text or sensitive values."; "Crash reports and logs scrub user content, tokens, and passwords." | Q | U |
| prd-26 | §14 Analytics events table. Columns: Event, Properties, Metric it feeds | | U |
| prd-27 | §15 Infrastructure table. Columns: Area, Choice, Why, Cost now, Cost at 10×, Fallback. Eleven area rows: Source control, CI, Builds, Hosting, Database, File storage, Auth, Crash reporting, Analytics, Feature flags / remote config, Email / SMS | Q | U |
| prd-28 | §15 Operations, six: "Environments: development, staging, production."; "Secrets in a secret manager, never in the repo."; "Daily backups; restore tested monthly."; "Alerts: uptime, error rate, crash rate, cost."; "Two-factor auth on every provider account."; "Don't build for scale you haven't reached." | Q | U |
| prd-29 | §16 Engineering process, five: "Protected main branch; pull requests need review and passing CI."; CI "lint, type check, tests, content validation"; Tests "unit (logic), integration (data), end-to-end (core flow)"; "Tagged release for every production/store build."; "Definition of done: tested, reviewed, analytics added, rollback known." (dev.md Phase 2 cites §16 for setup.) | Q | U |
| prd-30 | §17 Pre-launch gates "(all must pass)", seven numbered: 1 "PRD marked FINAL; scope locked." 2 "Core flow passes usability test (see `ux.md`)." 3 "Design QA passed on each platform (see `ui.md`)." 4 "Domain-expert sign-off for any sensitive area (health, money, children, personal data)." 5 "Legal and data check for each launch market (qualified advice; this is not legal advice)." 6 "Analytics firing in staging for every success metric." 7 "Support content ready: help, FAQ, contact route, emergency info verified and dated." | Q | U |
| prd-31 | §18 Release, four steps in order: 1 "Internal build → internal testers." 2 "Beta: small group, monitored daily (crashes, drop-off, errors, safety)." 3 "Store/production submission. Listing makes no claims the evidence doesn't support." 4 "Staged rollout: [DEFAULT: 10%], expand only if metrics hold." | Q | U |
| prd-32 | §18 Stop criteria "(pause if any)", five: crash-free sessions below [target]; error rate above [target]; "Any data exposure or security incident"; "Any safety incident not handled"; "Store/platform policy notice" | Q | U |
| prd-33 | §18 Rollback, three: "Revert to last tagged build; know each platform's rollback time."; "Feature flags to turn features off without a release."; "Migrations reversible, or a forward-fix plan written before release." | Q | U |
| prd-34 | §19 Post-launch, four: "Daily for [2 weeks]: crashes, errors, safety, support."; "Weekly: engagement, drop-off, feature use."; "After [period]: outcome review per user and per feature."; "Each feature: keep, change, or cut — logged in the decision log." | Q | U |
| prd-35 | Part D intro: "tells each agent **what to do, in what order, and when**. Durations are [DEFAULT] for a solo builder using AI-assisted coding. Adjust them in the project brief." | Q | U |
| prd-36 | §20 table columns: #, Step, Owner, Follow, Input, Output, Gate to move on, Duration [DEFAULT] | | U |
| prd-37 | §20 row 1: Project brief + PRD draft (Part A); owner prd; follow `prd.md`; in: Idea, constraints; out: Brief, PRD v0.1 (PROVISIONAL); gate: Goal, constraints, stop criteria written; 2–3 days | Q | U |
| prd-38 | §20 row 2: Discover; ux; `ux.md` Discover; in: Brief; out: Ranked patterns, current alternatives; gate: Coding done, sources labeled; 2–3 weeks | Q | U |
| prd-39 | §20 row 3: Define; ux; `ux.md` Define; in: Patterns; out: Problem, competitor table + market gaps, HMWs, positioning input; gate: Positioning + lead problem logged; 1 week | Q | U |
| prd-40 | §20 row 4: Update PRD scope; prd; `prd.md` Part A; in: Define outputs; out: PRD v0.2: v1 scope, metrics; gate: Every v1 item traces to goal + evidence; 2–3 days | Q | U |
| prd-41 | §20 row 5: Develop: concepts + validate (test builds); ux; `ux.md` Develop; in: PRD scope; out: Assumption results, cut list; gate: Top assumptions have results; 2 weeks | Q | U |
| prd-42 | §20 row 6: Technical plan (Part B); prd; `prd.md` Part B; in: Validated scope; out: Architecture, data, infra, costs; gate: Every service has cost + fallback; 3–5 days | Q | U |
| prd-43 | §20 row 7: Develop: IA + flows; ux; `ux.md` Develop; in: Validated scope; out: Complete flows + copy, screen list; gate: Every core branch written with copy; 1 week | Q | U |
| prd-44 | §20 row 8: Visual direction + design system; ui; `ui.md` P1–2; in: Positioning; out: Tokens, components; gate: Core components exist; "1–2 weeks (parallel with 6–7; skip if system exists)" | Q | U |
| prd-45 | §20 row 9: Screens + copy + accessibility + handoff; ui; `ui.md` P3–6; in: Flows, system; out: Core screens, handoff spec; gate: Grayscale + accessibility checks pass; 1–2 weeks | Q | U |
| prd-46 | §20 row 10: Project setup; owner build; `prd.md` §16; in: Technical plan; out: Repo, CI, environments; gate: CI green on empty app; "2–3 days (parallel with 9)" | Q | U |
| prd-47 | §20 row 11: Build–test loop; owner "build + ux + ui"; follow "`ui.md` P7, `ux.md` Develop (usability test)"; in: Handoff; out: Working core flow; gate: "Core flow passes usability; no critical issues"; "3–5 weeks (max 3 test rounds)" | Q | U |
| prd-48 | §20 row 12: Rest of v1 scope; "build + ui"; `prd.md` §9; in: Passing core flow; out: All v1 features; gate: Each feature meets its FR acceptance test; 2–4 weeks | Q | U |
| prd-49 | §20 row 13: Design QA; ui; `ui.md` P8; in: Feature-complete build; out: QA log; gate: No critical mismatches; 3–5 days | Q | U |
| prd-50 | §20 row 14: Pre-launch gates; owner launch; `prd.md` §17; in: QA-passed build; out: Sign-offs, analytics live; gate: All §17 gates pass; "1–2 weeks (start reviews during step 12)" | Q | U |
| prd-51 | §20 row 15: Beta; launch; `prd.md` §18; in: Gated build; out: Beta report; gate: "No open safety issue; crash-free at target"; 2 weeks | Q | U |
| prd-52 | §20 row 16: Store submission + staged rollout; launch; `prd.md` §18; in: Beta-passed build; out: Live product; gate: Stop criteria not triggered; 1–2 weeks | Q | U |
| prd-53 | §20 row 17: Post-launch review; "launch + ux"; "`prd.md` §19, `ux.md` Post-launch"; in: Live data; out: Keep / change / cut per feature; gate: Outcome review done; "Ongoing; first review at [6] weeks" | Q | U |
| prd-54 | "**Default total:** about 18–26 weeks from brief to staged rollout." | Q | U |
| prd-55 | §21 Timeline table. Columns: Week, Main work, Parallel work, Milestone. Rows: 0 Brief, PRD v0.1 / — / M0 brief approved; 1–3 Discover / Book expert/legal reviews early / M1 research synthesized; 4 Define, PRD v0.2 / — / M2 positioning decided; 5–6 Ideate + validate / Technical plan / M3 scope validated; 7 Flows / Design system, project setup / M4 flows complete; 8–9 Screens + handoff / Project setup / M5 core screens ready; 10–14 Build–test loop / — / M6 core flow passes usability; 15–18 Rest of v1 / Start pre-launch reviews / M7 feature complete; 19 Design QA / Analytics check in staging / M8 QA passed; 20–21 Pre-launch gates / Store listing, support content / M9 gates passed; 22–23 Beta / — / M10 beta passed; 24–25 Submission + staged rollout / — / M11 live; 25+ Monitoring, post-launch review / Next-feature discovery / M12 first outcome review | Q | U |
| prd-56 | §21 "Fill in real dates: `M0 = [date]`, then add durations." | Q | U |
| prd-57 | §22 "One step at a time per agent. Don't start a step until its input exists and the previous gate has passed (or the skip is logged)." | Q | U |
| prd-58 | §22 "Parallel only where marked. Everything else is sequential." | Q | U |
| prd-59 | §22 "Gate fails: stay in the step, fix, and recheck. If it fails twice, escalate to the decision owner with options (fix, cut scope, pivot, stop)." | Q | U |
| prd-60 | §22 "Timebox overrun: if a step runs over by 50%, stop and report: why, what's left, and a proposal (cut, extend, or simplify)." | Q | U |
| prd-61 | §22 "Long-lead items start early: expert, legal, and store-policy reviews have outside waits. Book them at M1, not at step 14." | Q | U |
| prd-62 | §22 "Scope changes after M3 need a decision log entry and an updated timeline." | Q | U |
| prd-63 | §22 "Status updates: after each step, update the step table status (not started / in progress / done / blocked) and the milestone date." | Q | U |
| prd-64 | §22 `#### Traceability`, three bullets: "Every PRD feature has `Why: @HMW` (Notion page mention, one or more). The HMW mentions its problem; the problem mentions its research insight."; "A feature with no Why goes in "Parked" at the bottom of the PRD."; "Each project's PRD lives in its own Notion space. Workers may draft in `docs/product/`; the Notion page is canonical once pushed." Keep the heading. Matches `ux.md` Deliver "PRD input". | Q | ? (app-AGENTS/documentation.md may restate; not read) |
| prd-65 | §23 Status tracker table. Columns: #, Step, Status, Started, Done, Notes / blockers. Seed rows: "1 \| Brief + PRD draft \| not started"; "…" | Q | U |
| prd-66 | §24 Dependencies: "Reviews, vendors, approvals, people — with owners and dates." | Q | U |
| prd-67 | §25 Risks and assumptions table. Columns: ID, Risk / assumption, Impact if wrong, Test / mitigation, "Threshold (set before test)", Owner | Q | U |
| prd-68 | §26 Open decisions table. Columns: ID, Decision, Default, Blocks, Owner, Due | | U |
| prd-69 | §27 "Quality check before build", eight checkboxes: "Every v1 item traces to a goal and to evidence (or a labeled assumption)"; "Non-goals written"; "Metrics have baseline, target, window"; "Every paid service has cost and fallback"; "Sensitive data inventoried with a deletion path"; "Stop criteria and rollback defined"; "Every [DEFAULT] confirmed or changed"; "Log entry written for every step so far (`task-logs.md`)" | Q | U |
| prd-70 | §28 Decision log table. Columns: ID, Date, Decision, Options, Reason, Evidence, Owner | | U |

**prd.md coverage: 70 items.** 57 Q. 69 U or ? and 1 R (prd-4). The trimmer must keep all section numbers 1–28, all table columns, all seven §17 gates, and all 17 §20 rows with their gates and durations.

## Part 3. ux.md checklist (original 1452 words)

| ID | Rule / requirement / template | Q | Uniq |
|---|---|---|---|
| ux-1 | Header `Status: [DRAFT / FINAL]` | | U |
| ux-2 | Goal: "decide what to build and prove the core flow works for real users. Output is evidence, decisions, and complete flows." Input from `prd.md` (brief, scope). "Flows go to `ui.md`." "Usability testing runs on the coded build, in a loop with UI and build." | Q | U |
| ux-3 | "Phases match the Notion tree in `global/standards/app-AGENTS.md` ("Notion structure"): Discover → Define → Develop → Deliver. Each output below names the Notion page it goes to." | Q | R (SKILL.md:86, app-AGENTS) |
| ux-4 | Overall order: "Discover → Define → Develop (concepts, product logic, IA, flows, validation on test builds and the coded build) → Deliver (prioritize, PRD) → UI screens → coded build → usability test → fix → repeat until pass." | Q | U |
| ux-5 | Logging: "log every step per `task-logs.md`. Every phase gate below also requires its log entry." | Q | R (task-logs.md) |
| ux-6 | §0 Sizing, three tiers: "New product: run all phases."; "New feature: Develop and Deliver, using existing research."; "Redesign / small change: Discover (light), Develop (IA, flows, validation). Record what you skipped and why." | Q | U |
| ux-7 | §1 Principles, five: 1 "Evidence before features." 2 "Design for the user's worst realistic state (tired, distracted, stressed)." 3 "One clear problem at a time." 4 "Separate what research shows from guesses." 5 "For every idea: name the main assumption, the strongest counterargument, and what would prove it wrong." | Q | U |
| ux-8 | Phase 1 Discover goal: "understand the problem well enough to choose what to design. Research only: no HMWs, segments or ideas yet." | Q | U |
| ux-9 | Discover activity: Research plan (questions to answer, methods, participants, recruiting criteria, consent) | | U |
| ux-10 | Discover activity: Interviews, "one fixed script; probe broadly; reframe later. Record consent for each participant." | Q | U |
| ux-11 | Discover activity: Secondary research, "Label each source verified/unverified and rate strength (e.g., peer-reviewed and indexed = strong; blogs = weak)." | Q | U |
| ux-12 | Discover activity: Expert interviews, "domain experts confirm or challenge patterns." | Q | U |
| ux-13 | Discover activity: Current alternatives, "what users use today and why (from interviews). Full competitor analysis waits for Define, once the problem is known." | Q | U |
| ux-14 | Discover activity: Synthesis, "code data (affinity mapping or tagging); score patterns by frequency × severity. A second person checks the coding." | Q | U |
| ux-15 | Discover activity: Saturation check, "stop interviewing when new sessions add no new patterns." | Q | U |
| ux-16 | Discover outputs → Notion: Research Synthesis ("ranked pattern list with evidence strength, combining both sources") → Discover page; "One row per source → Desk Research db."; "One row per participant, incl. expert interviews and current alternatives → User Interviews db." | Q | ? |
| ux-17 | Discover Gate: "coding complete, second coder checked, every source labeled." | Q | U |
| ux-18 | Phase 2 Define goal: "choose the problem, the user, and the positioning." | Q | U |
| ux-19 | Define activity: User definition, "by motivation, behavior, context, coping, and what helped. Avoid demographic personas unless they change the design." | Q | U |
| ux-20 | Define activity: Journey map, "stages, actions, thoughts, feelings, pain points, opportunities. Show loops and drop-offs if users move back and forth." | Q | U |
| ux-21 | Define activity: Jobs to be done (optional), template "When [situation], I want to [motivation], so I can [outcome]." | Q | U |
| ux-22 | Define activity: Problem statement, "one sentence, linked to its research insight." | Q | U |
| ux-23 | Define activity: HMW questions, "turn top needs into "How might we…", each linked to its problem." | Q | U |
| ux-24 | Define activity: Competitive analysis + market gaps, "for the lead problem, who already solves it, how well, where they fail users, and what gap is left." | Q | U |
| ux-25 | Define activity: Opportunity prioritization, "score problems/HMWs by frequency, severity, and whether the product can act on it. Record the scoring rule. Record any business override separately from evidence." | Q | U |
| ux-26 | Define activity: Positioning input, "recommend what the product is and isn't (decision goes in the PRD)." | Q | U |
| ux-27 | Define outputs → Notion (Define children): Users & Journeys (user definition, journey map); Problem Statements + HMW (problem statement, HMWs); Competitive Analysis + Market Gaps (competitor table with gaps); Opportunity Prioritization (ranked problems/HMWs with scoring rule); Positioning (positioning input) | Q | ? |
| ux-28 | Define Gate: "lead problem and positioning recorded in the decision log, with reasons." | Q | U |
| ux-29 | Phase 3 Develop goal: "turn the lead HMWs into concepts, structure them into a product, write complete flows, and prove them with real users. Kill weak ideas cheaply." | Q | U |
| ux-30 | Develop activity: Solution exploration, "3–5 ideas per HMW (sketching, analogies, crazy 8s). Map each to the user it serves." | Q | U |
| ux-31 | Develop activity: Intervention concepts, "shortlist the strongest ideas as concepts: what changes for the user, which HMW it answers, the main assumption behind it." | Q | U |
| ux-32 | Develop activity: Product logic, "the core flow (the single path that delivers the main value, end to end), the rules and states behind it, and the assumption register (what must be true, ranked by impact × likelihood of being wrong)." | Q | U |
| ux-33 | Develop activity: Information architecture, "content inventory, sitemap, navigation model, screen list (each screen with its purpose, the one task it supports, and the data it shows). Card sorting or tree testing only if navigation is uncertain. No wireframes: flows go straight to UI." | Q | U |
| ux-34 | Develop activity: User flows, "core flow first, then onboarding, main screens, secondary features." | Q | U |
| ux-35 | User flows, "Complete every branch": "success, error, empty, offline, cancel, back, first-time use, returning user, no data, too much data, interrupted task." (eleven branches) | Q | U |
| ux-36 | User flows, "Real copy on every step: draft the actual words in the flow, not placeholders." | Q | U |
| ux-37 | Validation: "two kinds, both logged in Validation Findings." | Q | U |
| ux-38 | Concept test (before UI): "code the smallest test build for the top-risk assumption, on a separate branch (core flow only, plain styling). ~5–10 target users, with a separate script from research interviews. Set pass thresholds **before** testing. Throwaway rule: a test build is not the product; after the result, decide keep, rework, or delete, and log it." | Q | R (dev.md Phase 3 restates part) |
| ux-39 | Usability test (on the coded build, after UI): "runs in the build–test loop (`ui.md` Phase 7). Test plan with tasks, success criteria, and participants who match the target state. Moderated, ~5 users per round, on a device, think-aloud. Measure task completion, errors, time on task, self-reported ease (e.g., SEQ or SUS). Rate each issue critical / major / minor. Route fixes: structure or flow → back to IA / User Flows; visual or copy → UI; bug → build. Retest on the fixed build." | Q | U |
| ux-40 | Develop activity: Park list, "failed or unsupported ideas, with evidence that would unpark them." | Q | U |
| ux-41 | Develop activity: Stop or pivot, "if the core flow fails, decide pivot / narrow / stop based on evidence." | Q | U |
| ux-42 | Usability rules (apply in flows and UI), five: "One task per screen; minimal steps to the core action."; "Plain language; no jargon the user didn't use."; "Clear feedback for every action; easy undo and recovery."; "No required typing where a tap will do."; "Engagement check: every streak, reminder, or notification must be justified by the outcome metric, not usage alone. Never punish missed days." | Q | U |
| ux-43 | Develop outputs → Notion (Develop children): Solution Exploration (ideas per HMW); Intervention Concepts (shortlisted concepts); Product Logic (core flow, rules and states, assumption register); Information Architecture (sitemap, navigation, screen list); User Flows (complete flows with every branch and real copy); Validation Findings ("assumption results, concept test results, usability report and issue log per round, park list") | Q | ? |
| ux-44 | Develop Gates: "**Before UI starts:** each top-risk assumption has a yes/no result, and every core-flow branch is written down with real copy."; "**Before release:** core flow passes usability with target users; no open critical issues." | Q | U |
| ux-45 | Phase 4 Deliver goal: "decide what ships in v1 and hand it over." | Q | U |
| ux-46 | Deliver activity: Solution prioritization, "rank validated concepts and features by evidence, impact and effort; mark each keep / later / cut. Record the rule and any business override." | Q | U |
| ux-47 | Deliver activity: PRD input, "each kept feature links to its HMW → Problem → Research insight (direct Notion page links). Features without that chain stay Parked. The PRD itself follows `prd.md`." | Q | R/? (prd §22 Traceability) |
| ux-48 | Deliver activity: "Hand-off to UI (see below)." | Q | U |
| ux-49 | Deliver outputs → Notion (Deliver children): Solution Prioritization ("ranked keep / later / cut list"); PRD ("written by Product from these inputs") | Q | ? |
| ux-50 | Deliver Gate: "v1 scope recorded in the decision log; every kept feature has its trace chain." | Q | U |
| ux-51 | Post-launch (loop back to Discover), three: "Review analytics and feedback per feature."; "Follow-up interviews with active and churned users."; "Add new rows to the Discover dbs, update the Research Synthesis, then rerun Define/Develop for the next feature." Heading is cited by prd §20 row 17. | Q | U |
| ux-52 | Hand-off to UI, five items: "Complete flows with every branch and real copy"; "Sitemap and screen list"; "Decision log entries"; "Accessibility needs found in research"; "Log entry for the handoff written (`task-logs.md`)" | Q | U |
| ux-53 | Template: Assumption register. Columns: ID, Assumption, Impact, Likelihood wrong, Test, "Threshold (set first)", Result, Decision | Q | U |
| ux-54 | Template: Parked list. Columns: Idea, Why parked, Evidence to unpark, Date | | U |
| ux-55 | Template: Usability issue log. Columns: ID, Task, Issue, Severity, Users affected, "Route (flow / UI / build)", Fix, Retested | Q | U |
| ux-56 | Template: Decision log. Columns: ID, Date, Decision, Options, Reason, Evidence, Owner | | U |

**ux.md coverage: 56 items.** 47 Q. 51 U or ?, and 5 R or partly R (ux-3, 5, 38, 47, plus ux-16 and the other Notion-name items marked `?`). Items ux-16, 27, 43, 49 hold the Notion page and db names and cannot be shortened or renamed. The phase names Discover/Define/Develop/Deliver must stay.

## Part 4. dev.md checklist (original 1269 words)

| ID | Rule / requirement / template | Q | Uniq |
|---|---|---|---|
| dev-1 | Header `Status: [DRAFT / FINAL]` | | U |
| dev-2 | Goal: "turn the approved PRD, flows, and UI handoff into a working, tested, releasable product, without losing what was designed or breaking what works." Inputs: `prd.md` (scope, Part B), `ux.md` (flows, test needs), `ui.md` (handoff spec, tokens). "Output goes to release (`prd.md` Part C)." | Q | U |
| dev-3 | Overall order: "technical plan → project setup → (test builds for UX, as needed) → build core flow → build–test loop with UX and UI → rest of v1 → release." | Q | U |
| dev-4 | "This file defines **what** Dev does and **when it's done**. Which model does each step lives in `global/skills/multi-model-pipeline/SKILL.md` §3 (`global/config/models.env`)." No model names live here and none may be added. | Q | R (SKILL.md §3) |
| dev-5 | Logging: "log every step per `task-logs.md`, including branches, commits, and build/test results. A step isn't done until its log entry is written." | Q | R (task-logs.md) |
| dev-6 | §0 Sizing: "New product: run all phases."; "New feature: phases 2 (light), 4–6, 8."; "Bug fix / small change: follow `SKILL.md §8 'Bug triage'` (reproduce → fix → verify → review). Record what you skipped and why." | Q | R (SKILL.md §8) |
| dev-7 | §1 Principles, five: 1 "Build what was approved. Product, flow, or design changes go back to their owner, never decided in code." 2 "The smallest change that works. No speculative features, abstractions, or dependencies." 3 "Tests before polish. Code that doesn't pass checks doesn't get polished." 4 "Never lose work: no force-push, no deleting someone else's branch, no silent overwrite of approved code." 5 "No secrets, user data, or tokens in code, commits, logs, or prompts." | Q | partly R (AGENTS.md rules 3, 6) |
| dev-8 | Phase 1 Technical plan, goal: "decide how to build it before building. This is `prd.md` Part B." | Q | U |
| dev-9 | Phase 1 activities: "Fill `prd.md` §13 (architecture), §14 (data), §15 (infrastructure)."; "Every third-party service: purpose, data it receives, cost now and at 10×, fallback."; "Data inventory: what's stored, where, how long, how it's deleted."; "Name the riskiest technical assumption and how to test it early." | Q | U |
| dev-10 | Phase 1 Output: "Part B complete, reviewed." Gate: "every service has cost + fallback; sensitive data has a deletion path; Product has confirmed nothing in the plan changes scope." | Q | U |
| dev-11 | Phase 2 Project setup, goal: "an empty app that builds, tests, and deploys cleanly. This is `prd.md` §16." | Q | U |
| dev-12 | Phase 2 activities, five: repo structure "as planned in §13 (e.g., `features/`, `components/`, `data/`, `content/`, `tests/`)"; "Tokens from `ui.md` Phase 2 exported into code before any screen is built."; "CI: lint, type check, tests, content validation."; "Environments: development, staging, production. Secrets in a secret manager, never in the repo."; "Read-block list for agents: `node_modules`, `ios/Pods`, `.expo`, `build`, `dist`, `android/.gradle`, lock files." | Q | U (the first four overlap prd §13/15/16) |
| dev-13 | Phase 2 Output "repo, CI, environments." Gate "CI green on the empty app." "Runs in parallel with UI Phase 3 (screens)." | Q | U |
| dev-14 | Phase 3 Test builds (loop with UX), goal: "answer a UX assumption with the cheapest working code. See `ux.md` Develop (concept test)." | Q | U |
| dev-15 | Phase 3 activities: "UX defines the assumption, the task, and the pass threshold."; "Dev builds the smallest version that tests it, on a separate branch (`test/<assumption>`). Core flow only, plain styling."; "UX runs the test and reports the result."; "Decide: keep, rework, or delete. Log it." | Q | U |
| dev-16 | Phase 3 Rule: "a test build is not the product. Nothing from it reaches `main` without going through Phase 5." And "This loop can run several times, at any point after setup." | Q | U |
| dev-17 | Phase 4 Build, goal: "implement the approved scope from the UI handoff." | Q | U |
| dev-18 | Phase 4 activities: "Core flow first, then the rest of v1 (`prd.md` §9)."; "Build only from design-system components and tokens. One-offs need a reason."; "Every state from the handoff: default, pressed, focused, disabled, loading, empty, error, offline, success." (nine states); "Content from versioned files, not hard-coded strings."; "Analytics events from `prd.md` §14, names and counts only."; "Independent features may be built in parallel, one branch each." | Q | U |
| dev-19 | Phase 4 Output "working feature on a branch." Gate "the feature meets its FR acceptance test (`prd.md` §11)." | Q | U |
| dev-20 | Phase 5 Review cascade, goal: "catch defects cheaply before expensive polish. Applies to new builds and contributor branches. Bug fixes and tweaks on existing files follow `SKILL.md §8 'Bug triage'` instead (no polish step unless the tier is Critical ★)." | Q | R (SKILL.md:120) |
| dev-21 | Phase 5 steps, six in order: 1 "Review: security, quality, patterns, defects. Fix what's found." 2 "Architecture review (optional): structure and testability." 3 "Build + tests. If they fail: fix with the cheapest capable model → escalate to review if it's a security or quality issue → retest until green." 4 "Final polish: hard bugs the earlier steps couldn't solve, performance, motion, edge cases." 5 "Build + tests again after polish. Fail → fix → retest." 6 "User approval of the diff." The architecture review step was dropped once before (`critiques/2026-12-04-agy-sonnet.md`); do not drop it. | Q | R (SKILL.md:120 gives a shorter version without the optional architecture review) |
| dev-22 | Phase 5 Rules, three: "Each step edits code the previous step left, so steps run in order, not in parallel."; "Route a failure to the earliest step that can fix it."; "For Swift/native iOS: only a real `xcodebuild` on the Mac counts as a passing build." | Q | U |
| dev-23 | Phase 6 Build–test loop, goal: "the core flow works with real users. See `ui.md` Phase 7 and `ux.md` Develop (usability test)." | Q | U |
| dev-24 | Phase 6 steps, four: 1 "Core flow passes Phase 5." 2 "The user runs usability testing on the build." 3 "Each issue is routed: flow → UX Develop (IA / User Flows); visual or copy → UI; bug → Dev Phase 5." 4 "Fix, rebuild, retest." | Q | U |
| dev-25 | Phase 6 Timebox: "max 3 rounds. If the core flow still fails, go back to UX Develop (stop or pivot), not more polish." | Q | U |
| dev-26 | Phase 7 Contributor integration (Path B), goal: "bring in work from independent contributors without losing either side." | Q | U |
| dev-27 | Phase 7 steps, five: 1 "Read their branch (`muse/*`, `claude/*`) at a pinned commit. Never edit their branch." 2 "Create an integration branch." 3 "Run Phase 5 on the integration branch." 4 "If their change contradicts an approved decision: pause dependent work and ask the user. Redo only affected steps." 5 "User approves the merge." | Q | partly R (AGENTS.md Branches) |
| dev-28 | Phase 8 Release, goal: "ship safely and be able to undo it. See `prd.md` §17–18." | Q | U |
| dev-29 | Phase 8 activities: "Confirm pre-launch gates (§17) that Dev owns: analytics firing in staging, crash reporting live, CI green."; "Tag every production/store build."; "Staged rollout per §18; watch stop criteria."; "Rollback ready: last tagged build, feature flags, reversible migrations or a written forward-fix plan." | Q | U |
| dev-30 | Phase 8 Gate: "user approves the release. Merging is not releasing." | Q | R (AGENTS.md rule 8; SKILL.md, unverified) |
| dev-31 | Phase 9 Maintain, three: "Dependency updates on a schedule, one at a time, each through Phase 5."; "Keep the knowledge graph (Graphify) current after large changes."; "Log every technical decision in the decision log." | Q | U |
| dev-32 | Template: Technical plan checklist, five: "Architecture chosen with reasons (§13)"; "Data inventory with retention and deletion (§14)"; "Every service: cost now, cost at 10×, fallback (§15)"; "Riskiest technical assumption named with a test"; "No scope change vs PRD" | Q | U |
| dev-33 | Template: Change checklist (before asking for approval), seven: "Meets its FR acceptance test"; "Review cascade done; tests green after polish"; "No secrets, user data, or debug code"; "Analytics added where the PRD requires"; "Rollback known"; "Files changed listed with a one-line reason each"; "Log entry written (`task-logs.md`)" | Q | U |
| dev-34 | Template: Bug log. Columns: ID, Found in, Issue, Severity, "Route (fix / review / polish)", Fixed by, Retested | Q | U |
| dev-35 | Template: Release checklist, four: "Gates in `prd.md` §17 owned by Dev pass"; "Build tagged"; "Stop criteria and rollback confirmed"; "User approved release" | Q | U |
| dev-36 | Template: Decision log. Columns: ID, Date, Decision, Options, Reason, Evidence, Owner | | U |

**dev.md coverage: 36 items.** 33 Q. 28 U, 8 R or partly R (dev-4, 5, 6, 7, 20, 21, 27, 30).

## Part 5. ui.md checklist (original 1141 words)

| ID | Rule / requirement / template | Q | Uniq |
|---|---|---|---|
| ui-1 | Header `Status: [DRAFT / FINAL]` | | U |
| ui-2 | Goal: "turn complete flows into a consistent, accessible visual product, build it, test it, and hand it to release without loss. Input comes from `ux.md` (complete flows with copy, screen list). No wireframes: screens are built directly from the design system." | Q | U |
| ui-3 | Overall order: "UX flows → UI screens (from the system) → coded build → usability test → fix → repeat until pass → design QA → release." | Q | U |
| ui-4 | Logging: "log every step per `task-logs.md`. A phase isn't done until its log entry is written." | Q | R (task-logs.md) |
| ui-5 | Precondition: "a design system exists (Phase 2) before screens start. If a project has no system and no time to make one, add a low-fidelity layout step before Phase 3." | Q | U |
| ui-6 | §1 Principles, five: 1 "Build from the system: screens are made of components, components of tokens." 2 "Every visual choice serves the product's emotional goal and the user's state." 3 "Accessibility is a requirement, not a polish step." 4 "Every state is designed, not just the happy path." 5 "Design what engineering can build; check it after it's built." | Q | U |
| ui-7 | Phase 1 Visual direction, goal: "set the look and feel from the positioning." | Q | U |
| ui-8 | Phase 1 activities, five: Brand inputs (name, values, tone of voice, existing assets); Mood boards ("2–3 directions (color, type, imagery, illustration, motion feel)"); Emotional test ("check each direction against the emotional goal (e.g., calm, playful, trustworthy) and the user's likely state"); Mascot / illustration (if any: "character rules, states, do and don't"); "Pick one direction with a recorded reason." | Q | U |
| ui-9 | Phase 1 Output: "chosen direction, mood board, rationale." | Q | U |
| ui-10 | Phase 2 Design system, goal: "a single source of truth for every visual decision." | Q | U |
| ui-11 | Phase 2 Tokens, six: Color ("primitives → semantic (background, surface, text, primary, success, warning, danger). Light and dark mode if supported. Contrast checked."); Typography (families, type scale, line heights, weights); Spacing scale ("e.g., 4 or 8 base"); "Radius, elevation/shadow, borders."; Motion (durations, easing curves); Iconography (style, sizes, stroke) | Q | U |
| ui-12 | Phase 2 Components "(each with variants and states)", five groups: Actions (buttons, icon buttons, links); Inputs (text field, slider, chips, toggles, checkbox, radio, picker); Display (cards, lists, avatars, badges, tags, charts); Navigation (tab bar, header, back, modal, sheet); Feedback (toast, alert, dialog, empty state, loading/skeleton, error) | Q | U |
| ui-13 | Phase 2 "Documentation per component: purpose, anatomy, variants, states, tokens used, accessibility notes, do and don't." | Q | U |
| ui-14 | Phase 2 "Naming: consistent, so tokens map directly to code (e.g., `color.text.primary`, `space.4`)." | Q | U |
| ui-15 | Phase 2 Output: "component library + token file ready to export to code." | Q | U |
| ui-16 | Phase 3 Screens, goal: "apply the system to the complete flows." | Q | U |
| ui-17 | Phase 3 activities: "Core flow screens first, then onboarding, main screens, secondary screens."; "Build only from library components. Any one-off needs a reason (and may become a new component)."; "Layout grid and breakpoints for every supported screen size." | Q | U |
| ui-18 | Phase 3 "Grayscale check: view each core screen in grayscale. If the hierarchy still reads (what to look at first, what to tap), the structure is sound. If not, fix layout before color." | Q | U |
| ui-19 | Phase 3 "Structure check: each screen supports one task from the UX screen list. If a screen needs two, split it or push back to UX." | Q | U |
| ui-20 | Phase 3 Output: "screens for the core flow, ready to code." | Q | U |
| ui-21 | Phase 4 Content and microcopy, goal: "words that help users act." | Q | U |
| ui-22 | Phase 4 items, five: "Start from the copy in the UX flows; refine it in place on the screens."; "Voice and tone guide: how the product sounds in normal, error, and sensitive moments."; "Plain language, short sentences; use the user's own words from research."; "Error messages: what happened, why, what to do next."; "Localization: design for ~30% longer strings; test the longest; avoid text in images; check right-to-left if needed." | Q | U |
| ui-23 | Phase 4 Output: "copy deck or strings file, voice and tone guide." | Q | U |
| ui-24 | Phase 5 Accessibility, "Standard: [e.g., WCAG 2.2 AA]". Checklist, eight: "Text contrast ≥ 4.5:1 (≥ 3:1 for large text and key UI)"; "Tap targets ≥ 44 × 44 pt (iOS) / 48 × 48 dp (Android)"; "Supports system text size up to the largest setting"; "Screen reader labels on every control; logical reading order"; "Color is never the only signal for state"; "Motion respects "reduce motion""; "Focus states visible"; "Forms have labels and clear error association" | Q | U |
| ui-25 | Phase 5 Output: "checklist passed per screen." | Q | U |
| ui-26 | Phase 6 Handoff to build, goal: "nothing lost between design and code." | Q | U |
| ui-27 | Phase 6 Per screen, six: "All states: default, pressed, focused, disabled, loading, empty, error, offline, success."; "Tokens named, not raw values."; "Spacing and layout annotated (or inspectable in the design tool)."; "Motion spec: trigger, duration, easing."; "Edge cases: long text, missing data, slow network, smallest and largest screens."; "Assets exported (icons, illustrations) in required formats and sizes." | Q | U |
| ui-28 | Phase 6 Process, three: "Map design components to code components."; "Walk-through (or a written brief for the coding agent) before build."; "Decisions logged." | Q | U |
| ui-29 | Phase 6 Output: "handoff spec, exported tokens and assets." | Q | U |
| ui-30 | Phase 7 Build–test loop, goal: "get the core flow working and passing usability on real code." | Q | U |
| ui-31 | Phase 7 steps, five: 1 "Code the core flow from the handoff." 2 "Run usability testing on the build (see `ux.md` Develop, usability test)." 3 "Route each issue: flow → UX Develop (IA / User Flows); visual or copy → UI Phase 3/4; bug → build." 4 "Fix, rebuild, retest." 5 "Repeat until the core flow passes with no open critical issues." | Q | U |
| ui-32 | Phase 7 Timebox: "set a maximum number of rounds (e.g., 3). If the core flow still fails, go back to UX Develop (stop or pivot), not more polish." This is not identical to dev.md ("max 3 rounds"). Keep the "(e.g., 3)" and "set a maximum" wording. | Q | U |
| ui-33 | Phase 8 Design QA, goal: "the built product matches the design." | Q | U |
| ui-34 | Phase 8 items, four: "At each build milestone: compare screens against the design."; "Before release: check every platform, light and dark mode, largest text size, smallest screen."; "Log each mismatch with screenshot, design reference, and severity."; "Re-check after fixes." | Q | U |
| ui-35 | Phase 8 Gate (before release): "no open critical mismatches; accessibility checklist passes on the build." | Q | U |
| ui-36 | Phase 9 Maintain the system, three: "Version the design system; keep a changelog."; "New patterns go through review before entering the library."; "Periodic audit: unused components, inconsistencies, drift between design and code." | Q | U |
| ui-37 | Template: Component spec. Columns: Name, Purpose, Variants, States, Tokens, Accessibility notes | | U |
| ui-38 | Template: Handoff checklist, ten: "All states designed"; "Tokens used, no raw values"; "Motion specified"; "Edge cases covered"; "Copy final"; "Assets exported"; "Accessibility checked"; "Grayscale check passed"; "Build brief written"; "Log entry written (`task-logs.md`)" | Q | U |
| ui-39 | Template: Design QA log. Columns: ID, Screen, Platform, Issue, Severity, Screenshot, Design ref, Status | | U |

**ui.md coverage: 39 items.** 35 Q. 38 U, 1 R (ui-4).

## Part 6. Cross-file consistency traps for the trimmer

1. The nine UI states (default, pressed, focused, disabled, loading, empty, error, offline, success) appear in `ui.md` Phase 6 and `dev.md` Phase 4. Keep the same nine in both.
2. The "3 rounds" timebox is "max 3 rounds" in `dev.md` Phase 6 and in prd §20 row 11. In `ui.md` Phase 7 it is "set a maximum number of rounds (e.g., 3)". Do not unify them.
3. Concept-test rules appear in `ux.md` Develop (separate branch, ~5–10 users, thresholds set before testing, keep/rework/delete, log it). `dev.md` Phase 3 adds the branch name `test/<assumption>` and the line "Nothing from it reaches `main` without going through Phase 5". Both have to survive.
4. The `§17` gates and `§18` stop criteria and rollback are re-cited in `dev.md` Phase 8 and in the Release checklist. Shortening `dev.md` is fine only if the `prd.md` pointers stay.
5. Decision log tables are identical in `prd.md`, `ux.md` and `dev.md`. All three must keep all seven columns (ID, Date, Decision, Options, Reason, Evidence, Owner).
6. Dev's model assignment is by pointer only (`SKILL.md` §3, `global/config/models.env`). No model names appear in the four docs and none may be added.

## Coverage count

| File | Original words | Checklist items | Quote-flagged (Q) | Unique (U, or `?` treated as U) | Restates another file (R or partly R) |
|---|---|---|---|---|---|
| prd.md | 2498 | 70 | 57 | 69 | 1 (prd-4) |
| ux.md | 1452 | 56 | 47 | 51 | 5 (ux-3, 5, 38, 47; ux-16 Notion names are `?`) |
| dev.md | 1269 | 36 | 33 | 28 | 8 (dev-4, 5, 6, 7, 20, 21, 27, 30) |
| ui.md | 1141 | 39 | 35 | 38 | 1 (ui-4) |
| **Total** | 6360 | **201** | **172** | | |

Limits of this checklist:
- Uniqueness (U/R) is judged only from the lines of `SKILL.md`, `AGENTS.md` and `app-AGENTS.md` that my greps showed. I did not read `SKILL.md` or `app-AGENTS.md` in full.
- App-repo links into these headings are unchecked, because the greps there needed approval.
