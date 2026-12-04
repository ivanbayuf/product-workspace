Read inputs: task log latest entry (TRACE-001.md:90-96, ds-flash-4 critique), `docs/dev/critiques/2026-12-03-ds-flash-4.md`, `global/standards/documentation.md`, `global/standards/app-AGENTS.md`, `AGENTS.md:49`, `global/process/prd.md:288-292`, tails of `ux.md`/`ui.md`/`dev.md`. No files edited, created, or deleted.

# TRACE-001 round 4 retry summary (glm-flash)

## Scope check
- Edit only: `global/standards/documentation.md`, `AGENTS.md` (see path note), `global/standards/app-AGENTS.md`, one chain line each in `global/process/ux.md`, `global/process/ui.md`, `global/process/dev.md`.
- Path note: the step named `global/AGENTS.md` line 49, but no `global/AGENTS.md` exists in the repo. The line "Git is the canonical source for documentation, decisions, and change history" is at the repo root `AGENTS.md:49` (confirmed by grep; also mirrored unqualified at `README.md:30`, out of scope, flagged only). Round 4 edits therefore target `AGENTS.md:49` at the repo root.

## Planned edits

1. `global/standards/documentation.md` (fix self-contradiction; keep lines 6 and 20 untouched):
   - Line 12: replace with a split sentence: project PRD/phase docs (Product → UX → UI → Dev) live in that project's Notion space per line 6, not in `<app>/docs/`; git keeps only shared workspace standards, process docs, bots, scripts, and per-app `docs/logs/` and `docs/decisions/log.md` task records. Keep the pointer to `app-AGENTS.md`.
   - Line 24: replace "live Product/UX Notion mirror updates" wording so Notion is described as canonical for project docs (synced on user's `"push"` after review; never auto-pushed before review; repo merge and portfolio release still user-gated), not as a mirror.
   - Line 25: provenance recorded in the task log becomes "Notion page ID + task log entry" (drop "source commit" as the primary artifact).
   - Line 26: keep "Merging does not trigger portfolio release." Replace "Git wins" with: for project PRD/phase docs, Notion wins and conflicts are raised to the user; for shared workspace standards/process/bots/scripts, Git wins; exact conflict policy remains an open item.
2. `AGENTS.md:49` (repo root): qualify the Git-canonical scope, e.g. "Git is the canonical source for this workspace's standards, process docs, bots, scripts, and change history; each project's PRD and phase docs are Notion-canonical (see `global/standards/documentation.md`)."
3. `global/standards/app-AGENTS.md`:
   - Lines 11-14 (Roles): route Product, UX, and UI docs to the project's Notion space (per `documentation.md` line 6) instead of `docs/product/`, `docs/ux/`, `docs/ui/`; Dev keeps app code and task logs in git. Critiques/decisions destinations: unknown whether Notion pages exist for them; keep git destinations for logs unless the user says otherwise.
   - Line 21 (Precedence): remove "pulled git docs win" for project docs; for project PRD/phase docs, live Notion wins and conflicts go to the user; git wins for shared workspace rules and `docs/logs/`/`docs/decisions/log.md` records.
   - Line 34 ("push"): Notion stays the push target for project docs; the git side becomes task logs and decision records rather than `docs/` doc copies (wording change only, gate unchanged).
4. Chain line (matches `prd.md:290` wording, no em dashes, added near each file's rules/quality section end, before the closing log tables):
   - Text for all three files: "Every phase doc ends with a short chain: Source → Decision → Output, naming the input doc, the decision made, and the artifact produced. One line each."
   - `ux.md`, `ui.md`, `dev.md`: one added line each, minimal diff.

## Constraints honored
- No em dashes in any added or edited text; arrows (→) kept for the chain.
- `documentation.md` lines 6 and 20 untouched; existing correct content kept.
- Minimal diffs, no new files, no commit, no push, no Notion URLs added.

## Not checked / unknown
- Live Notion workspace state, whether project root pages exist, and whether any orchestrator injects `documentation.md` into prompts (same unknowns as ds-flash-4).
- Whether Notion pages exist for critiques/decisions per app; kept git destinations for those.
- `README.md:30` mirrors the same unqualified Git-canonical line; out of this step's scope, flagged for the dev owner.
