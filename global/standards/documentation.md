# Documentation Standard

## Source of truth

- **Git (this repository) is canonical** for all editable documentation, decisions, and change history.
- **Notion** acts as a live Product/UX mirror of `docs/ux-product`, synced (Notion + `docs/ux-product` commit/push) on user's `"push"` after review per `global/standards/app-AGENTS.md` (never auto-pushed before review); merges to the repo's default branch and public portfolio releases still require user approval.
- **Figma** holds design-system documentation and selected main-screen references only; implemented screens are code-first.
- Large/binary design assets stay in their source system, referenced by stable link + metadata in Git — not copied into Git.

## Where artifacts live

| Role | Path |
|---|---|
| Product | `projects/<slug>/product/` — brief, opportunity assessment, strategy, scope, PRD |
| UX | `projects/<slug>/ux/` — research, findings, personas, journeys, IA, flows, usability reports |
| UI | `projects/<slug>/ui/` — visual direction, design-system docs, review findings |
| Engineering | `projects/<slug>/engineering/` — technical plan, architecture, release/ops notes |
| Decisions | `projects/<slug>/decisions/` — decision records, including stage approvals |
| Evidence | `projects/<slug>/evidence/` — source references, approved assets, verification evidence |
| Portfolio | `projects/<slug>/portfolio/` — case-study drafts and publication status |

App repositories keep active project docs under `<app>/docs/` per `global/standards/app-AGENTS.md` (not `projects/<slug>/`).

## Writing rules

1. Every material claim links to its evidence: research → source findings; design choice → decision record / code / Figma; metric → verified analytics. **No invented metrics, no exaggerated contribution claims.**
2. State limitations and uncertainty explicitly; unfinished work is labeled `draft`.
3. Never commit credentials, private user data, or unapproved sensitive evidence. Redact first. (Retention/redaction rules for sensitive research are an open item — define before handling such material.)
4. Naming: lowercase-kebab. One active file per artifact; history lives in Git, not in `final-v2-real.md` copies.
5. New project → copy the files from `global/templates/`, then register it in `indexes/projects.yaml` and fill in `manifest.yaml`.

## Publication to Notion

1. See `global/standards/app-AGENTS.md` for live Product/UX Notion mirror updates (synced on user's `"push"` after review; never auto-pushed before review); merges to the repo's default branch and public portfolio releases still require user approval.
2. Record provenance in the manifest: source commit + Notion page ID.
3. Merging does not trigger portfolio release. If manual Notion edits conflict with Git, Git wins and the conflict is raised to the user (open item: exact conflict policy).
