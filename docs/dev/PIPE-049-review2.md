PIPE-049 step 3, loop 2 read-only review of the trimmed process docs

Method: I read all 11 inputs in full: the four originals, the four NEW files, the checklist, review1 and trim2. I compared each original to its new file line by line against every checklist item. Nothing was edited.

## Per-file counts

| File | Items checked | PRESENT + SAME MEANING | [BLOCKING] |
|---|---|---|---|
| prd.md | 70 | 70 | 0 |
| ux.md | 56 | 56 | 0 |
| dev.md | 36 | 35 | 1 |
| ui.md | 39 | 39 | 0 |
| **Total** | **201** | **200** | **1** |

## Blocking findings

### [BLOCKING] dev-21: Phase 5 step 4 changes which bugs polish handles

- **File:** `global/process/dev.md`, Phase 5: Review cascade, step 4 "Final polish".
- **Original** (`docs/dev/PIPE-049-original/dev.md:105`): "**Final polish:** hard bugs the earlier steps couldn't solve, performance, motion, edge cases."
- **New** (`global/process/dev.md:103`): "**Final polish:** hard bugs missed earlier, performance, motion, edge cases."
- **Problem:** "couldn't solve" means a bug that earlier steps tried to fix and failed. "Missed" means a bug that earlier steps did not detect. These are different scopes for the polish step. The checklist marks dev-21 as Q, so the original wording or something provably equivalent must stay. This is not provably equivalent.
- **Fix:** restore "hard bugs the earlier steps couldn't solve" (or "hard bugs earlier steps couldn't solve").

## Specific checks you asked for

- **ux-25: PRESENT + SAME MEANING.**
  - New (`global/process/ux.md:62`): "score problems/HMWs by frequency, severity, and product actionability; record the scoring rule; record any business override separately from evidence."
  - It is now two separate statements. The scoring rule is recorded. The business override is recorded apart from evidence.
  - "product actionability" for "whether the product can act on it" is equivalent.
  - The loop-1 blocking item is fixed.
- **UX phase names:** Phase 1 Discover, Phase 2 Define, Phase 3 Develop and Phase 4 Deliver are all present. The "Phases match Notion tree" line still lists Discover → Define → Develop → Deliver. "Post-launch (loop back to Discover)" is verbatim. "Concept test (before UI)" and "Usability test (on coded build, after UI)" stay inside Develop.
- **Notion names verbatim in ux.md:**
  - Discover: Research Synthesis, Desk Research db, User Interviews db.
  - Define: Users & Journeys, Problem Statements + HMW, Competitive Analysis + Market Gaps, Opportunity Prioritization, Positioning.
  - Develop: Solution Exploration, Intervention Concepts, Product Logic, Information Architecture, User Flows, Validation Findings.
  - Deliver: Solution Prioritization, PRD.
  - Also present: "Park list" and "decision log".
- **Externally referenced headings, all present and unchanged:**
  - Filenames and the `global/process/` folder.
  - prd Parts A–E, §1–§28, §20 step table, §22 Execution rules, `#### Traceability`.
  - dev "Phase 5: Review cascade", Phases 1–9, the `SKILL.md §8 'Bug triage'` pointer, and the `SKILL.md` §3 / `global/config/models.env` pointer.
  - ui Phases 1–9, including Phase 2 Design system and Phase 7 Build–test loop. The "UI Phase 3/4" cite in Phase 7 step 3 stays.
- **prd.md:**
  - All 17 §20 rows keep their steps, owners, follow, inputs, outputs, gates and durations. The "max 3 test rounds" wording stays.
  - The default-total line stays.
  - All 13 §21 timeline rows and M0–M12 stay.
  - The 7 §17 gates, the §18 release steps, the 5 stop criteria and the 3 rollback items stay.
  - Both schema code blocks stay.
  - All eleven §15 area rows stay.
  - The 8-item §27 checklist stays.
  - Every table keeps all its columns.
  - The two decision-log tables keep their 7 columns.
- **ux.md:**
  - All 11 flow branches stay.
  - Concept test: thresholds set before testing, ~5–10 users, separate script, throwaway rule.
  - Usability test: ~5 users per round, SEQ/SUS, critical / major / minor, routing.
  - 5 usability rules, 3 Develop gates, 5-item Hand-off to UI.
  - The 4 templates keep their columns (8, 4, 8, 7).
- **dev.md:**
  - The 6 Phase 5 steps stay, including the optional architecture review.
  - Phase 7 Path B stays.
  - Phase 3 keeps `test/<assumption>` and "nothing reaches `main` without Phase 5".
  - The 5 templates stay.
  - The nine UI states match `ui.md` Phase 6.
- **ui.md:**
  - The accessibility checklist keeps its 8 items and thresholds (4.5:1, 3:1, 44 × 44 pt, 48 × 48 dp).
  - The 10-item handoff checklist stays.
  - The 3 templates keep their columns.
  - Phase 7 keeps "set a maximum number of rounds (e.g., 3)", not unified with dev's "max 3 rounds".
- **Model names:** none appear in any of the four new files.
- **Pointers:** I found no rule replaced by a pointer to a file that does not say it.

## Non-blocking observations

These changed wording but I judged the meaning kept. Optional to restore.

- `ux.md:11` "per `task-logs.md` (phase gates too)" drops the words "log every step". The Logging header and the gate reference still carry the rule.
- `dev.md:35` "Third-party services: purpose, data received, cost now/10×, fallback" drops "Every". The Phase 1 gate and the Technical plan checklist still say "every service".
- `prd.md` §17 gate 4: "any sensitive area" became "sensitive areas". The §22 timebox "over by 50%" became "+50% overrun". §22 Traceability "Each project's PRD lives in its own Notion space" became "Project PRD lives in its Notion space". `ux.md` concept test dropped the word "code" from "code the smallest test build". All four read as equivalent.

## Not checked

- App-repo links into these headings, as in loop 1.
- `SKILL.md` and `app-AGENTS.md` were not opened. Items marked R were judged only against the checklist's description of them.

VERDICT: fail (1 [BLOCKING]: dev-21)
