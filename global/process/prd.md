# PRD: Product Requirements (general)

Status: [DRAFT / PROVISIONAL / FINAL]
Owner: [name] | Reviewers: [design, engineering, domain expert, legal] | Last updated: [date]

Use for any product. Replace [brackets]; mark unconfirmed [DEFAULT]. Defines **what** to build and **how it ships**; research/design in `ux.md`, `ui.md`.

**Logging:** per `task-logs.md`; a step isn't done until its log entry is written.

**Small-work fast lane (`SKILL.md` §3 Light / small feature):** require only goal + scope, relevant evidence (or labeled assumption), acceptance check, implementation, and verification — skip full PRD sections, discovery, and launch planning unless risk warrants them.

## Part A: Product

### 1. Summary
2–3 sentences: problem, user, solution, what it is not.

### 2. Project brief
- **Goal:** [outcome]
- **Constraints:** time [ ], budget [ ], team [ ], platforms [ ]
- **Decision owner:** [name]
- **Stop or pivot criteria:** [evidence to stop, narrow, or pivot]

### 3. Problem
- **Statement:** one sentence: user's problem, not solution.
- **Evidence:** [source] — verified / unverified / assumed.
- **Current alternatives:** what users do today, where it fails.
- **Why now:** [reason]

### 4. Users
- **Primary:** motivation, behavior, context; demographics only if they change design.
- **Secondary / stakeholders:** [e.g., admins, partners, reviewers]
- **Not served:** [explicitly excluded users]

### 5. Positioning
- Product is: [one line]
- Product is not: [one line]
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

Label self-reported measures as self-reported. Business metrics ≠ proof of value.

### 8. Business model
- Pricing: [free / freemium / subscription / one-time]
- Free vs paid; what must always be free (e.g., safety features).
- Revisit point: [when to review pricing, with what data].

### 9. Scope
**v1 (must have)** — smallest set delivering core value end to end.

| # | Capability | Goal it serves | Evidence or assumption |
|---|---|---|---|
| 1 | | | |

**Later (could have)** — with evidence to unpark each.
**Out (will not have)** — with reason.

### 10. Core flow
Step by step; per step: success outcome, failure state.

### 11. Functional requirements

| ID | Requirement (testable) | Goal | Acceptance test |
|---|---|---|---|
| FR-1 | [e.g., User completes core action in 3 taps or fewer] | G1 | [test] |

### 12. Non-functional requirements
- **Platforms:** [OS, versions, devices]
- **Performance:** [cold start, response time] on [reference device]
- **Offline:** [what works without network]
- **Accessibility:** [standard, e.g., WCAG 2.2 AA]
- **Localization:** [languages, formats, text expansion]
- **Security & privacy:** [baseline]
- **Availability:** [uptime target, if server]

## Part B: Technical

### 13. Architecture

**Client**
- Framework: [choice — reason].
- Language: [e.g., TypeScript strict]
- Structure: [e.g., `features/`, `components/`, `data/`, `content/`, `tests/`]
- State: [tool]. Rule: database is source of truth.
- Navigation: [tool, structure]
- Local storage: [engine, encryption, migrations]
- Notifications: [local / push]
- Content: versioned files, not hard-coded strings.

**Server (if needed)**
- Approach: [none in v1 / BaaS / custom API] — reason.
- API: [REST / GraphQL], versioning rule.
- Auth: [method], token lifetime, refresh storage.
- Authorization: users access own data only (e.g., row-level security); no service keys in client.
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
  id          TEXT PRIMARY KEY   (uuid)
  created_at  INTEGER NOT NULL   (unix ms)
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
- Numbered, tested migrations; no silent data loss.
- Indexes for every core-flow query.
- Encrypt in transit (TLS) and at rest; sensitive fields encrypted on device.
- Analytics: event names + counts only; no free text or sensitive values.
- Crash reports/logs scrub user content, tokens, passwords.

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
- Secrets in secret manager, never in repo.
- Daily backups; monthly restore test.
- Alerts: uptime, error rate, crash rate, cost.
- Two-factor auth on every provider account.
- Don't build for scale you haven't reached.

### 16. Engineering process
- Protected main branch; PRs need review + passing CI.
- CI: lint, type check, tests, content validation.
- Tests: unit (logic), integration (data), end-to-end (core flow).
- Tagged release per production/store build.
- Definition of done: tested, reviewed, analytics added, rollback known.

## Part C: Launch

### 17. Pre-launch gates (all must pass)
1. PRD FINAL; scope locked.
2. Core flow passes usability test (`ux.md`).
3. Design QA passed per platform (`ui.md`).
4. Domain-expert sign-off for sensitive areas (health, money, children, personal data).
5. Legal/data check per launch market (qualified advice; not legal advice).
6. Analytics firing in staging for every success metric.
7. Support content ready: help, FAQ, contact route, verified/dated emergency info.

### 18. Release
1. Internal build → internal testers.
2. Beta: small group, monitored daily (crashes, drop-off, errors, safety).
3. Store/production submission; listing makes no claims evidence doesn't support.
4. Staged rollout: [DEFAULT: 10%], expand only if metrics hold.

**Stop criteria (pause if any)**
- Crash-free sessions below [target]
- Error rate above [target]
- Any data exposure or security incident
- Any unhandled safety incident
- Store/platform policy notice

**Rollback**
- Revert to last tagged build; know each platform's rollback time.
- Feature flags to disable features without release.
- Reversible migrations, or forward-fix plan written pre-release.

### 19. Post-launch
- Daily [2 weeks]: crashes, errors, safety, support.
- Weekly: engagement, drop-off, feature use.
- After [period]: outcome review per user and feature.
- Each feature: keep, change, or cut — logged in decision log.

## Part D: Execution steps and timeline

Defines **what** each agent does, **order**, and **timing**. Durations: [DEFAULT] for solo builder with AI-assisted coding; adjust in project brief.

### 20. Step sequence

| # | Step | Owner | Follow | Input | Output | Gate to move on | Duration [DEFAULT] |
|---|---|---|---|---|---|---|---|
| 1 | Project brief + PRD draft (Part A) | prd | `prd.md` | Idea, constraints | Brief, PRD v0.1 (PROVISIONAL) | Goal, constraints, stop criteria written | 2–3 days |
| 2 | Discover | ux | `ux.md` Discover | Brief | Ranked patterns, current alternatives | Coding done, sources labeled | 2–3 weeks |
| 3 | Define | ux | `ux.md` Define | Patterns | Problem, competitor table + market gaps, HMWs, positioning input | Positioning + lead problem logged | 1 week |
| 4 | Update PRD scope | prd | `prd.md` Part A | Define outputs | PRD v0.2: v1 scope, metrics | Every v1 item traces to goal + evidence | 2–3 days |
| 5 | Develop: concepts + validate (test builds) | ux | `ux.md` Develop | PRD scope | Assumption results, cut list | Top assumptions have results | 2 weeks |
| 6 | Technical plan (Part B) | dev | `prd.md` Part B, `dev.md` P1 | Validated scope | Architecture, data, infra, costs | Every service has cost + fallback | 3–5 days |
| 7 | Develop: IA + flows | ux | `ux.md` Develop | Validated scope | Complete flows + copy, screen list | Every core branch written with copy | 1 week |
| 8 | Visual direction + pilot + design system | ui | `ui.md` P1–3 | Positioning, references | Approved coded pilot, `tokens.json`, components | Pilot approved; core components + lint scripts exist | 1–2 weeks (parallel with 6–7; skip if system exists) |
| 9 | Remaining pages + polish + accessibility | ui | `ui.md` P4–5 | Flows, design system | Coded screens, lint + accessibility pass | Lint, contrast & WCAG 2.2 AA checks pass | 1–2 weeks |
| 10 | Project setup | dev | `prd.md` §16, `dev.md` P2 | Technical plan | Repo, CI, environments | CI green on empty app | 2–3 days (parallel with 9) |
| 11 | Build–test loop | dev + ux + ui | `ui.md` P6, `ux.md` Develop (usability test) | Coded screens + flows | Working core flow | Core flow passes usability; no critical issues | 3–5 weeks (max 3 test rounds) |
| 12 | Rest of v1 scope | dev + ui | `prd.md` §9 | Passing core flow | All v1 features | Each feature meets FR acceptance test | 2–4 weeks |
| 13 | Design QA | ui | `ui.md` P7 | Feature-complete build | QA log | No critical mismatches | 3–5 days |
| 14 | Pre-launch gates | launch | `prd.md` §17 | QA-passed build | Sign-offs, analytics live | All §17 gates pass | 1–2 weeks (start reviews in step 12) |
| 15 | Beta | launch | `prd.md` §18 | Gated build | Beta report | No open safety issue; crash-free at target | 2 weeks |
| 16 | Store submission + staged rollout | launch | `prd.md` §18 | Beta-passed build | Live product | Stop criteria not triggered | 1–2 weeks |
| 17 | Post-launch review | launch + ux | `prd.md` §19, `ux.md` Post-launch | Live data | Keep / change / cut per feature | Outcome review done | Ongoing; first review at [6] weeks |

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

Fill real dates: `M0 = [date]`, then add durations.

### 22. Execution rules
- **One step at a time per agent.** Start only when input exists and prior gate passed (or skip logged).
- **Parallel only where marked;** else sequential.
- **Gate fails:** stay in step, fix, recheck. Fails twice → escalate to decision owner (fix, cut scope, pivot, stop).
- **Timebox overrun:** at +50% overrun, stop and report: why, what's left, proposal (cut, extend, simplify).
- **Long-lead items start early:** book expert, legal, store-policy reviews at M1 (outside waits), not step 14.
- **Scope changes** after M3 need decision log entry + updated timeline.
- **Status updates:** after each step, update step table status (not started / in progress / done / blocked) + milestone date.

#### Traceability
- Every PRD feature has `Why: @HMW` (≥1 Notion page mention); HMW mentions problem; problem mentions research insight.
- Feature with no Why goes in "Parked" at PRD bottom.
- Project PRD lives in its Notion space and the Notion page is always canonical; worker drafts stay in their delegate output file, and `docs/product/` is a read-only mirror refreshed from Notion daily or on "sync git".

### 23. Status tracker

| # | Step | Status | Started | Done | Notes / blockers |
|---|---|---|---|---|---|
| 1 | Brief + PRD draft | not started | | | |
| … | … | | | | |

## Part E: Control

### 24. Dependencies
Reviews, vendors, approvals, people — owners and dates.

### 25. Risks and assumptions

| ID | Risk / assumption | Impact if wrong | Test / mitigation | Threshold (set before test) | Owner |
|---|---|---|---|---|---|

### 26. Open decisions

| ID | Decision | Default | Blocks | Owner | Due |
|---|---|---|---|---|---|

### 27. Quality check before build
- [ ] Every v1 item traces to goal + evidence (or labeled assumption)
- [ ] Non-goals written
- [ ] Metrics have baseline, target, window
- [ ] Every paid service has cost + fallback
- [ ] Sensitive data inventoried with deletion path
- [ ] Stop criteria + rollback defined
- [ ] Every [DEFAULT] confirmed or changed
- [ ] Log entry written per step so far (`task-logs.md`)

### 28. Decision log
| ID | Date | Decision | Options | Reason | Evidence | Owner |
|---|---|---|---|---|---|---|
