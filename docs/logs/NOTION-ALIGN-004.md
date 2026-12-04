# NOTION-ALIGN-004

Date: 2026-12-04 (WIB)
Scope: Heartbreak Recovery Notion structure only. Notion-first; git holds logs only. No worker docs, no pipeline changes, no page or database creation.

## Applied changes, verified by live Notion re-read

- Competitor Analysis database (`b788dd1c-8c1d-4c00-80bc-97db8772776c`) moved from Discover to Define. The Hermes API move failed (MOVE_PAGE rejects a database ID; no database parent PATCH tool in this session), so per Ivan's stop rule nothing was copied or recreated. Ivan moved it with Orca's Notion API; all 16 rows reported intact. Live re-read confirms parent = Define (`42ad3564-4db7-819f-8688-f5595e8dbccb`).
- Discover first paragraph (`42ad3564-4db7-8156-ae8c-c39a17114628`) competitor analysis mention dropped: "Research findings (Research Findings db) and parked ideas live here. The decision log now lives on the project home. Raw interview sheets are linked on the project home."
- Discover Owns (`42cd3564-4db7-81a5-b21f-f9412fb74928`): "Owns: understanding people and the problem space through research (Research Findings db) and synthesis (Synthesis v2). Decisions now live on the project home."
- Define Owns (`42cd3564-4db7-81c2-b717-f9b70216b903`): "Owns: choosing one problem worth solving and the why, through problem framing, competitive analysis and market gaps, HMW, solution prioritization and positioning. Define 2.1 to 2.5 stay in Define; note the pipeline places assumptions in Develop, so 2.5 stays flagged until that alignment is worked."
- Deliver stale paragraph `42ad3564-4db7-812f-a78e-e2383c3384f9` ("UX / UI / Dev phase shells. Not started ...") archived to Notion Trash, recoverable.
- Deliver Owns (`42cd3564-4db7-81c5-beb9-c8e855ee491f`): "Owns: solution prioritization, the canonical PRD and implementation readiness. Post-launch findings feed back to Discover."
- Project home Docs paragraph (`42ad3564-4db7-81d6-a1d1-cdeb2cac371f`) corrected: research findings under Discover; competitor analysis under Define; Decision Log on home.
- Define 2.1 to 2.5 pages untouched, including 2.5. Research Findings db untouched in Discover; Synthesis v2 row untouched.

## Final live tree (re-read after all writes)

Heartbreak Recovery App
├── Project Timeline & To-Do
├── 1. Discover
│   ├── Research Findings (db, = User Research by role; Synthesis v2 row)
│   ├── Research findings / parked ideas paragraph (no competitor mention)
│   └── Owns + traceability lines
├── 2. Define
│   ├── 2.1 Pattern prioritization
│   ├── 2.2 User groups + journey
│   ├── 2.3 Problem statement + HMW
│   ├── 2.4 Positioning, principles + metrics
│   ├── 2.5 Assumptions + risks (untouched)
│   ├── Competitor Analysis (db, moved here, 16 rows)
│   └── Owns + traceability lines (assumptions flag here)
├── 3. Develop
│   └── Owns + traceability lines (empty slots flagged)
├── 4. Deliver
│   ├── PRD — Heartbreak Recovery (canonical, with both consolidation blocks)
│   └── Owns + traceability lines (stale shells paragraph archived)
└── Decision Log (db, on project home)

In Notion Trash, recoverable: UX, UI, Dev shells from Deliver (003), stale Deliver shells paragraph (004).

## Flagged, not created

- Develop: Solution Exploration, Intervention Concepts, Product Logic, IA, User Flows, Validation Findings: not created yet.
- Deliver: Solution Prioritization, usability testing, post-launch findings: not created yet.
- Define 2.5 stays in Define for now; pipeline places assumptions in Develop.
- Solution and User Flow steps in traceability lines remain flagged as not created yet.

## Git mirror

Deferred. No Notion content mirrored to git docs. Logs only on branch `hermes/work-004` with the NOTION-ALIGN-003 log cherry-picked from `9a25ef9`. Fresh worktree off `origin/main`, never `~/.local/state/git-sync/worktree` (update monitor folder).
