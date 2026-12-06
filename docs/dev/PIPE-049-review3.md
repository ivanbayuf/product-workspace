PIPE-049 step 3, loop 3 (final) read-only review of the trimmed process docs

Method: I opened and read all 12 inputs in full. These were the four originals, the four NEW files, the checklist, review1, review2 and trim3. I also opened `global/process/task-logs.md` to test the `task-logs.md` pointers. I compared each original with its new file line by line against all 201 checklist items. Nothing was edited, created or deleted.

## Per-file counts

| File | Items checked | PRESENT + SAME MEANING | [BLOCKING] |
|---|---|---|---|
| prd.md | 70 | 69 | 1 |
| ux.md | 56 | 56 | 0 |
| dev.md | 36 | 36 | 0 |
| ui.md | 39 | 38 | 1 |
| **Total** | **201** | **199** | **2** |

## Blocking findings

Both findings come from the Loop 3 simplification of the Logging line. The Loop 2 review had no finding on either of them.

### [BLOCKING] prd-4: the "step isn't done until logged" rule was dropped

- **File:** `global/process/prd.md`, header block, Logging line (line 8).
- **Original** (`docs/dev/PIPE-049-original/prd.md:8`): "**Logging:** log every step per `task-logs.md`. A step isn't done until its log entry is written."
- **New** (`global/process/prd.md:8`): "**Logging:** per `task-logs.md`."
- **Problem:** the checklist marks prd-4 as Q. The original has two rules: every step is logged, and a step is not done until its log entry exists. The new line keeps only a pointer. `global/process/task-logs.md` says every worker writes an entry at the start and end of each step. It does not say a step is "not done" until the entry is written. The checklist allows a pointer only if the target really says the rule. This rule is also not in the other three docs for prd. Because of that, the completion-gating rule is lost from `prd.md`.
- **Fix:** restore "A step isn't done until its log entry is written." Something like "**Logging:** per `task-logs.md`; a step isn't done until logged." would do, as `dev.md:11` already does.

### [BLOCKING] ui-4: the "phase isn't done until logged" rule was dropped

- **File:** `global/process/ui.md`, header block, Logging line (line 9).
- **Original** (`docs/dev/PIPE-049-original/ui.md:9`): "**Logging:** log every step per `task-logs.md`. A phase isn't done until its log entry is written."
- **New** (`global/process/ui.md:9`): "**Logging:** per `task-logs.md`."
- **Problem:** this is the same loss as prd-4. The checklist marks ui-4 as Q. The "A phase isn't done until its log entry is written" gate is gone. `task-logs.md` does not state it. The Handoff checklist still has "Log entry written (`task-logs.md`)". That covers only the handoff, not every phase.
- **Fix:** restore the completion rule. For example: "**Logging:** per `task-logs.md`; a phase isn't done until logged."

## Specific checks you asked for

- **dev-21: restored, PRESENT + SAME MEANING.**
  - New (`global/process/dev.md:91`): "**Final polish:** hard bugs the earlier steps couldn't solve, performance, motion, edge cases."
  - This matches the original at `docs/dev/PIPE-049-original/dev.md:105` word for word.
  - All six Phase 5 steps are in order. The optional architecture review (step 2) is kept.
  - Step 1 now says "fix findings" for "Fix what's found". I judged that equivalent.
- **ux-25: kept as two separate statements, PRESENT + SAME MEANING.**
  - New (`global/process/ux.md:56`): "score problems/HMWs by frequency, severity, and product actionability; record the scoring rule; record any business override separately from evidence."
  - The scoring rule and the override stay separate. "Separately from evidence" applies only to the override.
  - "product actionability" for "whether the product can act on it" is equivalent.
- **UX phases:** `## Phase 1: Discover`, `## Phase 2: Define`, `## Phase 3: Develop` and `## Phase 4: Deliver` are all present. The line "Discover → Define → Develop → Deliver" is present.
  - `## Post-launch (loop back to Discover)` is verbatim.
  - "Concept test (before UI)" and "Usability test (on coded build, after UI)" stay inside Develop.
- **Notion names, verbatim in `ux.md`:**
  - Discover: Research Synthesis, Desk Research db, User Interviews db.
  - Define: Users & Journeys, Problem Statements + HMW, Competitive Analysis + Market Gaps, Opportunity Prioritization, Positioning.
  - Develop: Solution Exploration, Intervention Concepts, Product Logic, Information Architecture, User Flows, Validation Findings.
  - Deliver: Solution Prioritization, PRD.
  - Also present: "Park list", "decision log".
- **Externally referenced headings, all present:**
  - **Filenames:** the four filenames and `global/process/`.
  - **prd:** Parts A–E, §1–§28, §20 step table, §22 Execution rules, `#### Traceability`.
  - **dev:** "Phase 5: Review cascade", Phases 1–9, `SKILL.md §8 'Bug triage'`, and the `SKILL.md` §3 / `global/config/models.env` pointer.
  - **ui:** Phases 1–9, including Phase 2 Design system and Phase 7 Build–test loop. The "UI Phase 3/4" cite in Phase 7 step 3 stays.
- **prd.md:**
  - All 17 §20 rows keep step, owner, follow, input, output, gate and duration. "max 3 test rounds" stays.
  - The default-total line is present.
  - All 13 §21 rows and M0–M12 are present.
  - All 7 §17 gates, the 4 §18 release steps, 5 stop criteria and 3 rollback items are present.
  - Both schema code blocks, the 11 §15 area rows, the 8-item §27 checklist and the §28 decision log with 7 columns are present.
  - Every table keeps all its columns.
- **ux.md:**
  - All 11 flow branches are present.
  - Concept test: thresholds set before testing, ~5–10 users, separate script, throwaway rule.
  - Usability test: ~5 users per round, SEQ/SUS, critical / major / minor, routing.
  - The 5 usability rules, 3 Develop gates, 5-item Hand-off to UI and 4 templates (8, 4, 8 and 7 columns) are present.
- **dev.md:**
  - Phase 3 keeps `test/<assumption>` and "nothing reaches `main` without Phase 5".
  - Phase 7 Path B has all 5 steps.
  - The 5 templates are present with their columns and items.
  - The nine states match `ui.md` Phase 6.
- **ui.md:**
  - The accessibility checklist has 8 items with 4.5:1, 3:1, 44 × 44 pt and 48 × 48 dp.
  - The 10-item handoff checklist is present, and the 3 templates keep their columns.
  - Phase 7 keeps "set a maximum number of rounds (e.g., 3)". It is not unified with dev's "max 3 rounds".
- **Model names:** none appear in any of the four new files.
- **Pointers:** the `dev.md:11` "(Dev entries)" pointer is backed by `task-logs.md` "Dev entries additionally record" (branches, commit SHAs, changed files, build/test results). Other than the two blocking items above, I found no rule replaced by a pointer to a file that does not say it.

## Non-blocking observations

These wording changes keep the meaning. Restoring them is optional.

- `ux.md:11`: "per `task-logs.md` (phase gates too)" drops "log every step". `task-logs.md` covers entries per step.
- `ux.md:32`: Secondary research drops "studies, reports, competitor reviews". It is not a checklist quote.
- `ux.md:81`: concept test drops the word "code" from "code the smallest test build".
- `prd.md:94`: Framework drops the example "[e.g., React Native + Expo / native / web]".
- `prd.md:315`: "Log entry written per step so far" drops "every".
- `prd.md:244`: "start reviews in step 12" for "during step 12".
- `prd.md:275`: "+50% overrun" for "over by 50%".
- `prd.md:194`: gate 4 now reads "sensitive areas".
- `prd.md:283`: the Traceability line now reads "Project PRD lives in its Notion space".
- `prd.md:274`: gate-fail wording "Fails twice → escalate to decision owner (fix, cut scope, pivot, stop)" keeps all four options.
- `dev.md:11`: drops the "including branches, commits, and build/test results" clause. `task-logs.md` "Dev entries additionally record" carries it, so I judged it covered.

## Not checked

- Links from app repos into these headings. This is the same gap as in the earlier loops.
- `SKILL.md` and `app-AGENTS.md` were not opened. Items marked R were judged against the checklist's description, plus `task-logs.md`, which I did open.
- trim3 reports a total of 5599 words against 6360 originally (-12.0%). I did not recount it. Word-count targets are outside this review.

VERDICT: fail (2 [BLOCKING]: prd-4, ui-4)
