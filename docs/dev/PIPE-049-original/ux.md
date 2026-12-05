# UX Process (general)

Status: [DRAFT / FINAL]

Goal: decide what to build and prove the core flow works for real users. Output is evidence, decisions, and complete flows. Input comes from `prd.md` (brief, scope). Flows go to `ui.md`. Usability testing runs on the coded build, in a loop with UI and build.

**Phases match the Notion tree** in `global/standards/app-AGENTS.md` ("Notion structure"): Discover → Define → Develop → Deliver. Each output below names the Notion page it goes to.

**Overall order:** Discover → Define → Develop (concepts, product logic, IA, flows, validation on test builds and the coded build) → Deliver (prioritize, PRD) → UI screens → coded build → usability test → fix → repeat until pass.

**Logging:** log every step per `task-logs.md`. Every phase gate below also requires its log entry.

---

## 0. Sizing
- **New product:** run all phases.
- **New feature:** Develop and Deliver, using existing research.
- **Redesign / small change:** Discover (light), Develop (IA, flows, validation). Record what you skipped and why.

## 1. Principles
1. Evidence before features.
2. Design for the user's worst realistic state (tired, distracted, stressed).
3. One clear problem at a time.
4. Separate what research shows from guesses.
5. For every idea: name the main assumption, the strongest counterargument, and what would prove it wrong.

---

## Phase 1: Discover

**Goal:** understand the problem well enough to choose what to design. Research only: no HMWs, segments or ideas yet.

**Activities**
- **Research plan:** questions to answer, methods, participants, recruiting criteria, consent.
- **Interviews:** one fixed script; probe broadly; reframe later. Record consent for each participant.
- **Secondary research:** studies, reports, competitor reviews. Label each source verified/unverified and rate strength (e.g., peer-reviewed and indexed = strong; blogs = weak).
- **Expert interviews:** domain experts confirm or challenge patterns.
- **Current alternatives:** what users use today and why (from interviews). Full competitor analysis waits for Define, once the problem is known.
- **Synthesis:** code data (affinity mapping or tagging); score patterns by frequency × severity. A second person checks the coding.
- **Saturation check:** stop interviewing when new sessions add no new patterns.

**Outputs → Notion**
- Research Synthesis (ranked pattern list with evidence strength, combining both sources) → Discover page.
- One row per source → Desk Research db.
- One row per participant, incl. expert interviews and current alternatives → User Interviews db.

**Gate:** coding complete, second coder checked, every source labeled.

---

## Phase 2: Define

**Goal:** choose the problem, the user, and the positioning.

**Activities**
- **User definition:** by motivation, behavior, context, coping, and what helped. Avoid demographic personas unless they change the design.
- **Journey map:** stages, actions, thoughts, feelings, pain points, opportunities. Show loops and drop-offs if users move back and forth.
- **Jobs to be done (optional):** "When [situation], I want to [motivation], so I can [outcome]."
- **Problem statement:** one sentence, linked to its research insight.
- **HMW questions:** turn top needs into "How might we…", each linked to its problem.
- **Competitive analysis + market gaps:** for the lead problem, who already solves it, how well, where they fail users, and what gap is left.
- **Opportunity prioritization:** score problems/HMWs by frequency, severity, and whether the product can act on it. Record the scoring rule. Record any business override separately from evidence.
- **Positioning input:** recommend what the product is and isn't (decision goes in the PRD).

**Outputs → Notion (Define children)**
- Users & Journeys: user definition, journey map.
- Problem Statements + HMW: problem statement, HMWs.
- Competitive Analysis + Market Gaps: competitor table with gaps.
- Opportunity Prioritization: ranked problems/HMWs with scoring rule.
- Positioning: positioning input.

**Gate:** lead problem and positioning recorded in the decision log, with reasons.

---

## Phase 3: Develop

**Goal:** turn the lead HMWs into concepts, structure them into a product, write complete flows, and prove them with real users. Kill weak ideas cheaply.

**Activities**
- **Solution exploration:** 3–5 ideas per HMW (sketching, analogies, crazy 8s). Map each to the user it serves.
- **Intervention concepts:** shortlist the strongest ideas as concepts: what changes for the user, which HMW it answers, the main assumption behind it.
- **Product logic:** the core flow (the single path that delivers the main value, end to end), the rules and states behind it, and the assumption register (what must be true, ranked by impact × likelihood of being wrong).
- **Information architecture:** content inventory, sitemap, navigation model, screen list (each screen with its purpose, the one task it supports, and the data it shows). Card sorting or tree testing only if navigation is uncertain. No wireframes: flows go straight to UI.
- **User flows:** core flow first, then onboarding, main screens, secondary features.
  - **Complete every branch:** success, error, empty, offline, cancel, back, first-time use, returning user, no data, too much data, interrupted task.
  - **Real copy on every step:** draft the actual words in the flow, not placeholders.
- **Validation:** two kinds, both logged in Validation Findings.
  - **Concept test (before UI):** code the smallest test build for the top-risk assumption, on a separate branch (core flow only, plain styling). ~5–10 target users, with a separate script from research interviews. Set pass thresholds **before** testing. Throwaway rule: a test build is not the product; after the result, decide keep, rework, or delete, and log it.
  - **Usability test (on the coded build, after UI):** runs in the build–test loop (`ui.md` Phase 7). Test plan with tasks, success criteria, and participants who match the target state. Moderated, ~5 users per round, on a device, think-aloud. Measure task completion, errors, time on task, self-reported ease (e.g., SEQ or SUS). Rate each issue critical / major / minor. Route fixes: structure or flow → back to IA / User Flows; visual or copy → UI; bug → build. Retest on the fixed build.
- **Park list:** failed or unsupported ideas, with evidence that would unpark them.
- **Stop or pivot:** if the core flow fails, decide pivot / narrow / stop based on evidence.

**Usability rules (apply in flows and UI)**
- One task per screen; minimal steps to the core action.
- Plain language; no jargon the user didn't use.
- Clear feedback for every action; easy undo and recovery.
- No required typing where a tap will do.
- Engagement check: every streak, reminder, or notification must be justified by the outcome metric, not usage alone. Never punish missed days.

**Outputs → Notion (Develop children)**
- Solution Exploration: ideas per HMW.
- Intervention Concepts: shortlisted concepts.
- Product Logic: core flow, rules and states, assumption register.
- Information Architecture: sitemap, navigation, screen list.
- User Flows: complete flows with every branch and real copy.
- Validation Findings: assumption results, concept test results, usability report and issue log per round, park list.

**Gates**
- **Before UI starts:** each top-risk assumption has a yes/no result, and every core-flow branch is written down with real copy.
- **Before release:** core flow passes usability with target users; no open critical issues.

---

## Phase 4: Deliver

**Goal:** decide what ships in v1 and hand it over.

**Activities**
- **Solution prioritization:** rank validated concepts and features by evidence, impact and effort; mark each keep / later / cut. Record the rule and any business override.
- **PRD input:** each kept feature links to its HMW → Problem → Research insight (direct Notion page links). Features without that chain stay Parked. The PRD itself follows `prd.md`.
- **Hand-off to UI** (see below).

**Outputs → Notion (Deliver children)**
- Solution Prioritization: ranked keep / later / cut list.
- PRD: written by Product from these inputs.

**Gate:** v1 scope recorded in the decision log; every kept feature has its trace chain.

---

## Post-launch (loop back to Discover)
- Review analytics and feedback per feature.
- Follow-up interviews with active and churned users.
- Add new rows to the Discover dbs, update the Research Synthesis, then rerun Define/Develop for the next feature.

---

## Hand-off to UI
- Complete flows with every branch and real copy
- Sitemap and screen list
- Decision log entries
- Accessibility needs found in research
- Log entry for the handoff written (`task-logs.md`)

---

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
