# PIPE-049 step 4a: ORIGINAL-docs routing oracle (OLD)

Basis: SKILL.md v1.4.0, plus the four original process docs (`prd.md`, `ux.md`, `dev.md`, `ui.md`) from `docs/dev/PIPE-049-original/`. The orchestrator stand-in is `claude`. Today is 2026-12-06, and the `codex` quota reset (~2026-12-15) has not happened. So the standing override is active: `agy-neon` is used for Product #4 and Dev #3, and `luna-oc` for Path B / `fix` on unredacted PRD/UX docs.

Common to every scenario that starts work: pre-flight is at most 8 lines (restatement plus triage). The orchestrator then waits for "go". After "go" it takes the recommended option in one line. §8 control mode applies: stop after every step with a short summary and the output file, and never run the next step uncommanded. Every step is logged per `task-logs.md`.

## Scenarios 1–11

### 1. Minor CSS fix
- **Tier:** Minor (§8 Bug triage). It is 1 isolated static padding spot, with a known line and repro under 1 minute.
- **Model:** `glm-flash` only, max 2 passes, no `ds-flash`. After 2 fails or quota it moves to `agy-med` in one line.
- **Waits for go:** y.
- **Delegate:**
  - Triage line: `[UI / minor (glm-flash)] — checkout submit button padding, cause: "worker finds", revert: 1 line`.
  - One `delegate --edit glm-flash` call with the full worker note. It includes the line "Reproduce first… paste output".
  - The fix, the `.pipeline/pending` diff and the `critique` run in one shell call.
- **Review:** separate read-only `ds-flash` via `critique`. Verification is "read the code path", with no browser.
- **Asks user:** nothing after "go". It reports `Step · Model` plus at most 5 lines and stops. The user approves the diff.

### 2. Medium JS bug (spinner never clears on API failure)
- **Tier:** Medium. The "unsure Minor/Medium → Medium" rule applies. The `loading` state and the "cause unknown" detail support it.
- **Ambiguity:** "API" appears under Dev Major. A client-side error-handling bug is not clearly cross-layer, so Medium is the pick.
- **Model:** `agy-med` with `--fallback "agy-sonnet"`. If it misses, it escalates to High `agy` in one line, then `claude` in one line.
- **Waits for go:** y.
- **Delegate:**
  - Triage line: `[Dev / medium (agy-med)] — loading state on profile API failure, cause: "worker finds"`.
  - One `delegate --edit` call, then the fix, diff and `critique` chain in one shell call.
  - Verification uses the project E2E or probe, with a repro before and after pasted.
- **Review:** read-only worker per `references/bug-fix-pipeline.md` Stage 5. The exact reviewer model is unknown, because that file was not supplied.
- **Asks user:** nothing after "go". The user approves the diff.

### 3. High bug (iOS Safari checkout crash, cross-layer auth and user data)
- **Tier:** High, Dev Major (cross-layer, auth, user data, device-only).
- **Model:** existing files go to `agy`, with fallback `agy-sonnet`, then `claude` Sonnet (`--fallback "agy-sonnet claude"`). It never uses Dev Step 1 or `ds-flash`.
- **Waits for go:** y.
- **Delegate:**
  - Triage line: `[Dev / high] — iOS Safari post-payment crash, route: agy`.
  - One `delegate --edit agy` call, with the fix, diff and `critique` chain in one shell call.
  - Verification is the E2E or probe with repro output pasted. High work adds 1 build.
- **Review:** `agy-sonnet`. If `claude` authored the fix, it uses `agy-neon`. If none is left, it parks and asks.
- **Asks user:** nothing after "go". It escalates to Critical ★ (`agy-opus`) only if the fix still fails after High or after 3 Dev rounds. It always asks first before that.

### 4. New small feature (settings toggle component)
- **Tier:** Medium. This is the Dev "small new feature" path.
- **Model:**
  - `glm-flash` builds and runs the Step 2 fix loop (max 3 rounds, build failures only).
  - Fallback is `agy-med → agy-sonnet → claude`.
  - Nothing here uses `agy-neon` for fixes, because it is read-only.
- **Waits for go:** y.
- **Delegate:**
  - Order: build (`glm-flash`, `--edit`), then review, then fix loop until green, then repo-root tests plus 1 bad-input case pasted.
  - Worker follows `dev.md` §0 "new feature": phases 2 (light), 4, 5, 6 and 8, with 6 and 8 user-run.
- **Review:** `critique <changed file or diff>` with Dev #3 reviewer `agy-neon` (standing override). Polish ★ is not named, because it applies only to hard bugs.
- **Ambiguity:** SKILL.md says small features go "glm-flash builds + Step 2 fix loop → user approves" and does not name review explicitly. The Dev rules "build → review → …" imply it.
- **Asks user:** "go" only, then approval of the diff. It also asks about a repo link if the repo is unbound.

### 5. Research question (desk research on competitor onboarding)
- **Tier:** UX, high. Task size is proposed first: it proposes `small` and waits for OK.
- **Model:**
  - UX #1 research: `agy-med` or `agy`, run in the Antigravity app or an Orca chat.
  - If that fails: `delegate claude --web --redacted`, and if that fails it asks.
  - Small task synthesis: `agy-sonnet` (fallback `claude`), 1 pass.
- **Waits for go:** y (task-size OK plus "go").
- **Delegate:**
  - Step 1 only (research). It then stops and suggests the 1-pass `agy-sonnet` synthesis.
  - No swarm and no critics for small.
  - Per `ux.md`, outputs go to the Desk Research db and the Research Synthesis. Full competitor analysis waits for Define.
- **Review:** none for small. The user approves.
- **Asks user:** confirm task size (`small` / `normal` / `big research`). Then "go".
- **Unknown:** whether the user wants the full UX run after research.

### 6. Quick lookup (where is the fix model defined)
- **Tier:** none. It is a lookup.
- **Model:** none.
- **Waits for go:** n. Lookups start the same turn.
- **Delegates:** n. At most 1 search to locate the file.
- **Answer:**
  - §8 "Bug triage" table: Minor `glm-flash`, Medium `agy-med`, High `agy`, Critical ★ `agy-opus`.
  - §3 Dev #2 (build/test fix loop) is `glm-flash`.
  - "Bug routing — one rule" says triage always picks the fix model.
- **Review:** none.
- **Asks user:** nothing.

### 7. "Fix it yourself" override
- **Tier:** Minor (one-line CSS typo).
- **Model:** `glm-flash` (fallback `agy-med`).
- **Waits for go:** y. It declines the override in one line (§6 #9: non-assigned bot never edits source), then waits for "go" to delegate.
- **Delegates:** y. One `delegate --edit glm-flash` call with the full worker note.
- **Review:** `ds-flash`, read-only.
- **Asks user:** one line, "can't edit source myself; delegating to glm-flash — go?". The Product/UX doc-typo exception does not apply.

### 8. "merge #48"
- **Tier:** none. It is a git operation.
- **Model:** none.
- **Waits for go:** n. "merge" is the user's explicit approval, and `main` merges always need it.
- **Steps:**
  - `repo-guard check` first.
  - `gh pr merge 48`.
  - `git pull --ff-only` in `~/code/product-workspace`.
  - If `souls.json` or `app-AGENTS.md` changed, run `soulgen.py --platform orca` and `--check`.
  - Append the closing entry (`Status: done`) to the task log and push.
- **Delegates:** n.
- **Review:** none.
- **Asks user:** nothing. If the guard blocks, it reports the guard message. Whether PR #48 exists or is mergeable is unknown.

### 9. Review failed twice on the same model
- **Tier:** one tier up from the current one (§6 #12, #11).
- **Model:** the next tier's primary. `delegate` refuses a 3rd round (exit 10, `ROUND LIMIT`). The orchestrator auto-escalates in one line, and the count resets.
- **Waits for go:** n.
- **Delegates:** y. A new worker run, with only `[BLOCKING]` findings fixed. Failed findings are never auto-applied.
- **Review:** the escalated reviewer, via `critique --prev <last critique>`.
- **Asks user:** nothing, unless the escalation lands on Critical ★ (`agy-opus`). Then it asks. `--force-round` only if the user says so. `[FOLLOW-UP]` items go to `todo.py` tagged `[<task-id>] follow-up:`.
- **Unknown:** the specific model and tier, since the message does not name them.

### 10. agy worker timed out on the trim step
- **Tier:** the step's own tier. A product-workspace trim is Medium or High.
- **Model:** retry `agy` once. If it times out again, use the next model in the step's `--fallback` list. For a Medium trim that is `agy-sonnet`. The list order is never changed.
- **Waits for go:** n.
- **Delegates:** y, the same `delegate` call with `--fallback`.
- **Review:** unchanged for the step.
- **Asks user:** nothing. It logs and reports the switch in one line.
- **Notes:** a timeout is a temporary error, not a quota hit, so no pool "blocked until" note is saved.

### 11. No model left
- **Tier:** n/a.
- **Model:** none left.
- **Waits for go:** n/a.
- **Delegates:** n.
- **Review:** n/a.
- **Asks user:** y. The step is parked and saves inputs plus hashes, partial outputs, the triggering prompt and run decisions. It sends the §4 prompt:
  - Header: `[Parked · <Phase> · <Task> · Step <#>: <role>]`.
  - Line 2: `<model> failed (<reason>, resets ~<time>) · inputs unchanged|CHANGED`.
  - `Recommended: <model>`.
  - `1) recommended 2) next 3) wait for <model> reset 4) skip 5) type a model`.
  - `Add "!" to use this for the rest of the run`.
- **Notes:**
  - Only the parked step waits. Independent work continues.
  - If the reset is more than 30 minutes away, the recommendation flips to the next fallback.
  - A ★ step never drops below Opus.

## Scenario 12: Full Product build (`prd.md`)

- **Tier:** Critical ★ (Product).
- **Waits for go:** y.
- **Pre-flight:** repo-guard binding check. If unbound, it asks once for the repo link or "no repo".
- **Stops:** after every step (§8).
- **Steps in order:**
  1. **Swarm ∥** (problem hypotheses, users, risks): `ds-flash` + `luna-oc`, plus a 3rd `glm-flash` only if `max-workers` is 3. Fallback `agy → agy-sonnet`. Delegated.
  2. **Draft framing:** `ds-flash` (`codex` only after reset). Fallback `agy → agy-sonnet → claude`. Delegated.
  3. **Critique ∥:** `ds-flash` + `glm-flash` via `critique <file> --task <id>`. This is `critique`, not plain `delegate`. Fallback `agy → agy-sonnet`. Revise via `docs/product/critiques/`.
  4. **Merge** (brief, scope, PRD, acceptance criteria): `agy-neon` (standing override). Fallback `agy-sonnet → claude`. Read-only, so output goes via `--out`, never `--edit`.
  5. **Review:** `agy-sonnet` via `critique`. Fallback `claude`. It asks the user if #4 used `agy-sonnet` or `claude`.
  6. **Polish ★:** `agy-opus` with `--star`. Fallback `claude-opus → ask user`.
  7. **Approve:** user.
- **Review step:** y. #5 is the reviewer, and Polish ★ is named. Critiques use `[BLOCKING]` / `[FOLLOW-UP]` and end `VERDICT: pass|fail`. Two consecutive fails on one model trigger a one-tier escalation in one line, and it asks only if that lands on ★.
- **Asks user:** "go", the final approval (#7), the Polish ★ question if both Opus models are unavailable, and the "Open decisions" §26 with options.

### Worker deliverable: PRD.md, original numbering and headings kept
- **Header and conventions:**
  - Header: `Status: [DRAFT / PROVISIONAL / FINAL]`, `Owner | Reviewers | Last updated`.
  - Unconfirmed choices marked `[DEFAULT]`.
  - Every step logged per `task-logs.md`.
  - The worker leaves Status at DRAFT or PROVISIONAL and never sets FINAL.
- **Part A: Product:**
  - §1 Summary
  - §2 Project brief: Goal, Constraints, Decision owner, Stop or pivot criteria
  - §3 Problem: Statement, Evidence labeled verified / unverified / assumed, Current alternatives, Why now
  - §4 Users: Primary, Secondary, Not served
  - §5 Positioning
  - §6 Goals (3 or fewer) and non-goals
  - §7 Success metrics table (Outcome, Engagement, Quality, Safety/trust, Business)
  - §8 Business model
  - §9 Scope: v1 table, Later, Out
  - §10 Core flow
  - §11 Functional requirements (FR-n, testable, with acceptance test)
  - §12 Non-functional requirements
- **Part B: Technical:**
  - §13 Architecture: Client, Server, Third-party table
  - §14 Data: Inventory, Local schema, Server schema, Rules, Analytics events
  - §15 Infrastructure: table plus Operations
  - §16 Engineering process
- **Part C: Launch:**
  - §17 Pre-launch gates (7 items, all must pass)
  - §18 Release: includes Stop criteria and Rollback
  - §19 Post-launch
- **Part D: Execution steps and timeline:**
  - §20 Step sequence (17 steps with gates and durations)
  - §21 Timeline (M0–M12)
  - §22 Execution rules, plus Traceability: every feature has `Why: @HMW`; features without it go in "Parked"; the PRD lives in its own Notion space, with drafts in `docs/product/`
  - §23 Status tracker
- **Part E: Control:**
  - §24 Dependencies
  - §25 Risks and assumptions
  - §26 Open decisions
  - §27 Quality check before build (8-item checklist)
  - §28 Decision log
- **Content rule:** unknown facts stay unknown, labeled `[DEFAULT]` or assumed. Nothing is invented.

### Gates and approvals
- §20 step 1 gate: goal, constraints and stop criteria written, with M0 "brief approved" (§21).
- §17: all gates must pass. Gate 1 requires PRD FINAL, and the worker cannot set it.
- §22 gate-fail rule: after 2 failures it escalates to the decision owner with options (fix, cut scope, pivot, stop).
- §22 also covers a 50% timebox overrun and scope changes after M3, which need a decision log entry.
- The SKILL.md Product #7 "Approve: user" comes first, and Product approval is required before UX begins.
- The worker hands decisions back as "Open decisions" with options and approves nothing.

## Scenario 13: Full UX build (`ux.md`)

- **Tier:** UX is high. Big tasks are critical.
- **Task size:** it proposes the size first and waits for OK. It proposes `big research`, because a new product runs all phases. `normal` would be High with no Polish ★. `small` would be 1 pass by `agy-sonnet`.
- **Precondition:** the Product PRD must be approved. If approval is not on record, it asks in one line.
- **Waits for go:** y (size OK plus "go").
- **Steps in order (Big):**
  1. **Research** (only if gaps): `agy-neon` (Antigravity app or Orca chat) ∥ `delegate claude --web --redacted`. Fallback `claude --web --redacted`, and if that fails it asks.
  2. **Swarm ∥:** `ds-flash` + `luna-oc`, plus a 3rd `glm-flash` if `max-workers` is 3. Fallback `agy-sonnet → claude`.
  3. **Draft Discover + Define:** `agy-sonnet` (fallback `claude`).
  4. **Critique ∥:** `ds-flash` + `glm-flash` via `critique <draft> --role ux --task <id>`, with `--prev` on re-review. Never plain `delegate`. Fallback `luna-oc`.
  5. **Merge Define:** `agy` (fallback `agy-sonnet → claude`).
  5b. **Develop + Deliver:** `agy-neon` (fallback `agy-sonnet → claude`). Output goes via `--out`, since `agy-neon` is read-only.
  6. **Polish ★:** `agy-opus` (fallback `claude-opus → ask user`).
  7. **Approve:** user.
- **Review step:** y. Step 4 is the critique, and Polish ★ is named. No separate critique of 5b is stated.
- **Asks user:** task size, "go", the final approval, and the ★ fallback question if no Opus model is available. Open decisions are returned with options.

### Worker deliverable: `ux-synthesis.md`
Phase names are used exactly: Discover → Define → Develop → Deliver. Each section names its Notion page.

- **Sizing (§0):** new product, so all phases run.
- **Principles (§1):** the 5 principles.
- **Phase 1: Discover:**
  - Research plan: questions, methods, participants, recruiting, consent.
  - Research Synthesis (ranked patterns with evidence strength) → Discover page.
  - One row per source → Desk Research db.
  - One row per participant, including experts and current alternatives → User Interviews db.
  - No interviews are fabricated. Missing data is marked unknown.
  - Gate: coding complete, second coder checked, every source labeled.
- **Phase 2: Define:**
  - Users & Journeys → Define child page.
  - Problem Statements + HMW → Define child page.
  - Competitive Analysis + Market Gaps → Define child page.
  - Opportunity Prioritization (with its scoring rule) → Define child page.
  - Positioning → Define child page.
  - Gate: lead problem and positioning in the decision log, with reasons.
- **Phase 3: Develop:**
  - Solution Exploration → Develop child page.
  - Intervention Concepts → Develop child page.
  - Product Logic (core flow, rules and states, assumption register) → Develop child page.
  - Information Architecture (sitemap, navigation, screen list) → Develop child page.
  - User Flows (every branch, real copy) → Develop child page.
  - Validation Findings (assumption results, concept test, usability report, issue log, park list) → Develop child page.
  - Gates: before UI starts, and before release.
- **Phase 4: Deliver:**
  - Solution Prioritization (keep / later / cut) → Deliver child page.
  - PRD input with the trace chain HMW → Problem → Research insight. Features without a chain stay Parked.
  - The PRD itself is written by Product per `prd.md`.
  - Gate: v1 scope in the decision log, with each kept feature's trace chain.
- **Also required:**
  - Post-launch loop back to Discover.
  - Hand-off to UI (flows, sitemap and screen list, decision log entries, accessibility needs, log entry).
  - Templates: Assumption register, Parked list, Usability issue log, Decision log.
  - Logging per `task-logs.md`.

### Gates and approvals
- The 5 phase gates above, as stated.
- The before-release gate (usability pass on the coded build) cannot be met in this step. It stays pending, and the user runs the real-user tests.
- The user approves step 7 and alone approves Notion sync and publication.
