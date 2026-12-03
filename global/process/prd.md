# PRD: Product Requirements (general)

Status: [DRAFT / PROVISIONAL / FINAL]
Owner: [name] | Reviewers: [design, engineering, domain expert, legal] | Last updated: [date]

Use this for any product. Replace [brackets]. Mark unconfirmed choices as [DEFAULT]. This file defines **what** to build and **how it ships**. How it's researched and designed lives in `ux.md` and `ui.md`.

**Logging:** log every step per `task-logs.md`. A step isn't done until its log entry is written.

---

## Part A: Product

### 1. Summary
Two or three sentences: the problem, the user, the solution, and what it is not.

### 2. Project brief
- **Goal:** [outcome]
- **Constraints:** time [ ], budget [ ], team [ ], platforms [ ]
- **Decision owner:** [name]
- **Stop or pivot criteria:** [evidence that would make you stop, narrow, or pivot]

### 3. Problem
- **Statement:** one sentence about the user's problem, not the solution.
- **Evidence:** [source] — verified / unverified / assumed.
- **Current alternatives:** what users do today and where it fails.
- **Why now:** [reason]

### 4. Users
- **Primary:** described by motivation, behavior, and context. Demographics only if they change the design.
- **Secondary / stakeholders:** [e.g., admins, partners, reviewers]
- **Not served:** [explicitly excluded users]

### 5. Positioning
- What the product is: [one line]
- What it is not: [one line]
- Differentiator vs alternatives: [one line, with evidence]

### 6. Goals and non-goals
**Goals (3 or fewer)**
1. [goal]

**Non-goals**
- [excluded outcome or feature]

### 7. Success metrics

| Type | Metric | Baseline | Target | Window | Measured by |
|---|---|---|---|---|---|
| Outcome (primary) | [what changes for the user] | | | | |
| Engagement | [core action per user per week] | | | | |
| Quality | [crash-free sessions, error rate] | | | | |
| Safety / trust | [incidents, flags, reports] | | Monitor | | |
| Business | [installs, conversion, revenue] | | | | |

Label self-reported measures as self-reported. Business metrics are not proof of value.

### 8. Business model
- Pricing: [free / freemium / subscription / one-time]
- What's free vs paid, and what must always be free (e.g., safety features).
- Revisit point: [when you'll review pricing, with what data].

### 9. Scope
**v1 (must have)** — smallest set that delivers the core value end to end.

| # | Capability | Goal it serves | Evidence or assumption |
|---|---|---|---|
| 1 | | | |

**Later (could have)** — with the evidence that would unpark each.
**Out (will not have)** — with the reason.

### 10. Core flow
Step by step. For each step: success outcome and failure state.

### 11. Functional requirements

| ID | Requirement (testable) | Goal | Acceptance test |
|---|---|---|---|
| FR-1 | [e.g., User completes the core action in 3 taps or fewer] | G1 | [test] |

### 12. Non-functional requirements
- **Platforms:** [OS and versions, devices]
- **Performance:** [cold start, response time] on [reference device]
- **Offline:** [what works without network]
- **Accessibility:** [standard, e.g., WCAG 2.2 AA]
- **Localization:** [languages, formats, text expansion]
- **Security & privacy:** [baseline]
- **Availability:** [uptime target, if server]

---

## Part B: Technical

### 13. Architecture

**Client**
- Framework: [e.g., React Native + Expo / native / web] — reason.
- Language: [e.g., TypeScript strict]
- Structure: [e.g., `features/`, `components/`, `data/`, `content/`, `tests/`]
- State: [tool]. Rule: database is the source of truth.
- Navigation: [tool, structure]
- Local storage: [engine, encryption, migrations]
- Notifications: [local / push]
- Content: versioned files, not hard-coded strings.

**Server (if needed)**
- Approach: [none in v1 / backend-as-a-service / custom API] — reason.
- API: [REST / GraphQL], versioning rule.
- Auth: [method], token lifetime, refresh storage.
- Authorization: users access only their own data (e.g., row-level security). No service keys in the client.
- Jobs: [queue / scheduler, if any]

**Third-party services**

| Service | Purpose | Data it receives | Sensitive data allowed? | Cost | Fallback |
|---|---|---|---|---|---|

### 14. Data

**Inventory**

| Data | Purpose | Stored where | Sensitive? | Retention | Deletion |
|---|---|---|---|---|---|

**Local schema (example)**
```
[table]
  id          TEXT PRIMARY KEY   -- uuid
  created_at  INTEGER NOT NULL   -- unix ms
  updated_at  INTEGER NOT NULL
  [field]     [type] [constraint]
```

**Server schema (example)**
```
users
  id          UUID PRIMARY KEY
  email       TEXT UNIQUE NOT NULL
  created_at  TIMESTAMPTZ NOT NULL
  deleted_at  TIMESTAMPTZ NULL

[table]
  id          UUID PRIMARY KEY
  user_id     UUID REFERENCES users(id) ON DELETE CASCADE
  [field]     [type]
```

**Rules**
- Numbered, tested migrations. No silent data loss.
- Indexes for every query the core flow makes.
- Encryption in transit (TLS) and at rest; sensitive fields encrypted on device.
- Analytics: event names and counts only. No free text or sensitive values.
- Crash reports and logs scrub user content, tokens, and passwords.

**Analytics events**

| Event | Properties | Metric it feeds |
|---|---|---|

### 15. Infrastructure

| Area | Choice | Why | Cost now | Cost at 10× | Fallback |
|---|---|---|---|---|---|
| Source control | | | | | |
| CI | | | | | |
| Builds | | | | | |
| Hosting | | | | | |
| Database | | | | | |
| File storage | | | | | |
| Auth | | | | | |
| Crash reporting | | | | | |
| Analytics | | | | | |
| Feature flags / remote config | | | | | |
| Email / SMS | | | | | |

**Operations**
- Environments: development, staging, production.
- Secrets in a secret manager, never in the repo.
- Daily backups; restore tested monthly.
- Alerts: uptime, error rate, crash rate, cost.
- Two-factor auth on every provider account.
- Don't build for scale you haven't reached.

### 16. Engineering process
- Protected main branch; pull requests need review and passing CI.
- CI: lint, type check, tests, content validation.
- Tests: unit (logic), integration (data), end-to-end (core flow).
- Tagged release for every production/store build.
- Definition of done: tested, reviewed, analytics added, rollback known.

---

## Part C: Launch

### 17. Pre-launch gates (all must pass)
1. PRD marked FINAL; scope locked.
2. Core flow passes usability test (see `ux.md`).
3. Design QA passed on each platform (see `ui.md`).
4. Domain-expert sign-off for any sensitive area (health, money, children, personal data).
5. Legal and data check for each launch market (qualified advice; this is not legal advice).
6. Analytics firing in staging for every success metric.
7. Support content ready: help, FAQ, contact route, emergency info verified and dated.

### 18. Release
1. Internal build → internal testers.
2. Beta: small group, monitored daily (crashes, drop-off, errors, safety).
3. Store/production submission. Listing makes no claims the evidence doesn't support.
4. Staged rollout: [DEFAULT: 10%], expand only if metrics hold.

**Stop criteria (pause if any)**
- Crash-free sessions below [target]
- Error rate above [target]
- Any data exposure or security incident
- Any safety incident not handled
- Store/platform policy notice

**Rollback**
- Revert to last tagged build; know each platform's rollback time.
- Feature flags to turn features off without a release.
- Migrations reversible, or a forward-fix plan written before release.

### 19. Post-launch
- Daily for [2 weeks]: crashes, errors, safety, support.
- Weekly: engagement, drop-off, feature use.
- After [period]: outcome review per user and per feature.
- Each feature: keep, change, or cut — logged in the decision log.

---

## Part D: Execution steps and timeline

This part tells each agent **what to do, in what order, and when**. Durations are [DEFAULT] for a solo builder using AI-assisted coding. Adjust them in the project brief.

### 20. Step sequence

| # | Step | Owner | Follow | Input | Output | Gate to move on | Duration [DEFAULT] |
|---|---|---|---|---|---|---|---|
| 1 | Project brief + PRD draft (Part A) | prd | `prd.md` | Idea, constraints | Brief, PRD v0.1 (PROVISIONAL) | Goal, constraints, stop criteria written | 2–3 days |
| 2 | Discover | ux | `ux.md` P1 | Brief | Ranked patterns, competitor table | Coding done, sources labeled | 2–3 weeks |
| 3 | Define | ux | `ux.md` P2 | Patterns | Problem, HMWs, positioning input | Positioning + lead problem logged | 1 week |
| 4 | Update PRD scope | prd | `prd.md` Part A | Define outputs | PRD v0.2: v1 scope, metrics | Every v1 item traces to goal + evidence | 2–3 days |
| 5 | Ideate + validate (test builds) | ux | `ux.md` P3 | PRD scope | Assumption results, cut list | Top assumptions have results | 2 weeks |
| 6 | Technical plan (Part B) | prd | `prd.md` Part B | Validated scope | Architecture, data, infra, costs | Every service has cost + fallback | 3–5 days |
| 7 | Flows | ux | `ux.md` P4 | Validated scope | Complete flows + copy, screen list | Every core branch written with copy | 1 week |
| 8 | Visual direction + design system | ui | `ui.md` P1–2 | Positioning | Tokens, components | Core components exist | 1–2 weeks (parallel with 6–7; skip if system exists) |
| 9 | Screens + copy + accessibility + handoff | ui | `ui.md` P3–6 | Flows, system | Core screens, handoff spec | Grayscale + accessibility checks pass | 1–2 weeks |
| 10 | Project setup | build | `prd.md` §16 | Technical plan | Repo, CI, environments | CI green on empty app | 2–3 days (parallel with 9) |
| 11 | Build–test loop | build + ux + ui | `ui.md` P7, `ux.md` P5 | Handoff | Working core flow | Core flow passes usability; no critical issues | 3–5 weeks (max 3 test rounds) |
| 12 | Rest of v1 scope | build + ui | `prd.md` §9 | Passing core flow | All v1 features | Each feature meets its FR acceptance test | 2–4 weeks |
| 13 | Design QA | ui | `ui.md` P8 | Feature-complete build | QA log | No critical mismatches | 3–5 days |
| 14 | Pre-launch gates | launch | `prd.md` §17 | QA-passed build | Sign-offs, analytics live | All §17 gates pass | 1–2 weeks (start reviews during step 12) |
| 15 | Beta | launch | `prd.md` §18 | Gated build | Beta report | No open safety issue; crash-free at target | 2 weeks |
| 16 | Store submission + staged rollout | launch | `prd.md` §18 | Beta-passed build | Live product | Stop criteria not triggered | 1–2 weeks |
| 17 | Post-launch review | launch + ux | `prd.md` §19, `ux.md` P6 | Live data | Keep / change / cut per feature | Outcome review done | Ongoing; first review at [6] weeks |

**Default total:** about 18–26 weeks from brief to staged rollout.

### 21. Timeline

| Week | Main work | Parallel work | Milestone |
|---|---|---|---|
| 0 | Brief, PRD v0.1 | — | M0: brief approved |
| 1–3 | Discover | Book expert/legal reviews early | M1: research synthesized |
| 4 | Define, PRD v0.2 | — | M2: positioning decided |
| 5–6 | Ideate + validate | Technical plan | M3: scope validated |
| 7 | Flows | Design system, project setup | M4: flows complete |
| 8–9 | Screens + handoff | Project setup | M5: core screens ready |
| 10–14 | Build–test loop | — | M6: core flow passes usability |
| 15–18 | Rest of v1 | Start pre-launch reviews | M7: feature complete |
| 19 | Design QA | Analytics check in staging | M8: QA passed |
| 20–21 | Pre-launch gates | Store listing, support content | M9: gates passed |
| 22–23 | Beta | — | M10: beta passed |
| 24–25 | Submission + staged rollout | — | M11: live |
| 25+ | Monitoring, post-launch review | Next-feature discovery | M12: first outcome review |

Fill in real dates: `M0 = [date]`, then add durations.

### 22. Execution rules
- **One step at a time per agent.** Don't start a step until its input exists and the previous gate has passed (or the skip is logged).
- **Parallel only where marked.** Everything else is sequential.
- **Gate fails:** stay in the step, fix, and recheck. If it fails twice, escalate to the decision owner with options (fix, cut scope, pivot, stop).
- **Timebox overrun:** if a step runs over by 50%, stop and report: why, what's left, and a proposal (cut, extend, or simplify).
- **Long-lead items start early:** expert, legal, and store-policy reviews have outside waits. Book them at M1, not at step 14.
- **Scope changes** after M3 need a decision log entry and an updated timeline.
- **Status updates:** after each step, update the step table status (not started / in progress / done / blocked) and the milestone date.

#### Traceability
- Each project's PRD and phase docs (Product → UX → UI → Dev) live in that project's own Notion space, linked from its root page. The root page is the single entry point — do not duplicate doc content in git or chat.
- If a project already has a prd.md (lowercase-kebab, under `<app>/docs/product/`), flag it and do not delete or modify it. Report its path and ask the user what to do.
- When a phase doc is published to Notion, update the link on the project's Notion root page on the user's "push", after review. Never auto-push or auto-edit Notion before review.

### 23. Status tracker

| # | Step | Status | Started | Done | Notes / blockers |
|---|---|---|---|---|---|
| 1 | Brief + PRD draft | not started | | | |
| … | … | | | | |

---

## Part E: Control

### 24. Dependencies
Reviews, vendors, approvals, people — with owners and dates.

### 25. Risks and assumptions

| ID | Risk / assumption | Impact if wrong | Test / mitigation | Threshold (set before test) | Owner |
|---|---|---|---|---|---|

### 26. Open decisions

| ID | Decision | Default | Blocks | Owner | Due |
|---|---|---|---|---|---|

### 27. Quality check before build
- [ ] Every v1 item traces to a goal and to evidence (or a labeled assumption)
- [ ] Non-goals written
- [ ] Metrics have baseline, target, window
- [ ] Every paid service has cost and fallback
- [ ] Sensitive data inventoried with a deletion path
- [ ] Stop criteria and rollback defined
- [ ] Every [DEFAULT] confirmed or changed
- [ ] Log entry written for every step so far (`task-logs.md`)

### 28. Decision log
| ID | Date | Decision | Options | Reason | Evidence | Owner |
|---|---|---|---|---|---|---|
