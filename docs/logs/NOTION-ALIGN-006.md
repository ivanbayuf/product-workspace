# NOTION-ALIGN-006 log

Date: 2026-12-04 (WIB). Repo: product-workspace, worktree `/home/ubuntu/code/worktrees/worker-notion-001`, branch `hermes/work-notion-006` (from origin `hermes/work` d691e84).

## Request

Replace the Discover synthesis on Notion page `1. Discover` (ID `42ad3564-4db7-814f-a3c0-ee37edf09265`) with the approved revised draft sections "How to read this" through "Gaps". Back up the current page first. Remove old section 11 from Discover. Move the 37 participant rows from that section into the User Interviews database as 37 rows with the 11 source columns, Source = "User interview". Rename the database title property "Finding" to "Name", add the other 10 source columns, keep Source, Date, Notes, Evidence link, Theme, Confidence. Trash the 5 interview "finding" rows because they are covered by the synthesis. Keep the expert interview row. Log and push to `hermes/work`.

Approved draft changes:
- Clause "which supports a no-DM, no-ranking feed with moderation" removed from the "Strangers and groups" item on the Discover page.
- Section C (coverage list + source access note) stays in this log and the draft file only, not on the Discover page.
- Section B goes into the User Interviews database, not onto the Discover page.

## What was done (live Notion API)

- Backup of the before state (Discover blocks + User Interviews schema and 6 rows) saved to `/home/ubuntu/ops/notion-page-backups/NOTION-ALIGN-006-backup-20261204-145835.json`. Verification snapshots saved in the same folder.
- Discover page: all 44 synthesis blocks deleted. The two child database views and the two final traceability paragraphs were preserved. The 47 new blocks from the approved draft were appended in order, then the two traceability paragraphs were moved back to the end. Final page has 51 blocks, starts with the two database views, then "How to read this" through "Gaps", then Owns/Traceability.
- User Interviews data source `f8d5660e-8c28-4472-9777-8f251a96b72a`: title property renamed "Finding" -> "Name". Ten rich_text properties added: Sex, Since breakup, Who ended it, Type, Contact now, Closure, Thinking, Main coping, Self-compassion, Status. Kept Source, Date, Notes, Evidence link, Theme, Confidence.
- 37 participant rows created with Source = "User interview", all 11 source columns filled from draft section B (Dana, Mika, Naila, Alisha, Nay, Taffy, Reza, Ulya, Edo, Indira, Rizvan, Icha, Monica, Lisa, Selvy, Rona, Aufa, Olivia, Balqis, Wulan, Meizyah, Arif, Fahmi, Aurora, Ayi, Sulis, Alia, Zara, Ona, April, Naira, Yanuar, Ziyad, Helmi, Khalid, Tomo, Alim).
- The 5 interview "finding" rows were trashed via `DELETE /v1/blocks/{id}` after `PATCH /v1/pages/{id} {"archived":true}` was rejected by the 2026-03-11 API. All are covered by the synthesis as approved:
  - Lack of closure -> Unanswered "why" / closure patterns
  - Numbness or repressed emotion -> Delayed grief, suppression, oscillation
  - "I recovered by myself" -> Distraction pattern and "What helps"
  - Relapses triggered by memories, places, dreams, work -> Rumination and triggers
  - Self-blame and lower self-worth after infidelity -> Self-worth pattern and infidelity
- Expert row "Expert interviews: 2 clinical psychologists (Nov 2026)" kept with Source = "Expert interview".
- One stale gap bullet was rewritten to point participant data to the User Interviews database rather than the removed section 11 table.

## Verified

- Database query after all writes: 38 rows total, 37 with Source = "User interview", 1 with Source = "Expert interview", no leftover finding rows.
- Discover page read-back: 51 blocks, "11. Participant coding" absent, old `~24/37` wording absent, "Strangers and groups" item has no no-DM clause, no stale section 11 table reference.
- repo-guard show verified product-workspace; repo-guard check --project product-workspace exited 0.

## Files in this commit

- `docs/discover/NOTION-ALIGN-006-revised-draft.md`: the approved revised synthesis draft, including section B (row source) and section C (coverage list, log only).
- `docs/logs/NOTION-ALIGN-006.md`: this log.

No source code files edited.
