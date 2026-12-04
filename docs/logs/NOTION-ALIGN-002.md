# Task log: NOTION-ALIGN-002

## 2026-12-04 · orchestrator · intent

Goal: complete the agreed minimal Notion alignment for Heartbreak Recovery using the existing page tree and content only.

Requested edits:
1. Connect existing artifacts using direct hyperlinks: Research → Problem → HMW → Solution → User Flow → Feature / PRD.
2. Link usability testing and post-launch findings to the relevant solutions or flows.
3. Rename `3. Product definition` to `3. Develop` and `4. Delivery` to `4. Deliver`. Add short descriptions to all four phases.
4. Add one tool ownership note on the project home: Notion = product thinking and UX logic; Figma = visual design; Code = implementation.

Hard constraints:
- Reuse existing content. Do not invent missing links. Flag unresolved relationships explicitly.
- No new databases, IDs, templates, systems, or restructuring.
- Do not modify the canonical PRD (`425d3564-4db7-81f5-8f39-ce7d01459f93`).
- Do not modify Define 2.1–2.5 or reconcile their decisions against the PRD.
- Keep existing open questions and decision gates, including the AI-in-v1 discrepancy.
- Do not modify the worker pipeline.
- No new pages. Renames only for the two named phase pages.
- Root callout links to the renamed pages must be updated to the same page URLs (page IDs stay the same).

Worktree: `/home/ubuntu/.local/state/git-sync/worktree` (branch `hermes/work`, clean at start).
Inspection input: `docs/product/notion-align-inspection.md`.

Role: Product. Run through `hermes-delegate`.

## 2026-12-04 · orchestrator · added scope (user clarification)

The Notion integration must work for both Hermes and Orca, across all product projects, not only Heartbreak Recovery. Keep the implementation lean:
- Notion is the shared source of truth for product thinking, research, UX logic and PRDs.
- Both Hermes and Orca should be able to search, read, create and update authorized Notion content.
- Both agents must follow the same four-phase structure and hyperlink traceability conventions.
- Avoid duplicate documentation or conflicting copies between agents.
- Apply the agreed Notion alignment to Heartbreak Recovery as the initial pilot, without restructuring other projects.

Before claiming integration complete, verify that both Hermes and Orca can access and correctly use the same Notion workspace. Report permission or integration gaps separately. This shared-agent rule does NOT authorize new infrastructure, databases, IDs, templates or restructuring, and does not change the current Notion edit scope.

## 2026-12-04 · orchestrator · cleanup verification and final edit

Live Notion re-read before this entry confirmed the 12:03 run had already applied all four phase descriptions, both phase renames, the root ownership callout, and the traceability lines on Discover, Define, Develop and Deliver. No correction was needed for those items.

Final defects found and fixed in live Notion:
- UX shell page (`424d3564-4db7-81a1-a698-ffd55f664b72`) had `ux-synthesis.md` hyperlinked to the invalid URL `http://ux-synthesis.md/`. Block `424d3564-4db7-817f-ad2e-c5f838ac9869` was rewritten as plain text: `UX phase output (ux-synthesis.md): findings, personas, IA, flows. Not run yet — PRD approval required first.`
- Dev shell page (`424d3564-4db7-81d7-bfa2-d552fa5dda96`) had `review.md` hyperlinked to the invalid URL `http://review.md/`. Block `424d3564-4db7-810b-a8e4-e4b79a307d08` was rewritten as plain text: `Dev phase output: code, review.md. Not run yet — PRD approval required first.`

Verified after edit: both pages re-read from live Notion. Both now contain the exact plain-text sentences above with no link targets. No other Notion page or block was changed in this pass.

Still flagged, no edit made because no real artifact exists:
- Solution and User Flow pages are absent. The chain text reads `(not created yet)`.
- Usability testing and post-launch findings are absent. The Deliver chain line reads `(not created yet)`.
- Root home still has `Figma: [add link]` and `Repo: [add link]` placeholders.
- Define 2.3 has no direct hyperlink in the chain, but the phase pages link to it.

Status: Notion cleanup DONE. Remaining items are missing real artifacts, not missed edits. No repo-guard action, no worktree use, no new pages, no canonical PRD edit, no delegate run.
