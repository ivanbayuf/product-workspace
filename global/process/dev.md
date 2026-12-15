# Dev Process (general)

Status: [DRAFT / FINAL]

Goal: turn approved PRD, flows, and coded UI into a working, tested, releasable product without losing what was designed or breaking what works. In: `prd.md` (scope, Part B), `ux.md` (flows, test needs), `ui.md` (coded screens, `tokens.json`). Out: release (`prd.md` Part C).

**Overall order:** technical plan → project setup → (UX test builds, as needed) → build core flow → build–test loop with UX/UI → rest of v1 → release.

Defines **what** Dev does and **when it's done**; step models: `global/skills/multi-model-pipeline/SKILL.md` Model menu and Dev playbook (`global/config/models.env`).

**Logging:** per `task-logs.md` (Dev entries); step not done until logged.

## 0. Sizing
- **New product:** all phases.
- **New feature:** phases 2 (light), 4–6, 8.
- **Bug fix / small change:** per the SKILL.md 'Bug fixes' playbook (reproduce → fix → verify → review); record skips/reasons.

## 1. Principles
1. Build what was approved; route product/flow/design changes to owner, never decide in code.
2. Smallest change that works; no speculative features, abstractions, dependencies.
3. Tests before polish: code failing checks isn't polished.
4. Never lose work: no force-push, deleting others' branches, or silent overwrite of approved code.
5. No secrets, user data, tokens in code, commits, logs, prompts.

## Phase 1: Technical plan

**Goal:** decide how to build before building (`prd.md` Part B).

**Activities**
- Fill `prd.md` §13 (architecture), §14 (data), §15 (infrastructure).
- Every third-party service: purpose, data received, cost now/10×, fallback.
- Data inventory: what's stored, where, retention, deletion.
- Name riskiest technical assumption + early test.

**Output:** Part B complete, reviewed.

**Gate:** every service has cost + fallback; sensitive data has deletion path; Product confirmed no scope change.

## Phase 2: Project setup

**Goal:** empty app that builds, tests, deploys cleanly (`prd.md` §16).

**Activities**
- Repo structure per `prd.md` §13 (e.g., `features/`, `components/`, `data/`, `content/`, `tests/`).
- Wire `ui.md` Phase 3 `tokens.json` and components before building remaining screens.
- CI: lint, type check, tests, content validation.
- Environments: development, staging, production; secrets in secret manager, never in repo.
- Agent read-block list: `node_modules`, `ios/Pods`, `.expo`, `build`, `dist`, `android/.gradle`, lock files.

**Output:** repo, CI, environments.

**Gate:** CI green on empty app.

Parallel with UI Phase 4 (remaining pages).

## Phase 3: Test builds (loop with UX)

**Goal:** test UX assumption with cheapest working code (`ux.md` Develop, concept test).

**Activities**
- UX defines assumption, task, pass threshold.
- Dev builds smallest test on separate branch (`test/<assumption>`): core flow only, plain styling.
- UX runs test, reports result.
- Decide: keep, rework, or delete; log it.

**Rule:** test build is not product; nothing reaches `main` without Phase 5. Repeatable anytime after setup.

## Phase 4: Build

**Goal:** implement approved scope alongside coded UI (`ui.md`).

**Activities**
- Core flow first, then rest of v1 (`prd.md` §9).
- Use design-system components/tokens only; one-offs need reason.
- All UI states: default, pressed, focused, disabled, loading, empty, error, offline, success.
- Content from versioned files, not hard-coded strings.
- Analytics events per `prd.md` §14 (names + counts only).
- Parallel branches allowed for independent features (one branch each).
- Prefer one-shot delegated edits (`delegate --tier dev --edit --in <files> ... [--edit-test ...] [--edit-push|--edit-pr]`) in a clean linked worktree so `muse-app` / `gem-app` (or `codex` / `agy` on fallback) write, log, commit, and push directly without manual orchestrator git steps (`--edit-pr` opens a PR only on controlled edits that already passed independent review; native fallback edits push and wait for Phase 5 review before opening the PR).

**Output:** working feature on branch.

**Gate:** meets FR acceptance test (`prd.md` §11).

## Phase 5: Review cascade

**Goal:** catch defects cheaply before expensive polish (new builds + contributor branches). Existing-file bug fixes/tweaks follow the SKILL.md 'Bug fixes' playbook (no polish unless Critical ★).

1. **Review:** security, quality, patterns, defects; fix findings.
2. **Architecture review (optional):** structure + testability.
3. **Build + tests:** if failing, fix → retest (stop debugging after 2 failed fix attempts and escalate per `SKILL.md` §3; `ROUND_LIMIT=2` in code tracks failed review rounds per model).
4. **Final polish (Heavy ★ only):** hard bugs earlier steps couldn't solve, performance, motion, edge cases — stop before `★` (`SKILL.md` G10).
5. **Build + tests again** after polish (when run); fail → fix → retest.
6. **User approval:** a plain summary of what changed; his "merge" approves it.

**Rules**
- Steps run sequentially (each edits prior step's code), not parallel.
- Route failures to earliest step that can fix.
- Swift/native iOS: only real `xcodebuild` on Mac counts as passing.

## Phase 6: Build–test loop (with UX and UI)

**Goal:** core flow works with real users (`ui.md` Phase 6, `ux.md` Develop usability test).

1. Core flow passes Phase 5.
2. User runs usability testing on build.
3. Route issues: flow → UX Develop (IA / User Flows); visual/copy → UI; bug → Dev Phase 5.
4. Fix, rebuild, retest.

**Timebox:** max 3 rounds (usability rounds, separate from `ROUND_LIMIT`=2 failed reviews per model); if core flow still fails, return to UX Develop (stop or pivot), not more polish.

## Phase 7: Contributor integration (Path B)

**Goal:** integrate independent contributor work without losing either side.

1. Review the contributor's PR (`claude/*`, `hermes/work`) as it stands; never edit their branch.
2. Run Phase 5 checks on it.
3. If the change contradicts an approved decision: pause dependent work, ask user; redo affected steps only.
4. Merged on the user's "merge".

## Phase 8: Release

**Goal:** ship safely and be able to undo (`prd.md` §17–18).

**Activities**
- Confirm Dev-owned §17 gates: analytics firing in staging, crash reporting live, CI green.
- Tag every production/store build.
- Staged rollout per §18; watch stop criteria.
- Rollback ready: last tagged build, feature flags, reversible migrations or written forward-fix plan.

**Gate:** user approves release; merging is not releasing.

## Phase 9: Maintain
- Scheduled dependency updates, one at a time, each through Phase 5.
- Update knowledge graph (Graphify) after large changes.
- Log every technical decision in decision log.

## Templates

**Technical plan checklist**
- [ ] Architecture chosen with reasons (§13)
- [ ] Data inventory with retention + deletion (§14)
- [ ] Every service: cost now, cost at 10×, fallback (§15)
- [ ] Riskiest technical assumption named with test
- [ ] No scope change vs PRD

**Change checklist (before asking for approval)**
- [ ] Meets FR acceptance test
- [ ] Review cascade done; tests green post-polish
- [ ] No secrets, user data, debug code
- [ ] Analytics added per PRD
- [ ] Rollback known
- [ ] Changed files listed with 1-line reason each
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
