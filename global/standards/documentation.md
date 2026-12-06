# Documentation Standard

## Source of truth

- **Git (this repository) is canonical** for this workspace's shared standards, process docs, bots, scripts, and change history.
- **Split:** Notion = Product/UX docs; Figma = design; Git = code and everything else (plus a daily read-only mirror of Notion).
- **Notion is canonical only for Product and UX docs** (each project's PRD and Product/UX phase docs), which live in that project's own Notion space, linked from its root page (the single entry point); Notion is canonical always (read Notion first); git `<app>/docs/product/` + `docs/ux/` are a read-only mirror refreshed from Notion daily (Hermes job) or on "sync git", and worker drafts are scratch inputs, never the source. Git is canonical for everything else (UI, Dev, code, and decisions). Phase-doc Notion updates are written directly to Notion (including the root-page link update) on user's `"push"`, after findings are shown and discussed in chat per `global/standards/app-AGENTS.md` (never auto-pushed or auto-edited before review); merges to the repo's default branch and public portfolio releases still require user approval.
- **Figma** holds design-system documentation and selected main-screen references only; implemented screens are code-first.
- Large/binary design assets stay in their source system, referenced by stable link + metadata in Git — not copied into Git.

## Where artifacts live

Each app keeps its docs in its own repo under `<app>/docs/` (`product/`, `ux/`, `ui/`, `dev/`, `decisions/log.md`, `logs/`) per `global/standards/app-AGENTS.md`. This workspace holds only shared process, standards, bots and scripts.

## Writing rules

1. Every material claim links to its evidence: research → source findings; design choice → decision record / code / Figma; metric → verified analytics. **No invented metrics, no exaggerated contribution claims.**
2. State limitations and uncertainty explicitly; unfinished work is labeled `draft`.
3. Never commit credentials, private user data, or unapproved sensitive evidence. Redact first. (Retention/redaction rules for sensitive research are an open item — define before handling such material.)
4. Naming: lowercase-kebab. One active file per artifact; history lives in Git, not in `final-v2-real.md` copies.

## Publication to Notion

1. See `global/standards/app-AGENTS.md` for Product/UX Notion updates (Notion on user's `"push"` after review; git mirror daily or on "sync git"); merges to the repo's default branch and public portfolio releases still require user approval.
2. Record provenance in the task log: source commit + Notion page ID.
3. Merging does not trigger portfolio release. On conflict, live Notion wins for Product/UX content and Git wins for everything else (per `global/standards/app-AGENTS.md`); unresolved conflicts are raised to the user.
