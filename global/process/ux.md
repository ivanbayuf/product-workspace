# UX Process (general)

Status: [DRAFT / FINAL]

Goal: decide what to build and prove core flow works for real users. In: `prd.md` (brief, scope). Out: evidence, decisions, complete flows (→ `ui.md`). Usability testing runs on coded build in UI/build loop.

**Phases** match `global/standards/app-AGENTS.md` ("Notion structure"): Discover → Define → Develop → Deliver; outputs name target Notion page.

**Overall order:** Discover → Define → Develop (concepts, product logic, IA, flows, validation on test builds + coded build) → Deliver (prioritize, PRD) → UI screens → coded build → usability test → fix → repeat until pass.

**Logging:** per `task-logs.md` (phase gates too).

## 0. Sizing
- **New product:** all phases.
- **New feature:** Develop, Deliver (existing research).
- **Redesign / small change:** Discover (light), Develop (IA, flows, validation); record skips + reasons.

## 1. Principles
1. Evidence before features.
2. Design for user's worst realistic state (tired, distracted, stressed).
3. One clear problem at a time.
4. Separate research findings from guesses.
5. Per idea: main assumption, strongest counterargument, what proves it wrong.

## Phase 1: Discover

**Goal:** understand problem enough to choose what to design. Research only: no HMWs, segments, or ideas yet.

**Activities**
- **Research plan:** questions, methods, participants, recruiting criteria, consent.
- **Interviews:** one fixed script; probe broadly; reframe later; record participant consent.
- **Secondary research:** open and check every source (link, author, year, peer-reviewed or not, key quote); label each verified/unverified, rate strength (e.g., peer-reviewed/indexed = strong; blogs = weak). Never claim indexing/peer review without checking.
- **Expert interviews:** domain experts confirm/challenge patterns.
- **Current alternatives:** what users use today and why (from interviews); full competitor analysis waits for Define once problem is known.
- **Synthesis:** code data (affinity mapping/tagging); score patterns by frequency × severity; second person checks coding.
- **Saturation check:** stop interviewing when new sessions add no new patterns.

**Outputs → Notion**
- Research Synthesis (ranked pattern list, evidence strength, combining both sources) → Discover page.
- One row/source → Desk Research db.
- One row/participant (incl. expert interviews, current alternatives) → User Interviews db.

**Gate:** coding complete, second coder checked, every source labeled.

## Phase 2: Define

**Goal:** choose problem, user, positioning.

**Activities**
- **User definition:** motivation, behavior, context, coping, what helped; avoid demographic personas unless they change design.
- **Journey map:** stages, actions, thoughts, feelings, pain points, opportunities; show loops/drop-offs if users move back and forth.
- **Jobs to be done (optional):** "When [situation], I want to [motivation], so I can [outcome]."
- **Problem statement:** one sentence, linked to research insight.
- **HMW questions:** turn top needs into "How might we…", each linked to its problem.
- **Competitive analysis + market gaps:** for lead problem, who solves it, how well, where they fail users, what gap remains.
- **Opportunity prioritization:** score problems/HMWs by frequency, severity, and product actionability; record the scoring rule; record any business override separately from evidence.
- **Positioning input:** recommend what product is/isn't (decision goes in PRD).

**Outputs → Notion (Define children)**
- Users & Journeys: user definition, journey map.
- Problem Statements + HMW: problem statement, HMWs.
- Competitive Analysis + Market Gaps: competitor table with gaps.
- Opportunity Prioritization: ranked problems/HMWs with scoring rule.
- Positioning: positioning input.

**Gate:** lead problem + positioning in decision log, with reasons.

## Phase 3: Develop

**Goal:** turn lead HMWs into concepts, structure into product, write complete flows, prove with real users; kill weak ideas cheaply.

**Activities**
- **Solution exploration:** 3–5 ideas/HMW (sketching, analogies, crazy 8s); map each to user.
- **Intervention concepts:** shortlist strongest ideas: user change, HMW answered, main assumption.
- **Product logic:** core flow (single end-to-end path delivering main value), rules/states, assumption register (must-be-true items ranked by impact × likelihood wrong).
- **Information architecture:** content inventory, sitemap, navigation model, screen list (purpose, single supported task, data shown); card sorting/tree testing only if navigation uncertain. No wireframes: flows go straight to UI.
- **User flows:** core flow first, then onboarding, main screens, secondary features.
  - **Complete every branch:** success, error, empty, offline, cancel, back, first-time use, returning user, no data, too much data, interrupted task.
  - **Real copy on every step:** actual words in flow, not placeholders.
- **Validation:** two kinds, both logged in Validation Findings.
  - **Concept test (before UI):** smallest test build for top-risk assumption on separate branch (core flow only, plain styling); ~5–10 target users, separate script from research interviews; set pass thresholds **before** testing. Throwaway rule: test build is not product; decide keep, rework, or delete, and log it.
  - **Usability test (on coded build, after UI):** runs in build–test loop (`ui.md` Phase 7). Test plan: tasks, success criteria, target-state participants; moderated, ~5 users/round, on device, think-aloud. Measure task completion, errors, time on task, self-reported ease (e.g., SEQ/SUS). Rate issues critical / major / minor. Route fixes: structure/flow → IA / User Flows; visual/copy → UI; bug → build; retest fixed build.
- **Park list:** failed/unsupported ideas + evidence to unpark.
- **Stop or pivot:** if core flow fails, decide pivot / narrow / stop from evidence.

**Usability rules (apply in flows and UI)**
- One task/screen; minimal steps to core action.
- Plain language; no jargon user didn't use.
- Clear feedback per action; easy undo/recovery.
- No required typing where tap will do.
- Engagement check: justify every streak, reminder, notification by outcome metric, not usage alone; never punish missed days.

**Outputs → Notion (Develop children)**
- Solution Exploration: ideas per HMW.
- Intervention Concepts: shortlisted concepts.
- Product Logic: core flow, rules and states, assumption register.
- Information Architecture: sitemap, navigation, screen list.
- User Flows: complete flows with every branch and real copy.
- Validation Findings: assumption results, concept test results, usability report and issue log per round, park list.

**Gates**
- **Before UI starts:** each top-risk assumption has yes/no result; every core-flow branch written with real copy.
- **Before release:** core flow passes usability with target users; no open critical issues.

## Phase 4: Deliver

**Goal:** decide what ships in v1 and hand over.

**Activities**
- **Solution prioritization:** rank validated concepts/features by evidence, impact, effort; mark keep / later / cut; record rule + any business override.
- **PRD input:** each kept feature links HMW → Problem → Research insight (direct Notion page links); features without chain stay Parked. PRD follows `prd.md`.
- **Hand-off to UI** (below).

**Outputs → Notion (Deliver children)**
- Solution Prioritization: ranked keep / later / cut list.
- PRD: written by Product from these inputs.

**Gate:** v1 scope in decision log; every kept feature has trace chain.

## Post-launch (loop back to Discover)
- Review analytics + feedback per feature.
- Follow-up interviews: active + churned users.
- Add rows to Discover dbs, update Research Synthesis, rerun Define/Develop for next feature.

## Hand-off to UI
- Complete flows (every branch + real copy)
- Sitemap + screen list
- Decision log entries
- Accessibility needs from research
- Handoff log entry written (`task-logs.md`)

## Templates

**Assumption register**
| ID | Assumption | Impact | Likelihood wrong | Test | Threshold (set first) | Result | Decision |
|---|---|---|---|---|---|---|---|

**Parked list**
| Idea | Why parked | Evidence to unpark | Date |
|---|---|---|---|

**Usability issue log**
| ID | Task | Issue | Severity | Users affected | Route (flow / UI / build) | Fix | Retested |
|---|---|---|---|---|---|---|---|

**Decision log**
| ID | Date | Decision | Options | Reason | Evidence | Owner |
|---|---|---|---|---|---|---|
