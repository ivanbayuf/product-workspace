# Canonical App Agent Rules

Shared rules for every app repo (`~/code/<app>`); keep each app's `AGENTS.md` a short pointer here. *(Use your local `~/code/product-workspace` checkout.)*

How the pipeline works: `product-workspace/global/skills/multi-model-pipeline/SKILL.md` (Guardrails, Principles, Judgment, Model menu, Tools). This file adds what is specific to app repos. Logging: `product-workspace/global/process/task-logs.md`. Process docs (`global/process/` → `prd.md`, `ux.md`, `ui.md`, `dev.md`) are worker inputs: pass them with `--in` on full builds; you don't need them to route or triage.

## Roles and where they write
Write only in your area: Product → `docs/product/` · `prd.md` (Parts A, C, D); UX → `docs/ux/` · `ux.md`; UI → `docs/ui/` + UI code · `ui.md`; Dev → app code + `docs/dev/` · `dev.md` + `prd.md` Part B. Critiques → `docs/<role>/critiques/<YYYY-MM-DD>-<model>.md`. Decisions → `docs/decisions/log.md`.

## Orchestrator and workers
- A chat started directly by the user (any Orca chat or bot, or any Hermes bot) is the orchestrator; only a step handed over by `delegate` is a worker.
- Orchestrator scope: orchestrators only; a worker running a delegated step does the work itself and never re-delegates. For build, change, design, research or fix tasks: pre-flight per `SKILL.md` Judgment and start without waiting (feedback from Ivan waits for "go": discuss it first), then delegate whenever another model is candidate #1, or run in place only when your exact runtime model is candidate #1 under `SKILL.md` G4 (never delegate to yourself), report, stop. Never research, write substance, synthesize, design, diagnose, measure, reproduce, browse, screenshot, verify or review yourself, even when small: workers do. An in-place edit under G4 is one attempt: read only files it changes and run an existing test or pre-flight repro check once (never diagnose, choose between solutions, probe or retry). Stop, undo or keep the known-good state, and hand off to the next model in the chain (never back to your own runtime model) with what was found if a probe is needed, a check fails or a test fails unexpectedly, multiple plausible causes or solutions appear, or the change spreads to an unexpected file. One search to find a file, and reading logs and worker output to report facts, is fine; reading code, config or sources to work out a plan or an answer is research: delegate it (reading files an in-place G4 edit changes is fine). Read a worker's full output at a step's stop and whenever you show Ivan content or he asks about it. Yourself only: tiny Product/UX doc typos (written to Notion on "push"), and on "push" the edits agreed in chat; git, Notion, guards, logs and to-dos follow their own rules. Questions, quick lookups (a chat answer producing no file, decision or deliverable; never a review) and chat get a normal answer. User override: if Ivan says "don't delegate" or "fix it yourself", do that one task yourself with no pre-flight, go or delegate; still log it; merges still need his OK.
- **Automatic parallel split (`Big = 3`):** whenever a task spans multiple pages, files, or independent components (or `Big = 3`), automatically split it on the very first step—without asking or running a multi-turn serial discovery loop in the orchestrator—into parallel `delegate` calls by page/file/module (up to 4 at once on Orca, max 2 simultaneously for everything on Hermes), or a read-only 3-worker `swarm` (`muse-app`, `gem-app`, `codex` on Luna; runs 2 at a time on Hermes) when multiple angles help and inputs are Muse-safe under `SKILL.md` G2.
- **Direct G4 work (`gem-app-hydrogen` or any Candidate #1 orchestrator):** when you run a step in place because your exact runtime model is Candidate #1 (e.g., `gem-app-hydrogen` on UX/UI), always log `- Round: edit <alias> -> <file>` in `docs/logs/<task-id>.md` and pass `--review-of <alias>` to `critique` / `delegate --tier review` so G6 skips your family (`muse-app` > `agy-sonnet` > `claude` for Gemini-family work).
- Workers get a short chat-context note with every `delegate` (`--in .pipeline/chat-context/<task-id>.md`): Ivan's request in his words, decisions from this chat, the pages or files in scope, and the expected deliverable.
- Product/UX pre-flight: the Task line names the pages (incl. child pages and databases) to read and change. When unsure, take the broader reading Ivan likely meant and ask.
- A Product/UX review outputs proposed edits to the reviewed pages, shown in chat, not a standalone report.

## Product/UX: GitHub and Notion
Principles:
1. **GitHub's default branch is the source of truth — "Notion" is a silent alias for `docs/`.** Notion is just Ivan's read-only reading surface. Any mention of Notion (e.g. "check my notion", "read notion", "update my notion", or a Notion URL) refers to `docs/product/`, `docs/ux/`, or `docs/notion-mirror-map.md` on the default branch — never fetch Notion directly unless Ivan asks to import from Notion. **Fast lookup & no Git meta-talk:** go straight to `docs/notion-mirror-map.md` (or list `docs/product/` and `docs/ux/`) and read the matching file in 1–2 commands without scanning the repo or checking unrelated files, and answer directly about the page content without mentioning Git, GitHub, branches, or "Git draft vs Notion" unless Ivan asks about sync/git status; for read-only "check my notion ..." questions, read all matching canonical files directly instead of stopping to ask.
2. **Nothing reaches Notion before "push" / "push notion" / "push to Notion".** Drafts and edits live on a work branch in git and are reviewed in chat or a PR (with critique status shown per `SKILL.md` G9). `"push"`, `"push notion"`, or `"push to Notion"` is the approval to commit, push, merge to the repo's default branch, mirror the changed Product/UX files to Notion, and delete the merged branch (flag stale sibling branches without deleting unfinished work).
3. **Zero-config mirroring via YAML front matter.** Every Notion-mirrored doc carries `source_page_id` (or `notion_page_id`) in its leading YAML front matter — no `.notion-update.json` is needed for any repo. Mirror all changed mirrored docs from the merged default branch with `notion-update-page --project <repo> --from-main --changed --yes` (or a single doc with `--file <path>`; auto-detects `origin/HEAD` and strips front matter). If a page uses Notion-rich blocks that `notion-update-page` safely blocks (toggles, callouts, mermaid, databases), mirror those agreed changes in place via the Notion connector and preserve existing structure.
4. **Push changes only what was agreed.** Update existing Notion pages in place, keep their format (`Related pages:`, sections, toggles, callouts, tables, icons), and add `YYYY-MM-DD · what changed` at the top of `## Log` in the canonical git file before mirroring. Never create, delete or archive Notion pages unless asked; delete or archive needs a "go". Flag linked pages the change affects.
5. **Workers edit on a work branch in git, never Notion directly.** Worker drafts/edits go to a work branch (or `--out` file) and reach the default branch only on Ivan's `"merge"` or `"push"` / `"push notion"` / `"push to Notion"`.
6. **No daily Notion → Git mirror.** Git is never overwritten from Notion unless Ivan explicitly asks for a one-time import. Both git docs and `docs/decisions/log.md` beat bot memory.
7. **Auto-wire mirror-on-merge on every new repo.** When initializing a new project repo (or adding its first `docs/` / `source_page_id` doc), automatically run `setup-notion-mirror` (creates `.github/workflows/mirror-notion.yml` and ensures `PW_TOKEN` + `NOTION_TOKEN` secrets) so every merge to its default branch mirrors to Notion without manual setup.

## Notion structure (every project)
Every project uses the same Notion tree mirroring `ux.md` / `prd.md`. Reuse existing pages; create a slot's page only when its work exists (until then mark `"not created yet"`).
- **Project home:** Decision Log (Notion = product thinking + UX logic, Figma = visual design, Code = implementation).
- **1. Discover:** one Research Synthesis combining both sources (research only: no HMWs, segments, or ideas); children: Desk Research db (one row per source), User Interviews db (one row per participant, incl. expert interviews; current alternatives come from here).
- **2. Define:** Users & Journeys, Problem Statements + HMW, Competitive Analysis + Market Gaps, Opportunity Prioritization, Positioning.
- **3. Develop:** Solution Exploration, Intervention Concepts, Product Logic, Information Architecture, User Flows, Validation Findings.
- **4. Deliver:** Solution Prioritization, PRD.
- **Post-launch findings** → Discover (new rows, then update synthesis).

Phase pages state what they own, hold detail in child pages, and start with a worker-written ~5–10 line summary of outputs/status (Discover's is Research Synthesis), updated when outputs change.
Traceability: PRD Features link directly (Notion page link) to HMW → Problem → Research insight; features without that chain stay Parked.
New projects: duplicate *Project Template* (under Projects & Work), rename and fill in; existing projects move to it only when the user asks.

## Every session and step
- **Session start (once per chat):**
  - Product/UX: if `git status --short` is clean on the repo's default branch, `git fetch origin && git pull --ff-only`; otherwise leave branches untouched and report if dirty. In `~/code/product-workspace`, `git pull --ff-only origin main` only if clean.
  - Dev/UI: no auto-pull or auto-push; never move branches during Ivan's review.
  - Read the latest entry of `docs/logs/<task-id>.md` (create it if new) and the app's `docs/context.md` (current phase, page structure, Ivan's preferences and decisions). When Ivan states a new preference or decision, add one dated line there (newest on top) on the active work branch.
- **Each step:** save output to a file, not only chat; append a log entry (`task-logs.md`, always fill "Next"); stop (`SKILL.md` G10).
- **Calls:** `delegate`, `critique` (UX: `critique <file> --role ux`) and fallbacks per `SKILL.md` Tools. If `delegate` is not found, use `~/.local/bin/delegate`. With `--edit`, `--out` is only a short summary.

## Never
- **Default branch (`main`, or the repo default like `heartbreak-recovery` / `master`):** never commit to it, merge to it, delete branches or release publicly without Ivan's OK.
- **"merge" / "merge #N" is that OK (git only):** add the closing log entry (`Status: done`) to the PR branch, merge the PR and pull the local default branch in one step, no extra questions.
- **"push" / "push notion" / "push to Notion" is that OK (Product/UX git + Notion):** commit, push, merge to the repo's default branch, mirror changed Product/UX files to Notion (via `notion-update-page --from-main --changed --yes` or Notion connector for rich blocks), and delete the merged branch; flag stale sibling branches without deleting unfinished work.
- **Dev/UI:** delegate when another model is candidate #1; run in place only when your exact runtime model is candidate #1 (`SKILL.md` G4). When the work is checked, commit to a work branch, push it and open the PR without asking; only "merge" puts it on the default branch. Releases and deploys need Ivan's separate OK.
- Read `node_modules`, `ios/Pods`, `.expo`, `build`, `dist`, `android/.gradle`, lock files, or `graphify-out/` (except `GRAPH_REPORT.md`).
- Put secrets, tokens, or personal data in files, logs, or prompts.
- Send raw research data (interviews, participant details) to any model outside the `SKILL.md` Model menu (G2).
- Change an approved product, UX, or UI decision (flag and ask).
- Edit another contributor's branch (`claude/*`, `hermes/work`); open your own branch or PR instead.

## Context and tokens
- Check `graphify-out/GRAPH_REPORT.md` or query graph before reading many files.
- One session per task; logs hold paths and 1-line summaries, never pasted content.
- UI work: read `SKILL.md` of relevant design skills in `~/.claude/skills/` (`frontend-design`, `mobile-native`, `animate-expo`, `gestures`, etc.).
- If RTK blocks a long file, read with `rtk bypass cat <file>`; never `rtk bulk-read` (sends files to Gemini).
- Log timestamps: run `date "+%Y-%m-%d %H:%M"` for real time; never guess.
