# NOTION-ALIGN-003

Date: 2026-12-04 (WIB)
Scope: Heartbreak Recovery Notion structure only. No worker docs, no pipeline changes. Notion edited first; git mirror deferred until Ivan says "push".

## Applied changes, verified by live Notion re-read

- Ideas moved: Discover → Develop (page `420d3564-4db7-8105-a6a4-c9231228396a`).
- PRD — Heartbreak Recovery moved: Develop → Deliver (page `425d3564-4db7-81f5-8f39-ce7d01459f93`, content unchanged).
- Decision Log database moved: Discover → project home (database `d1877e25-9cfd-4382-ba01-6951d0db3d1b`). It now appears as a child database on the home page.
- Research Findings database stays in Discover as-is. It is User Research by role. No container page created, no db rename.
- Synthesis v2 stays as a row in Research Findings by role, no page move.
- Define 2.1 to 2.5 untouched. Define 2.5 page was not edited.
- UX, UI and Dev shells under Deliver were placeholder only (one paragraph each, read before archiving). All three archived to Notion Trash, recoverable.
- Develop's two PRD blocks were added first to Deliver, then archived from Develop:
  - `42ad3564-4db7-816d-8bc6-c79883bcd6de` "The single canonical PRD source of truth lives here..."
  - `42ad3564-4db7-8163-bdc6-da64a9482ca0` consolidation callout
  - Deliver copies: `42cd3564-4db7-81b8-9ff5-e5e7d3a17a02` and `42cd3564-4db7-8128-9549-e5be5c527d1a`.
- Owns and traceability lines updated on all four phase pages:
  - Discover: Research Findings, Synthesis v2 and competitor analysis; decisions now on home.
  - Define: 2.1 to 2.5 stay; flag that the pipeline puts assumptions in Develop. Define 2.5 page untouched.
  - Develop: empty slots flagged not created yet; PRD now under Deliver.
  - Deliver: PRD now lives here; usability and post-launch findings not created yet; post-launch findings route back to Discover / User Research.
- Home: Docs paragraph updated to say Decision Log lives on home; new paragraph added with the Decision Log move note and shell archive note.
- Discover: stale description saying decision log lives under Discover updated.

## Final live tree (re-read after all writes)

Heartbreak Recovery App
├── Project Timeline & To-Do
├── 1. Discover
│   ├── Competitor Analysis (db)
│   ├── Research Findings (db, = User Research by role; Synthesis v2 row)
│   └── Owns + traceability lines
├── 2. Define
│   ├── 2.1 Pattern prioritization
│   ├── 2.2 User groups + journey
│   ├── 2.3 Problem statement + HMW
│   ├── 2.4 Positioning, principles + metrics
│   ├── 2.5 Assumptions + risks (untouched)
│   └── Owns + traceability lines (assumptions flag here)
├── 3. Develop
│   ├── Ideas (moved from Discover)
│   └── Owns + traceability lines (empty slots flagged)
├── 4. Deliver
│   ├── PRD — Heartbreak Recovery (moved from Develop)
│   ├── both PRD note blocks (moved with it)
│   └── Owns + traceability lines
└── Decision Log (db, moved from Discover)

In Notion Trash, recoverable: UX, UI, Dev shells from Deliver.

## Flagged, not created

- Develop: Solution Exploration, Intervention Concepts, Product Logic, IA, User Flows, Validation Findings: not created yet.
- Deliver: Solution Prioritization, usability testing, post-launch findings: not created yet.
- Post-launch findings route: Deliver → Discover / User Research.
- Define 2.5 stays in Define for now; pipeline places assumptions in Develop.

## PRD old-location text found

- Develop block `42ad3564-4db7-816d-8bc6-c79883bcd6de`: "lives here" plus PRD mention. Moved to Deliver, not deleted.
- Develop callout `42ad3564-4db7-8163-bdc6-da64a9482ca0`: consolidation note, no folder word. Moved to Deliver, not deleted.
- Define phase traceability `42cd3564-4db7-8164-9934-d052caec0c1c`: links PRD, no location word. Updated on the phase page only, not on any Define 2.x page.
- Discover and Deliver phase traceability lines: linked PRD. Updated on the phase pages.
- No Define 2.x page was edited.

## Skill change

`~/.hermes/skills/product-methodology/SKILL.md` replaced with a pointer to `global/process/ux.md` and `global/process/prd.md`, plus live Notion as the structure source. Trigger kept.

## Git mirror

Deferred. Not pushed yet. When Ivan says "push", mirror the same layout to git docs/ by copy from Notion (no hand edits) and commit log-only on a fresh worktree off origin/main, never `~/.local/state/git-sync/worktree` (update monitor folder).
