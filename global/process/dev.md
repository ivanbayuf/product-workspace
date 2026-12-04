# Dev Process (general)

Status: [DRAFT / FINAL]

Goal: turn the approved PRD, flows, and UI handoff into a working, tested, releasable product, without losing what was designed or breaking what works. Input comes from `prd.md` (scope, Part B), `ux.md` (flows, test needs), and `ui.md` (handoff spec, tokens). Output goes to release (`prd.md` Part C).

**Overall order:** technical plan → project setup → (test builds for UX, as needed) → build core flow → build–test loop with UX and UI → rest of v1 → release.

This file defines **what** Dev does and **when it's done**. Which model does each step lives in `global/skills/multi-model-pipeline/SKILL.md` §3 (`global/config/models.env`).

**Logging:** log every step per `task-logs.md`, including branches, commits, and build/test results. A step isn't done until its log entry is written.

---

## 0. Sizing
- **New product:** run all phases.
- **New feature:** phases 2 (light), 4–6, 8.
- **Bug fix / small change:** follow `SKILL.md §8 'Bug triage'` (reproduce → fix → verify → review). Record what you skipped and why.

## 1. Principles
1. Build what was approved. Product, flow, or design changes go back to their owner, never decided in code.
2. The smallest change that works. No speculative features, abstractions, or dependencies.
3. Tests before polish. Code that doesn't pass checks doesn't get polished.
4. Never lose work: no force-push, no deleting someone else's branch, no silent overwrite of approved code.
5. No secrets, user data, or tokens in code, commits, logs, or prompts.

---

## Phase 1: Technical plan

**Goal:** decide how to build it before building. This is `prd.md` Part B.

**Activities**
- Fill `prd.md` §13 (architecture), §14 (data), §15 (infrastructure).
- Every third-party service: purpose, data it receives, cost now and at 10×, fallback.
- Data inventory: what's stored, where, how long, how it's deleted.
- Name the riskiest technical assumption and how to test it early.

**Output:** Part B complete, reviewed.

**Gate:** every service has cost + fallback; sensitive data has a deletion path; Product has confirmed nothing in the plan changes scope.

---

## Phase 2: Project setup

**Goal:** an empty app that builds, tests, and deploys cleanly. This is `prd.md` §16.

**Activities**
- Repo structure as planned in §13 (e.g., `features/`, `components/`, `data/`, `content/`, `tests/`).
- Tokens from `ui.md` Phase 2 exported into code before any screen is built.
- CI: lint, type check, tests, content validation.
- Environments: development, staging, production. Secrets in a secret manager, never in the repo.
- Read-block list for agents: `node_modules`, `ios/Pods`, `.expo`, `build`, `dist`, `android/.gradle`, lock files.

**Output:** repo, CI, environments.

**Gate:** CI green on the empty app.

Runs in parallel with UI Phase 3 (screens).

---

## Phase 3: Test builds (loop with UX)

**Goal:** answer a UX assumption with the cheapest working code. See `ux.md` Develop (concept test).

**Activities**
- UX defines the assumption, the task, and the pass threshold.
- Dev builds the smallest version that tests it, on a separate branch (`test/<assumption>`). Core flow only, plain styling.
- UX runs the test and reports the result.
- Decide: keep, rework, or delete. Log it.

**Rule:** a test build is not the product. Nothing from it reaches `main` without going through Phase 5.

This loop can run several times, at any point after setup.

---

## Phase 4: Build

**Goal:** implement the approved scope from the UI handoff.

**Activities**
- Core flow first, then the rest of v1 (`prd.md` §9).
- Build only from design-system components and tokens. One-offs need a reason.
- Every state from the handoff: default, pressed, focused, disabled, loading, empty, error, offline, success.
- Content from versioned files, not hard-coded strings.
- Analytics events from `prd.md` §14, names and counts only.
- Independent features may be built in parallel, one branch each.

**Output:** working feature on a branch.

**Gate:** the feature meets its FR acceptance test (`prd.md` §11).

---

## Phase 5: Review cascade

**Goal:** catch defects cheaply before expensive polish. Applies to new builds and contributor branches. Bug fixes and tweaks on existing files follow `SKILL.md §8 'Bug triage'` instead (no polish step unless the tier is Critical ★).

1. **Review:** security, quality, patterns, defects. Fix what's found.
2. **Architecture review (optional):** structure and testability.
3. **Build + tests.** If they fail: fix with the cheapest capable model → escalate to review if it's a security or quality issue → retest until green.
4. **Final polish:** hard bugs the earlier steps couldn't solve, performance, motion, edge cases.
5. **Build + tests again** after polish. Fail → fix → retest.
6. **User approval** of the diff.

**Rules**
- Each step edits code the previous step left, so steps run in order, not in parallel.
- Route a failure to the earliest step that can fix it.
- For Swift/native iOS: only a real `xcodebuild` on the Mac counts as a passing build.

---

## Phase 6: Build–test loop (with UX and UI)

**Goal:** the core flow works with real users. See `ui.md` Phase 7 and `ux.md` Develop (usability test).

1. Core flow passes Phase 5.
2. The user runs usability testing on the build.
3. Each issue is routed: flow → UX Develop (IA / User Flows); visual or copy → UI; bug → Dev Phase 5.
4. Fix, rebuild, retest.

**Timebox:** max 3 rounds. If the core flow still fails, go back to UX Develop (stop or pivot), not more polish.

---

## Phase 7: Contributor integration (Path B)

**Goal:** bring in work from independent contributors without losing either side.

1. Read their branch (`muse/*`, `claude/*`) at a pinned commit. Never edit their branch.
2. Create an integration branch.
3. Run Phase 5 on the integration branch.
4. If their change contradicts an approved decision: pause dependent work and ask the user. Redo only affected steps.
5. User approves the merge.

---

## Phase 8: Release

**Goal:** ship safely and be able to undo it. See `prd.md` §17–18.

**Activities**
- Confirm pre-launch gates (§17) that Dev owns: analytics firing in staging, crash reporting live, CI green.
- Tag every production/store build.
- Staged rollout per §18; watch stop criteria.
- Rollback ready: last tagged build, feature flags, reversible migrations or a written forward-fix plan.

**Gate:** user approves the release. Merging is not releasing.

---

## Phase 9: Maintain
- Dependency updates on a schedule, one at a time, each through Phase 5.
- Keep the knowledge graph (Graphify) current after large changes.
- Log every technical decision in the decision log.

---

## Templates

**Technical plan checklist**
- [ ] Architecture chosen with reasons (§13)
- [ ] Data inventory with retention and deletion (§14)
- [ ] Every service: cost now, cost at 10×, fallback (§15)
- [ ] Riskiest technical assumption named with a test
- [ ] No scope change vs PRD

**Change checklist (before asking for approval)**
- [ ] Meets its FR acceptance test
- [ ] Review cascade done; tests green after polish
- [ ] No secrets, user data, or debug code
- [ ] Analytics added where the PRD requires
- [ ] Rollback known
- [ ] Files changed listed with a one-line reason each
- [ ] Log entry written (`task-logs.md`)

**Bug log**
| ID | Found in | Issue | Severity | Route (fix / review / polish) | Fixed by | Retested |
|---|---|---|---|---|---|---|

**Release checklist**
- [ ] Gates in `prd.md` §17 owned by Dev pass
- [ ] Build tagged
- [ ] Stop criteria and rollback confirmed
- [ ] User approved release

**Decision log**
| ID | Date | Decision | Options | Reason | Evidence | Owner |
|---|---|---|---|---|---|---|
