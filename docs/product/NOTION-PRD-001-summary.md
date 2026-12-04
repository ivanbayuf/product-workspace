# NOTION-PRD-001 — Heartbreak Recovery PRD Consolidation Summary

- **Task:** `NOTION-PRD-001`
- **Date:** 2026-12-04
- **Workspace:** Heartbreak Recovery App (`3fad3564-4db7-81ef-a462-d844aab00fc8`) only
- **Canonical PRD:** `PRD — Heartbreak Recovery` (`425d3564-4db7-81f5-8f39-ce7d01459f93`) — active (`archived=False`, `in_trash=False`)
- **Redundant PRD:** `Product — PRD` (`424d3564-4db7-810f-8509-eb7bdf558447`) — archived (`archived=True`, `in_trash=True`)
- **Result:** Consolidated into one canonical Notion PRD page with all unique relevant content preserved, all 106 duplicate appended blocks removed, workspace references updated, redundant page archived, and live state verified via read-back.

## 1. Pre-Edit Reproduction (Before Fix)

Read both pages fully via the Notion API (`2022-06-28`) before making any edits. Note that the canonical page uses 13 numbered top-level sections (`1. Vision and scope` through `13. Risks and mitigations`, including `3. Business model`), while `Product — PRD` was the earlier 12-section v1 draft. A previous edit on `2026-12-04T02:21:00.000Z` had appended 106 duplicate blocks (`[631]`–`[736]`, IDs `42cd3564-*`) copying `Product — PRD` Sections 8–12 onto the end of the canonical page.

```text
=== CANONICAL: PRD — Heartbreak Recovery (425d3564-4db7-81f5-8f39-ce7d01459f93) ===
archived=False in_trash=False last_edited=2026-12-04T02:21:00.000Z total_top_blocks=737 headings=99
Headings (canonical body [000..630] + appended duplicate tail [631..736]):
  [000] heading_1 (425d3564-4db7-818f-975b-de5ce39ed0c2): Heartbreak Recovery PRD
  [001] heading_2 (425d3564-4db7-818f-92df-f8a1ddd358e3): 1. Vision and scope
  [025] heading_2 (425d3564-4db7-81c0-a683-cb70453fdc01): 2. Problem and evidence
  [040] heading_2 (425d3564-4db7-81f6-9f9c-c93b1ffef29b): 3. Business model
  [094] heading_2 (425d3564-4db7-810e-925e-c3fc2b0704db): 4. Goals and non-goals
  [130] heading_2 (425d3564-4db7-8106-a0e2-c9ed0a646bd7): 5. Scope
  [131] heading_2 (425d3564-4db7-8169-96b5-ed382eeecf18): MVP v1
  [228] heading_2 (425d3564-4db7-81ae-9452-ea3f48603525): Platform delivery
  [255] heading_2 (425d3564-4db7-81c6-973c-daa3ac494163): Later phases
  [280] heading_2 (425d3564-4db7-817b-810a-d2e08e70b628): 6. Product principles
  [301] heading_2 (425d3564-4db7-8186-85e2-ce7f25abdeab): 7. Functional requirements
  [342] heading_2 (425d3564-4db7-817b-98f9-d63be7a8cf37): 8. Non-functional requirements
  [401] heading_2 (425d3564-4db7-81cd-804f-e0582a84ddd2): 9. Safety and ethics
  [450] heading_2 (425d3564-4db7-8147-9f05-f3557db1a821): 10. Success metrics
  [504] heading_2 (425d3564-4db7-8101-96a8-fcd9cc2afb20): 11. Acceptance criteria
  [592] heading_2 (425d3564-4db7-818f-b482-e1a0a70f6f50): 12. Open questions for Ivan
  [628] heading_2 (425d3564-4db7-8116-b71d-db6138bb57aa): 13. Risks and mitigations
  --- DUPLICATE APPENDED TAIL (106 blocks, 42cd3564-*) ---
  [631] heading_1 (42cd3564-4db7-81e0-8985-f7d6d0ff6767): Safety and ethics (Section 8)
  [632] heading_2 (42cd3564-4db7-81c1-a0a0-d242eca24add): Crisis protocol
  [639] heading_2 (42cd3564-4db7-8133-bfe0-c4c016424548): Abuse and relationship danger
  [642] heading_2 (42cd3564-4db7-816b-8a95-ec8efade08c5): Dependency guardrails
  [645] heading_2 (42cd3564-4db7-8151-8659-d555c45fc6f6): Age and vulnerable users
  [647] heading_1 (42cd3564-4db7-8104-8abe-c8c7039e2b1e): Success metrics (Section 9)
  [649] heading_2 (42cd3564-4db7-81bf-817b-db2f35a02648): Product usefulness
  [655] heading_2 (42cd3564-4db7-81f1-98f3-d9671a1fc045): Technical reliability
  [657] heading_2 (42cd3564-4db7-8100-9401-e2074cd46a23): Safety and privacy
  [662] heading_2 (42cd3564-4db7-8175-874f-dd307527349f): Retention and graduation diagnostics
  [668] heading_1 (42cd3564-4db7-8197-88b8-c3762e3f5194): Acceptance criteria (Section 10)
  [669] heading_2 (42cd3564-4db7-8191-a2fb-de5d7f62ccb3): Launch gates (only Ivan marks a gate passed)
  [676] heading_3 (42cd3564-4db7-81a2-b1ea-c212cace379f): Candidate resources for G2 (verify before use)
  [684] heading_2 (42cd3564-4db7-81bc-936a-f6902bd0a4de): Key acceptance criteria (full checklist in repo PRD.md)
  [694] heading_1 (42cd3564-4db7-8175-926d-c47249171575): Open questions for Ivan (Section 11)
  [716] heading_1 (42cd3564-4db7-8184-bb3d-c949f9f59a67): Risks and mitigations (Section 12)
Duplicate headings: {'Check-ins and contact': 2, 'Privacy': 2, 'Business boundaries': 2, 'Crisis protocol': 2, 'Abuse and relationship danger': 2, 'Dependency guardrails': 2, 'Safety and privacy': 2}

=== REDUNDANT: Product — PRD (424d3564-4db7-810f-8509-eb7bdf558447) ===
archived=False in_trash=False last_edited=2026-11-26T13:54:00.000Z total_top_blocks=250 headings=45
Duplicate headings: NONE
```

## 2. Changes Applied

### Canonical Page (`PRD — Heartbreak Recovery`, `425d3564-4db7-81f5-8f39-ce7d01459f93`)
1. **Removed duplicate appended sections:** Deleted all 106 appended duplicate blocks (`[631]`–`[736]`, `42cd3564-*`) after verifying they were copies of `Product — PRD` Sections 8–12.
2. **Preserved unique relevant content from `Product — PRD` into the matching canonical sections:**
   - **Section 10 (`10. Success metrics` → `Business and lifecycle`):** Added `Organic acquisition source via referral_source on landing_viewed, without storing sensitive search terms.`
   - **Section 11 (`11. Acceptance criteria`):**
     - Updated `Launch gates` heading (`425d3564-4db7-811b-bd8c-d3b8c7d4cc40`) to `Launch gates (only Ivan marks a gate passed)`.
     - Inserted `Candidate resources for G2 (verify before use)` (`heading_3`) plus all 7 candidate resource bullets (Indonesia 112, Indonesia police 110, Healing119 119 ext. 8, SAPA 129 / WhatsApp 08111-129-129, Into The Light Indonesia `intothelightid.org`, Find A Helpline `findahelpline.com`, and conditional US 988 / UK & Ireland Samaritans 116 123).
     - Added the `Dependency guardrails` acceptance checklist item (`to_do`, unchecked) under `Voice and text`.
   - **Section 12 (`12. Open questions for Ivan` → `Product and operations`):** Added 2 unique open questions:
     - `Is a neutral app name or disguise mode necessary for the initial user group?`
     - `What is the supported behavior if a user appears to be a minor?`
   - **Section 13 (`13. Risks and mitigations`, table `425d3564-4db7-8164-bc47-d6da1f0cc7af`):** Appended 3 unique risk rows (total rows increased from 34 to 37 including header / 36 risks):
     - `Abuse treated as ordinary breakup distress` (`High`)
     - `Users cannot discover the product` (`High`)
     - `Feedback burdens distressed users` (`Medium`)

### Workspace References Updated (Heartbreak Recovery Only)
1. **`3. Product definition` (`42ad3564-4db7-8172-84b5-c15383c88674`):**
   - Updated intro paragraph (`42ad3564-4db7-816d-8bc6-c79883bcd6de`) and callout (`42ad3564-4db7-8163-bdc6-da64a9482ca0`, preserving icon/color) to link directly to `PRD — Heartbreak Recovery` as the single canonical PRD and note `Product — PRD` was merged and archived on 2026-12-04, while preserving the open reconciliation gate with Define 2.4 positioning C.
2. **`Define 2.4: Positioning, principles + success metrics` (`415d3564-4db7-812e-85c5-c260b221b5c3`):**
   - Updated unchecked open item (`42ad3564-4db7-817c-8815-d9fc58bcaf4d`, kept `checked=False`) to reference the single canonical page `PRD — Heartbreak Recovery` instead of "two PRDs", keeping the AI-spine vs Define 2.4 positioning C decision gate open.
3. **`Define 2.5: Assumptions + risks` (`42ad3564-4db7-81e0-9071-dc24a608abaa`):**
   - Updated risk row `R8` (`42bd3564-4db7-8104-b0c7-ec4a18c628f5`) and unchecked open check (`42bd3564-4db7-8135-bbb7-cce143d0acd8`, kept `checked=False`) to point at `PRD — Heartbreak Recovery` and reflect consolidation while keeping the Define 2.4 reconciliation gate open for Ivan.

### Redundant Page Archived
- Archived `Product — PRD` (`424d3564-4db7-810f-8509-eb7bdf558447`) via `PATCH /v1/pages/424d3564-4db7-810f-8509-eb7bdf558447` (`{"archived": true}`).

## 3. Post-Fix Verification Output

Reran the live Notion read on both pages and all updated references after the edits:

```text
=== CANONICAL: PRD — Heartbreak Recovery (425d3564-4db7-81f5-8f39-ce7d01459f93) ===
archived=False in_trash=False last_edited=2026-12-04T02:35:00.000Z total_top_blocks=643 headings=84
Top-level H1/H2 sections:
  [000] heading_1: Heartbreak Recovery PRD
  [001] heading_2: 1. Vision and scope
  [025] heading_2: 2. Problem and evidence
  [040] heading_2: 3. Business model
  [094] heading_2: 4. Goals and non-goals
  [130] heading_2: 5. Scope
  [131] heading_2: MVP v1
  [228] heading_2: Platform delivery
  [255] heading_2: Later phases
  [280] heading_2: 6. Product principles
  [301] heading_2: 7. Functional requirements
  [342] heading_2: 8. Non-functional requirements
  [401] heading_2: 9. Safety and ethics
  [450] heading_2: 10. Success metrics
  [505] heading_2: 11. Acceptance criteria
  [602] heading_2: 12. Open questions for Ivan
  [640] heading_2: 13. Risks and mitigations
All repeated heading texts across entire page: {'Check-ins and contact': 2, 'Privacy': 2, 'Business boundaries': 2}
  (Note: 'Check-ins and contact', 'Privacy', and 'Business boundaries' each appear once as H3 under Section 7 Functional requirements and once as H3 under Section 11 Acceptance criteria.)
Last block [642] paragraph (425d3564-4db7-810b-8fb5-fa878378cccb): Heartbreak Recovery succeeds when it reliably helps a person complete one private, safe, structured support loop, produces trustworthy evidence about what should come next, and lets people leave well when they recover.
Section 13 Risks table rows (incl. header): 37 (36 risks)
Last 3 risk rows:
  | Abuse treated as ordinary breakup distress | High | Danger routing, written danger test set, no contact advice, verified local safety resources, human review of scripted responses |
  | Users cannot discover the product | High | Test one acquisition surface immediately, measure referral source, publish breakup-moment content only after the core flow works |
  | Feedback burdens distressed users | Medium | One optional question per session, fixed priority order, privacy question on a skippable post-response screen |

=== REDUNDANT: Product — PRD (424d3564-4db7-810f-8509-eb7bdf558447) ===
archived=True in_trash=True last_edited=2026-12-04T02:35:00.000Z

=== UPDATED WORKSPACE REFERENCES ===
3. Product definition (42ad3564-4db7-8172-84b5-c15383c88674) active children:
  [00] paragraph (42ad3564-4db7-816d-8bc6-c79883bcd6de): The single canonical PRD source of truth lives here: PRD — Heartbreak Recovery (https://app.notion.com/p/425d35644db781f58f39ce7d01459f93) (consolidated from 'Product — PRD', which was merged and archived on 2026-12-04).
  [01] child_page (425d3564-4db7-81f5-8f39-ce7d01459f93): PRD — Heartbreak Recovery
  [02] callout (42ad3564-4db7-8163-bdc6-da64a9482ca0): Consolidated 2026-12-04: PRD — Heartbreak Recovery (https://app.notion.com/p/425d35644db781f58f39ce7d01459f93) is now the single canonical PRD source of truth ('Product — PRD' has been merged into it and archived). Still open before build: reconcile this canonical PRD with Define 2.4 positioning C (AI not in v1; saved items + psychologist report in v1). Do not let a PRD introduce a new product thesis without a recorded decision.
  Define 2.4 open item (to_do 42ad3564-4db7-817c-8815-d9fc58bcaf4d, checked=False): Unresolved: reconcile the single canonical PRD (PRD — Heartbreak Recovery (https://app.notion.com/p/425d35644db781f58f39ce7d01459f93) in 3. Product definition; 'Product — PRD' merged and archived 2026-12-04) with this page's 'AI not in v1' trade-off and 'psychologist report in v1' scope (the canonical PRD still makes an LLM call the spine). Recorded as a decision gate, not a wording fix.
  Define 2.5 R8 row (table_row 42bd3564-4db7-8104-b0c7-ec4a18c628f5): R8 | Canonical PRD vs Define 2.4 scope conflict (two PRDs consolidated 2026-12-04) | Single canonical PRD is now PRD — Heartbreak Recovery (https://app.notion.com/p/425d35644db781f58f39ce7d01459f93) ('Product — PRD' merged and archived); decision gate in 3. Product definition remains open until reconciled with Define 2.4 positioning C before build. Observer: owner to assign
  Define 2.5 open check (to_do 42bd3564-4db7-8135-bbb7-cce143d0acd8, checked=False): Ivan: confirm 2.4 Proposed items — principles, metrics, brand attributes; reconcile canonical PRD (PRD — Heartbreak Recovery (https://app.notion.com/p/425d35644db781f58f39ce7d01459f93)) with 2.4 positioning C — proposed date: 2026-12-17
```

## 4. Skipped / Open Risks

- Skipped local repo edits (`~/apps/heartbreak-recovery/PRD.md`, `.notion-update.json` baseline hash for Define 2.4, and `docs/logs/NOTION-PRD-001.md`) per this step's no-file-edit rule; if `notion-update-page` is later run on `Define 2.4`, its baseline hash will need refreshing.
- Open decision risk: the canonical PRD (`PRD — Heartbreak Recovery`, 13 sections) still uses an LLM-call spine, which remains unreconciled with `Define 2.4` positioning C (`AI not in v1; saved items + psychologist report in v1`) — left open for Ivan before build.
