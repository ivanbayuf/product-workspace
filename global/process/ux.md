# UX Process (general)

Status: [DRAFT / FINAL]

Goal: decide what to build and prove the core flow works for real users. Output is evidence, decisions, and complete flows. Input comes from `prd.md` (brief, scope). Flows go to `ui.md`. Usability testing runs on the coded build, in a loop with UI and build.

**Overall order:** UX research → define → validate (test builds) → flows → UI screens → coded build → usability test → fix → repeat until pass.

**Logging:** log every step per `task-logs.md`. Every phase gate below also requires its log entry.

---

## 0. Sizing
- **New product:** run all phases.
- **New feature:** phases 3–5, using existing research.
- **Redesign / small change:** phase 1 (light), 4, 5. Record what you skipped and why.

## 1. Principles
1. Evidence before features.
2. Design for the user's worst realistic state (tired, distracted, stressed).
3. One clear problem at a time.
4. Separate what research shows from guesses.
5. For every idea: name the main assumption, the strongest counterargument, and what would prove it wrong.

---

## Phase 1: Discover

**Goal:** understand the problem well enough to choose what to design.

**Activities**
- **Research plan:** questions to answer, methods, participants, recruiting criteria, consent.
- **Interviews:** one fixed script; probe broadly; reframe later. Record consent for each participant.
- **Secondary research:** studies, reports, competitor reviews. Label each source verified/unverified and rate strength (e.g., peer-reviewed and indexed = strong; blogs = weak).
- **Expert interviews:** domain experts confirm or challenge patterns.
- **Current alternatives:** what users use today and why (from interviews). Full competitor analysis waits for Define, once the problem is known.
- **Synthesis:** code data (affinity mapping or tagging); score patterns by frequency × severity. A second person checks the coding.
- **Saturation check:** stop interviewing when new sessions add no new patterns.

**Outputs:** research findings, ranked pattern list with evidence strength, current alternatives.

**Gate:** coding complete, second coder checked, every source labeled.

---

## Phase 2: Define

**Goal:** choose the problem, the user, and the positioning.

**Activities**
- **User definition:** by motivation, behavior, context, coping, and what helped. Avoid demographic personas unless they change the design.
- **Journey map:** stages, actions, thoughts, feelings, pain points, opportunities. Show loops and drop-offs if users move back and forth.
- **Jobs to be done (optional):** "When [situation], I want to [motivation], so I can [outcome]."
- **Problem statement:** one sentence.
- **Competitive analysis + market gaps:** for the lead problem, who already solves it, how well, where they fail users, and what gap is left.
- **HMW questions:** turn top needs into "How might we…"
- **Prioritize:** score by frequency, severity, and whether the product can act on it. Record the scoring rule. Record any business override separately from evidence.
- **Positioning input:** recommend what the product is and isn't (decision goes in the PRD).

**Outputs:** user definition, journey map, problem statement, competitor table with market gaps, ranked HMWs.

**Gate:** lead problem and positioning recorded in the decision log, with reasons.

---

## Phase 3: Ideate and validate

**Goal:** find concepts worth building and kill weak ones cheaply.

**Activities**
- **Ideate:** 3–5 concepts per HMW (sketching, analogies, crazy 8s). Map each to the user it serves.
- **Core flow:** pick the single path that delivers the main value, end to end.
- **Assumption register:** list what must be true. Rank by impact × likelihood of being wrong.
- **Test build:** code the smallest version that tests the assumption, on a separate branch. Core flow only; plain styling, no extra features.
- **Concept test:** ~5–10 target users on the test build, with a separate script from research interviews. Set pass thresholds **before** testing.
- **Throwaway rule:** a test build is not the product. After the result, decide keep, rework, or delete, and log it.
- **Park list:** failed or unsupported ideas, with evidence that would unpark them.
- **Stop or pivot:** if the core flow fails, decide pivot / narrow / stop based on evidence.

**Outputs:** tested concepts, assumption results, parked list, cut feature list.

**Gate:** each top-risk assumption has a yes/no result; scope reflects the results.

---

## Phase 4: Information architecture and flows

**Goal:** structure the product so users find and finish things. No wireframes: flows go straight to UI.

**Activities**
- **Information architecture:** content inventory, sitemap, navigation model. Card sorting or tree testing only if navigation is uncertain.
- **User flows:** core flow first, then onboarding, main screens, secondary features.
- **Complete every branch:** success, error, empty, offline, cancel, back, first-time use, returning user, no data, too much data, interrupted task.
- **Real copy on every step:** draft the actual words in the flow, not placeholders.
- **Screen list:** each screen with its purpose, the one task it supports, and the data it shows.

**Usability rules (apply in flows and UI)**
- One task per screen; minimal steps to the core action.
- Plain language; no jargon the user didn't use.
- Clear feedback for every action; easy undo and recovery.
- No required typing where a tap will do.
- Engagement check: every streak, reminder, or notification must be justified by the outcome metric, not usage alone. Never punish missed days.

**Outputs:** sitemap, complete flow diagrams with copy, screen list.

**Gate (before UI starts):** every core-flow branch is written down with real copy.

---

## Phase 5: Usability testing (on the coded build)

**Goal:** prove the core flow works with real users on real code.

Runs after UI screens are designed and the core flow is coded (see `ui.md` Phase 7, build–test loop).

**Activities**
- **Test plan:** tasks, success criteria, participants who match the target state.
- **Moderated test:** ~5 users per round on a device; think-aloud.
- **Measure:** task completion, errors, time on task, self-reported ease (e.g., SEQ or SUS).
- **Severity rating:** each issue rated critical / major / minor.
- **Route fixes:** structure or flow issue → back to Phase 4. Visual or copy issue → UI. Bug → build.
- **Retest:** next round on the fixed build.

**Outputs:** usability report, issue list with severity and owner.

**Gate (before release):** core flow passes with target users; no open critical issues.

---

## Phase 6: Post-launch (loop back)
- Review analytics and feedback per feature.
- Follow-up interviews with active and churned users.
- Feed findings into Phases 1–3 for the next feature.

---

## Hand-off to UI
- Complete flows with every branch and real copy
- Sitemap and screen list
- Decision log entries
- Accessibility needs found in research
- Log entry for the handoff written (`task-logs.md`)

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
