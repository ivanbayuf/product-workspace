PIPE-049 step 3, loop 1 review of the trimmed process docs

Method: I read the four NEW files in full, plus the rules checklist and the trim summary. I compared the ORIGINAL files through the checklist's quotes, the `diff` output and targeted greps. I did not re-read every original line by hand. Nothing was edited.

## Per-file counts

| File | Items checked | PRESENT + SAME MEANING | [BLOCKING] |
|---|---|---|---|
| prd.md | 70 | 70 | 0 |
| ux.md | 56 | 55 | 1 |
| dev.md | 36 | 36 | 0 |
| ui.md | 39 | 39 | 0 |
| **Total** | **201** | **200** | **1** |

## Blocking findings

### [BLOCKING] ux-25: scoring rule is now tied to "separately from evidence"

- **File:** `global/process/ux.md`, Phase 2 Define, "Opportunity prioritization".
- **Original** (`docs/dev/PIPE-049-original/ux.md:62`): "score problems/HMWs by frequency, severity, and whether the product can act on it. Record the scoring rule. Record any business override separately from evidence."
- **New** (`global/process/ux.md:62`): "score problems/HMWs by frequency, severity, and product actionability; record scoring rule and any business override separately from evidence."
- **Problem:** the original makes two separate rules. The scoring rule is recorded, and only the business override is recorded apart from evidence. The merged sentence can be read as requiring both the scoring rule and the override to be recorded separately from evidence. That changes the scope of the "separately" requirement.
- **Secondary:** "whether the product can act on it" became "product actionability". This is equivalent in meaning and not blocking by itself.
- **Fix to restore the meaning:** "...product actionability; record the scoring rule; record any business override separately from evidence."

## Part 1: headings and anchors other files cite (all present)

- **Filenames and folder:** `prd.md`, `ux.md`, `dev.md`, `ui.md` and `global/process/` are unchanged.
- **UX phase names and outputs:** the Phase 1–4 names Discover, Define, Develop and Deliver stay.
  - "Post-launch (loop back to Discover)" stays.
  - "Concept test" and "Usability test" stay inside Develop.
  - Every Notion page and db name from the UX-ref list is present verbatim:
    - Discover: Research Synthesis, Desk Research, User Interviews.
    - Define: Users & Journeys, Problem Statements + HMW, Competitive Analysis + Market Gaps, Opportunity Prioritization, Positioning.
    - Develop: Solution Exploration, Intervention Concepts, Product Logic, Information Architecture, User Flows, Validation Findings.
    - Deliver: Solution Prioritization, PRD.
    - Also present: "Park list" and "decision log".
- **UI phases:** `ui.md` Phases 1–9 stay, including Phase 2 (Design system) and Phase 7 (Build–test loop). The Phase 3/4 cite in Phase 7 step 3 stays.
- **PRD structure:** Parts A–E and §1–§28 stay, including §20 (step table), §22 Execution rules and the `#### Traceability` heading.
- **Dev:** "Phase 5: Review cascade" stays, as do Phases 1–9 and `SKILL.md §8 'Bug triage'`. The `SKILL.md` §3 / `global/config/models.env` pointer stays.

## Requirement checks

- **Sections, templates, gates:** all survive.
  - **prd.md:**
    - All 17 §20 rows keep gates and durations.
    - The §21 timeline keeps 13 rows (weeks 0 through 25+).
    - The 7 §17 gates, §18 release steps, stop criteria and rollback all survive.
    - Both schema code blocks and the §27 eight-item checklist survive.
    - Every table keeps its columns.
  - **ux.md:**
    - All 11 flow branches survive.
    - Concept test and usability test rules survive, including thresholds set before testing and ~5–10 and ~5 users.
    - The 3 Develop gates and the 5 usability rules survive.
    - The 5-item Hand-off to UI list survives.
    - The 4 templates keep their columns (8, 4, 8 and 7).
  - **dev.md:**
    - The 6 Phase 5 steps, including the optional architecture review, survive.
    - Phase 7 Path B survives.
    - The Phase 3 `test/<assumption>` branch and "nothing reaches `main` without Phase 5" survive.
    - The 5 templates keep their columns and items.
  - **ui.md:**
    - The 8-item accessibility checklist keeps its thresholds (4.5:1, 3:1, 44 × 44 pt, 48 × 48 dp).
    - The 10-item handoff checklist survives.
    - The 3 templates keep their columns (6, 10 items and 8).
- **Cross-file traps:**
  - The same nine UI states appear in both `dev.md` Phase 4 and `ui.md` Phase 6.
  - `dev.md` Phase 6 says "max 3 rounds". `ui.md` Phase 7 keeps "set a maximum number of rounds (e.g., 3)". The two are not unified.
  - The decision log has all 7 columns in `prd.md`, `ux.md` and `dev.md`.
  - No model names appear in any of the four files.
- **Pointers:** I found no rule replaced by a pointer to a file that does not say it.
  - The new "`prd.md` §13" in `dev.md` Phase 2 points at the §13 Client Structure line, which exists.
  - The `task-logs.md` and `SKILL.md` pointers match the originals.
- **Wording changes judged equivalent:**
  - prd §17 gate 4: "any sensitive area" became "sensitive areas".
  - prd §22 timebox: "over by 50%" became "+50% overrun".
  - prd §22 gate-fail: the options list is reordered but all four options are kept.
  - ui Phase 4: "design for ~30% longer" became "allow ~30% longer".

## Not checked

- App-repo links into these headings. Neither the checklist step nor this review verified them.
- `SKILL.md` and `app-AGENTS.md` were not opened. Items marked R (restated elsewhere) were judged only against the checklist's description of them.
- Originals were compared through the checklist quotes, `diff` output (some of it truncated) and targeted greps. Lines not shown in the diff were assumed unchanged.

VERDICT: fail (1 [BLOCKING]: ux-25)
