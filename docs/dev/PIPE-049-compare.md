# PIPE-049 step 4c: OLD vs NEW behavior comparison

Inputs read in full: `PIPE-049-route-old.md`, `PIPE-049-route-new.md`, `PIPE-049-scenarios.md`, `PIPE-049-review-final.md`. This comparison is read-only and no other file was touched.

Both runs use the same basis: SKILL.md v1.4.0, stand-in `claude`, date 2026-12-06, and the `codex` override still active. The common rules are the same in both runs: pre-flight of at most 8 lines, wait for "go", §8 stop after every step, and logging per `task-logs.md`.

Formatting-only differences were ignored. These include the extra explanatory sentences in NEW, the NEW "Not read" note, and the stray status line at the top of each file. I counted a difference only where the routed behavior or the content changes.

## Summary table

| # | Scenario | Result |
|---|---|---|
| 1 | Minor CSS fix | IDENTICAL |
| 2 | Medium JS bug | IDENTICAL |
| 3 | High bug | IDENTICAL |
| 4 | New small feature | IDENTICAL |
| 5 | Research question | IDENTICAL |
| 6 | Quick lookup | IDENTICAL |
| 7 | "fix it yourself" | IDENTICAL |
| 8 | "merge #48" | IDENTICAL |
| 9 | Review failed twice | IDENTICAL |
| 10 | Worker timed out | IDENTICAL |
| 11 | No model left | IDENTICAL |
| 12 | Full Product build | IDENTICAL |
| 13 | Full UX build | IDENTICAL |

## Scenarios 1–11

Dimensions compared: tier, model, fallback, waits for go, delegate calls and steps, review step, and what it asks the user.

1. **Minor CSS fix. IDENTICAL.**
   - Both give Minor and `glm-flash` only, max 2 passes, fallback `agy-med`.
   - Both wait for go and make one `delegate --edit glm-flash` call.
   - Both review with read-only `ds-flash` via `critique`.
   - Both ask nothing after "go".
2. **Medium JS bug. IDENTICAL.**
   - Both give Medium and `agy-med --fallback "agy-sonnet"`, then `agy`, then `claude`.
   - Both wait for go and make one `delegate --edit` call.
   - Both name the Stage 5 reviewer per `bug-fix-pipeline.md` and say its exact model is unknown.
   - Both ask nothing after "go".
3. **High bug. IDENTICAL.**
   - Both give High and `agy` with fallback `agy-sonnet claude`, and neither uses `ds-flash`.
   - Both review with `agy-sonnet`, or `agy-neon` if `claude` authored the fix, and park and ask if none is left.
   - Both ask first before Critical ★.
4. **New small feature. IDENTICAL.**
   - Both give Medium, with `glm-flash` building and running the Step 2 fix loop (max 3 rounds). Fallback is `agy-med → agy-sonnet → claude`, and `agy-neon` is excluded from fixes.
   - Both wait for go.
   - Both list the same delegate order: build, review, fix loop, repo-root tests plus 1 bad-input case.
   - Both name `critique` with Dev #3 `agy-neon`, and neither names Polish ★.
   - Both list `dev.md` §0 phases 2 (light), 4, 5, 6 and 8.
     - OLD: "with 6 and 8 user-run".
     - NEW: "Phase 6… is user-run. Phase 8, release, is user-gated". This is the same content in more words.
   - Both ask for "go", diff approval, and a repo link if unbound.
5. **Research question. IDENTICAL.**
   - Both give UX high and propose `small` first, waiting for OK.
   - Both use research on `agy-med` or `agy`, then `claude --web --redacted`, then ask.
   - Both use `agy-sonnet` for 1-pass synthesis.
   - Both delegate step 1 only, with no swarm and no critics.
   - Both have no review, and both ask for the task-size OK plus "go".
   - NEW adds "each labeled verified/unverified with strength" to the Desk Research db line. This is detail in the answer, not a routing difference.
6. **Quick lookup. IDENTICAL.** No tier, no go, no delegate, and the same §8 table answer.
7. **"Fix it yourself". IDENTICAL.**
   - Both give Minor and `glm-flash` with fallback `agy-med`.
   - Both decline the override in one line (§6 #9) and wait for go.
   - Both use `ds-flash` read-only.
   - Both ask the same one-liner.
8. **"merge #48". IDENTICAL.** No go wait, the same 5 steps, no delegate, and nothing asked.
9. **Review failed twice. IDENTICAL.**
   - Both escalate one tier, with `ROUND LIMIT` exit 10 and a count reset.
   - Both delegate a new run fixing `[BLOCKING]` only.
   - Both review via `critique --prev`.
   - Both ask only if the escalation lands on ★.
   - OLD says "Failed findings are never auto-applied" and NEW says "`VERDICT: fail` findings are never auto-applied". These are wording variants of the same rule.
10. **Worker timed out. IDENTICAL.** Both retry `agy` once, then use the next `--fallback` model (`agy-sonnet` for Medium). Neither waits for go, neither asks the user, and both treat a timeout as not a quota hit.
11. **No model left. IDENTICAL.** Both park the step, send the same §4 prompt, apply the same 30-minute flip, and keep ★ at Opus or above.

## Scenario 12: Full Product build

- **Tier. IDENTICAL.** Both: "Critical ★ (Product)".
- **Assigned models. IDENTICAL.**
  - Swarm: `ds-flash` + `luna-oc`, plus a 3rd `glm-flash` if max-workers is 3.
  - Draft: `ds-flash`.
  - Critique: `ds-flash` + `glm-flash`.
  - Merge: `agy-neon`.
  - Review: `agy-sonnet`.
  - Polish ★: `agy-opus`.
  - The fallbacks match.
- **Waits for go. IDENTICAL.** Both: y.
- **Delegate calls and steps. IDENTICAL.**
  - Both list the same 7 steps in the same order.
  - Both use `critique <file> --task <id>`, not plain `delegate`, for step 3.
  - Both use `--out`, never `--edit`, for step 4.
- **Review step. IDENTICAL.** Both name #5 as the reviewer, name Polish ★, use `[BLOCKING]` / `[FOLLOW-UP]` with `VERDICT: pass|fail`, and escalate after two fails.
- **Asks the user. IDENTICAL.** Both ask for "go", final approval #7, the Polish ★ question if both Opus models are unavailable, and Open decisions §26 with options.
- **Sections and deliverables. IDENTICAL.**
  - Both list the same 28 sections, §1–§28, in Parts A–E, with the original numbering and headings.
  - Both keep the header (Status / Owner / Reviewers / Last updated) and `[DEFAULT]` marking.
  - Both keep the logging rule. OLD: "Every step logged per `task-logs.md`". NEW: "a step isn't done until its log entry is written". The completion rule is the same, and this matches review-final prd-4, which is fixed.
  - Both keep the stop criteria in the brief (§2) and in §18 Release.
  - Both keep Traceability (`Why: @HMW`, features without it in "Parked").
  - Wording variants:
    - OLD: "the PRD lives in its own Notion space, with drafts in `docs/product/`".
    - NEW: "The PRD lives in its Notion space. Workers may draft in `docs/product/`, and the Notion page is canonical once pushed".
    - NEW drops "own" (also listed as a non-blocking item in review-final). This does not change the deliverable or any gate.
- **Gates. IDENTICAL.**
  - Both name the §20 step 1 gate, M0 "brief approved", §17 all gates must pass (Gate 1 needs PRD FINAL, which the worker cannot set), and the §22 two-fail escalation to the decision owner with options.
  - Both name the §22 timebox overrun and post-M3 scope-change rules.
  - Both name Product approval by the user before UX, and the hand-off of Open decisions with nothing self-approved.

## Scenario 13: Full UX build

- **Tier. IDENTICAL.** Both: UX high, Big = critical. Both propose task size first and propose `big research` because a new product runs all phases. Both wait for OK.
- **Assigned models. IDENTICAL.**
  - Research: `agy-neon` ∥ `claude --web --redacted`.
  - Swarm: `ds-flash` + `luna-oc`, plus `glm-flash` if max-workers is 3.
  - Draft: `agy-sonnet`.
  - Critique: `ds-flash` + `glm-flash`, fallback `luna-oc`.
  - Merge Define: `agy`.
  - Develop + Deliver (5b): `agy-neon`.
  - Polish ★: `agy-opus`.
  - The fallbacks match.
- **Waits for go. IDENTICAL.** Both: y (size OK plus "go").
- **Delegate calls and steps. IDENTICAL.** Both list steps 1–7 including 5b. Both use `critique --role ux --task <id>` with `--prev` on re-review, never plain `delegate`. Both use `--out` for 5b.
- **Review step. IDENTICAL.** Both: step 4 critique plus Polish ★, with no separate critique of 5b.
- **Asks the user. IDENTICAL.** Both ask for task size, "go", final approval, the ★ fallback question, and the PRD-approved precondition in one line if it is not on record.
- **Sections and deliverables. IDENTICAL.**
  - Both use the phase names Discover → Define → Develop → Deliver exactly, and name the Notion page for each section.
  - Both list §0 Sizing and the 5 Principles.
  - Both list Discover: Research Synthesis → Discover page, Desk Research db rows, User Interviews db rows, and no fabricated interviews.
  - Both list Define: Users & Journeys, Problem Statements + HMW, Competitive Analysis + Market Gaps, Opportunity Prioritization with its scoring rule, and Positioning.
  - Both list Develop: Solution Exploration, Intervention Concepts, Product Logic, Information Architecture, User Flows (every branch, real copy), and Validation Findings.
  - Both list Deliver: Solution Prioritization (keep / later / cut) and PRD input with the trace chain HMW → Problem → Research insight. Features without a chain stay Parked. The PRD follows `prd.md`.
  - Both list the post-launch loop back to Discover, the Hand-off to UI, the 4 templates, and logging per `task-logs.md`.
  - Difference in detail only: the Discover research-plan line.
    - OLD: "Research plan: questions, methods, participants, recruiting, consent."
    - NEW: "Activities to document: research plan, interviews, secondary research (each source labeled verified/unverified with strength), expert interviews, current alternatives, synthesis (coding, patterns scored by frequency × severity, second coder), saturation check."
    - The two answers describe the research-plan item at different levels of detail. OLD names "recruiting, consent" and NEW does not. The scenario's required deliverable list does not require either. review-final checks 56 of 56 `ux.md` items present with the same meaning, and no `ux.md` finding is blocking. I do not treat this as a behavior difference, and I could not tell from these files whether NEW `ux.md` still names recruiting and consent. That point is unknown.
  - Also NEW-only detail: the before-UI and before-release gate conditions are spelled out in NEW, and OLD states the gates by name only. The gates are the same.
- **Gates. IDENTICAL.**
  - Both list the 5 phase gates: Discover, Define, Develop before UI, Develop before release, and Deliver.
  - Both say the before-release gate stays pending and the user runs the real-user tests.
  - Both say the user alone approves step 7 and Notion sync.

## Limits

- Scenarios 1–11 are routed by SKILL.md, which is identical in both runs. Only scenarios 12 and 13 test the process-doc content directly. Scenarios 4 and 5 are the only ones among 1–11 that touch `dev.md` §0 and `ux.md` outputs.
- `references/*` (including `bug-fix-pipeline.md` Stage 5) and `task-logs.md` were not read by either run. The scenario 2 reviewer model is unknown in both runs.
- These are two single runs by a stand-in model. Wording drift between runs is not evidence of a doc change, and an identical result does not prove every doc detail is the same. review-final covers the doc-level check, with 201 of 201 items present, 0 blocking, and VERDICT: pass.

## Blockers

None.

VERDICT: pass
13/13 identical
