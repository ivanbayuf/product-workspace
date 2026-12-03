# Documentation Standard

## Source of truth

- **Git (this repository) is canonical** for this workspace's shared standards, process docs, bots, scripts, and change history.
- **Notion is canonical for each project's PRD and phase docs** (Product → UX → UI → Dev), which live in that project's own Notion space, linked from its root page (the single entry point); no duplicate copies in git or chat. Phase-doc Notion updates are synced (including the root-page link update) on user's `"push"` after review per `global/standards/app-AGENTS.md` (never auto-pushed or auto-edited before review); merges to the repo's default branch and public portfolio releases still require user approval.
- **Figma** holds design-system documentation and selected main-screen references only; implemented screens are code-first.
- Large/binary design assets stay in their source system, referenced by stable link + metadata in Git — not copied into Git.

## Where artifacts live

Each app keeps its docs in its own repo under `<app>/docs/` (`product/`, `ux/`, `ui/`, `dev/`, `decisions/log.md`, `logs/`) per `global/standards/app-AGENTS.md`. This workspace holds only shared process, standards, bots and scripts.

## Writing rules

1. Every material claim links to its evidence: research → source findings; design choice → decision record / code / Figma; metric → verified analytics. **No invented metrics, no exaggerated contribution claims.**
2. State limitations and uncertainty explicitly; unfinished work is labeled `draft`.
3. Never commit credentials, private user data, or unapproved sensitive evidence. Redact first. (Retention/redaction rules for sensitive research are an open item — define before handling such material.)
4. Naming: lowercase-kebab. One active file per artifact; history lives in Git, not in `final-v2-real.md` copies.
5. Every phase doc (Product → UX → UI → Dev) ends with a short chain: Source → Decision → Output, naming the input doc, the decision made, and the artifact produced — one line each.

## Publication to Notion

1. See `global/standards/app-AGENTS.md` for live Product/UX Notion mirror updates (synced on user's `"push"` after review; never auto-pushed before review); merges to the repo's default branch and public portfolio releases still require user approval.
2. Record provenance in the task log: source commit + Notion page ID.
3. Merging does not trigger portfolio release. If manual Notion edits conflict with Git, Git wins and the conflict is raised to the user (open item: exact conflict policy).
