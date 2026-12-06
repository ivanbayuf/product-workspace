PIPE-049 step 3, final re-review after restoring prd-4 and ui-4

Method: I opened all 11 inputs and read them in full. They are the four originals, the four NEW files, the checklist (`PIPE-049-rules.md`), `PIPE-049-review3.md` and `PIPE-049-restore.md`. I compared each original with its new file against all 201 checklist items. I ran `wc -w` on the new files. I edited, created and deleted nothing.

## Per-file counts

| File | Items checked | PRESENT + SAME MEANING | [BLOCKING] | New word count (`wc -w`) |
|---|---|---|---|---|
| prd.md | 70 | 70 | 0 | 2343 |
| ux.md | 56 | 56 | 0 | 1216 |
| dev.md | 36 | 36 | 0 | 1059 |
| ui.md | 39 | 39 | 0 | 1001 |
| **Total** | **201** | **201** | **0** | **5619** |

The four counts match the figures you gave. The originals total 6360 words, so the new total is 741 words (11.7%) lower. This is my own count from `wc -w`.

## Prior blockers, checked by exact wording

- **prd-4: fixed.**
  - Original `prd.md:8`: "log every step per `task-logs.md`. A step isn't done until its log entry is written."
  - New `global/process/prd.md:8`: "**Logging:** per `task-logs.md`; a step isn't done until its log entry is written."
  - The completion rule is back in the original's words. The "log every step" part is now carried by the `task-logs.md` pointer.
- **ui-4: fixed.**
  - Original `ui.md:9`: "log every step per `task-logs.md`. A phase isn't done until its log entry is written."
  - New `global/process/ui.md:9`: "**Logging:** per `task-logs.md`; a phase isn't done until its log entry is written."
  - The rule keeps "phase", not "step", as in the original.
- **ux-25: still correct.**
  - New `global/process/ux.md:56`: "score problems/HMWs by frequency, severity, and product actionability; record the scoring rule; record any business override separately from evidence."
  - The scoring rule and the business-override rule are still two separate statements. "Product actionability" means the same as "whether the product can act on it".
- **dev-21: still correct.**
  - New `global/process/dev.md:88-93` has all six Phase 5 steps in order.
  - Step 2, "Architecture review (optional)", is kept.
  - Step 4 reads "hard bugs the earlier steps couldn't solve, performance, motion, edge cases", word for word as in the original.
  - Step 1 says "fix findings" for "Fix what's found". I judged that equivalent.

## Externally referenced headings

All present.

- **Filenames:** `global/process/{prd,ux,dev,ui}.md` are unchanged.
- **ux.md:**
  - `## Phase 1: Discover`, `## Phase 2: Define`, `## Phase 3: Develop` and `## Phase 4: Deliver` are present.
  - The line "Discover → Define → Develop → Deliver" is present.
  - `## Post-launch (loop back to Discover)` is verbatim.
  - The "Concept test (before UI)" and "Usability test (on coded build, after UI)" validations sit inside Develop.
  - `## 0. Sizing`, `## Hand-off to UI` and `## Templates` are present.
- **ux.md Notion names, verbatim:**
  - Discover: Research Synthesis, Desk Research db, User Interviews db.
  - Define: Users & Journeys, Problem Statements + HMW, Competitive Analysis + Market Gaps, Opportunity Prioritization, Positioning.
  - Develop: Solution Exploration, Intervention Concepts, Product Logic, Information Architecture, User Flows, Validation Findings.
  - Deliver: Solution Prioritization, PRD.
  - Also present: "Park list", "Parked", "decision log".
- **prd.md:**
  - Parts A–E and §1–§28 are present.
  - §20 step table, §22 Execution rules and `#### Traceability` are present.
  - §9, §11 and §13–§19 are present, as cited from `dev.md` and from §20.
- **dev.md:**
  - Phases 1–9 are present, including "Phase 5: Review cascade".
  - The `SKILL.md §8 'Bug triage'` pointer is present in §0 and Phase 5.
  - The `SKILL.md` §3 / `global/config/models.env` pointer is present.
  - No model name appears in any of the four files.
- **ui.md:**
  - Phases 1–9 are present, including Phase 2 Design system and Phase 7 Build–test loop.
  - Phase 7 step 3 still says "UI Phase 3/4".
  - `prd.md` §20 rows 8, 9, 11 and 13 still map to "ui.md P1–2", "P3–6", "P7" and "P8".

## Required content, checked against the originals

- **prd.md:**
  - Every table keeps all its columns.
  - §7 has its 5 rows, §15 has its 11 area rows, and §17 has all 7 gates.
  - §18 has 4 release steps, 5 stop criteria and 3 rollback items.
  - §20 has all 17 rows with owner, follow, input, output, gate and duration. "max 3 test rounds" and "parallel with…" notes are kept.
  - The "Default total: about 18–26 weeks" line is present.
  - §21 has 13 rows and milestones M0–M12.
  - Both schema code blocks, §23 with its seed rows, and §25–§26 are present.
  - The §27 checklist has 8 items and the §28 decision log has 7 columns.
- **ux.md:**
  - All 11 flow branches and "Real copy on every step" are present.
  - The concept test keeps thresholds set before testing, ~5–10 users and a separate script. It also keeps the throwaway rule: keep, rework or delete, and log it.
  - The usability test keeps ~5 users per round, SEQ/SUS, critical / major / minor, the fix routing and retest.
  - The 5 usability rules, 3 Develop gates, 5-item Hand-off to UI and 4 templates (8, 4, 8 and 7 columns) are present.
  - The Deliver activities and gate are present.
- **dev.md:**
  - Phase 3 keeps `test/<assumption>` and "nothing reaches `main` without Phase 5".
  - Phase 6 keeps "max 3 rounds".
  - Phase 7 (Path B) has all 5 steps.
  - Phase 8 keeps "merging is not releasing".
  - The 5 templates keep their columns and items (5, 7, 7 columns, 4, 7 columns).
- **ui.md:**
  - Phase 7 keeps "set a maximum number of rounds (e.g., 3)". It is not unified with dev's "max 3 rounds".
  - The accessibility checklist has 8 items with 4.5:1, 3:1, 44 × 44 pt and 48 × 48 dp.
  - The Handoff checklist has 10 items, and the Component spec and Design QA log keep all their columns.
- **Cross-file traps:** the nine UI states match in `ui.md` Phase 6 and `dev.md` Phase 4. The decision log keeps 7 columns in `prd.md`, `ux.md` and `dev.md`.

## Blocking findings

None.

## Non-blocking observations

These are wording shortenings that keep the meaning. Restoring them is optional.

- `ux.md:11`: "per `task-logs.md` (phase gates too)" drops "log every step". The gate-log requirement is kept.
- `dev.md:11`: drops "including branches, commits, and build/test results". `task-logs.md` "Dev entries additionally record" is the backing source. I did not re-open it this loop. I am relying on review3's check.
- `ux.md:32`: Secondary research drops "studies, reports, competitor reviews".
- `ux.md:81`: the concept test drops the word "code" from "code the smallest test build".
- `prd.md:94`: Framework drops the example "[e.g., React Native + Expo / native / web]".
- `prd.md:194`: gate 4 reads "sensitive areas" for "any sensitive area".
- `prd.md:283`: "Project PRD lives in its Notion space" drops "own".
- `prd.md:315`: "Log entry written per step so far" drops "every".
- `prd.md:244`: "start reviews in step 12" for "during step 12".
- `prd.md:275`: "+50% overrun" for "over by 50%".

## Not checked

- Links from app repos into these headings. This is the same gap as in earlier loops.
- `SKILL.md` and `app-AGENTS.md` were not opened. Items marked R were judged against the checklist's description, plus the loop-3 reviewer's reading of `task-logs.md`.
- Word counts are my `wc -w` figures. The restore note says it did not recount.

VERDICT: pass
