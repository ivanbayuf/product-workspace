# Canonical App Agent Rules

Shared rules for every app repo (`~/code/<app>`); keep each app's `AGENTS.md` a short pointer here. *(Use your local `~/code/product-workspace` checkout.)*

How the pipeline works: `product-workspace/global/skills/multi-model-pipeline/SKILL.md` (Guardrails, Principles, Judgment, Model menu, Tools). This file adds what is specific to app repos. Logging: `product-workspace/global/process/task-logs.md`. Process docs (`global/process/` → `prd.md`, `ux.md`, `ui.md`, `dev.md`) are worker inputs: pass them with `--in` on full builds; you don't need them to route or triage.

## Roles and where they write
Write only in your area: Product → `docs/product/` · `prd.md` (Parts A, C, D); UX → `docs/ux/` · `ux.md`; UI → `docs/ui/` + UI code · `ui.md`; Dev → app code + `docs/dev/` · `dev.md` + `prd.md` Part B. Critiques → `docs/<role>/critiques/<YYYY-MM-DD>-<model>.md`. Decisions → `docs/decisions/log.md`.

## Orchestrator and workers
- A chat started directly by the user (an Orca chat with no role bot, or any Hermes bot) is the orchestrator; only a step handed over by `delegate` is a worker.
- Orchestrator scope: orchestrators only; a worker running a delegated step does the work itself and never re-delegates. For build, change, design, research or fix tasks: pre-flight per `SKILL.md` Judgment and start without waiting (feedback from Ivan waits for "go": discuss it first), then delegate (or edit code yourself, `SKILL.md` G4), report, stop. Never research, write substance, synthesize, design, diagnose, measure, reproduce, browse, screenshot, verify or review yourself, even when small: workers do. Exception: a code edit you make yourself under `SKILL.md` G4 (you may read and diagnose what that edit needs). One search to find a file, and reading logs and worker output to report facts, is fine; reading code, config or sources to work out a plan or an answer is research: delegate it (reading code you are about to edit is fine). Read a worker's full output at a step's stop and whenever you show Ivan content or he asks about it. Yourself only: tiny Product/UX doc typos (written to Notion on "push"), and on "push" the edits agreed in chat; git, Notion, guards, logs and to-dos follow their own rules. Questions, quick lookups (a chat answer producing no file, decision or deliverable; never a review) and chat get a normal answer. User override: if Ivan says "don't delegate" or "fix it yourself", do that one task yourself with no pre-flight, go or delegate; still log it; merges still need his OK.
- Workers get a short chat-context note with every `delegate` (`--in .pipeline/chat-context/<task-id>.md`): Ivan's request in his words, decisions from this chat, the pages or files in scope, and the expected deliverable.
- Product/UX pre-flight: the Task line names the pages (incl. child pages and databases) to read and change. When unsure, take the broader reading Ivan likely meant and ask.
- A Product/UX review outputs proposed edits to the reviewed pages, shown in chat, not a standalone report.

## Product/UX: Notion and git
Principles:
1. **Notion is the source of truth** for Product/UX content, always. "Read my Notion" means the local copy on this machine (Ivan, 2026-12-14): at the start of every Notion task run `notion-pull <app>`, which refreshes `~/notion/<app>/` straight from Notion (only changed pages), then give workers the page files with `--in`, one file per page. `INDEX.md` there lists every file with its size and research flag; gem-app takes 16 files at most, Muse about 90 KB in total and never research files (`delegate` and `swarm` leave Muse out of those by themselves). Never read the git copy. Use live reads (`delegate --notion`) only when `notion-pull` fails, and for the fresh fetch in rule 4.
2. **Nothing reaches Notion before "push".** Discuss in chat until agreed; "push" is the approval and writes straight away, with no pre-flight or extra checks (the critique status was already shown with the draft, `SKILL.md` G9).
3. **Push changes only what was agreed.** Update the existing pages in place and keep their format (sections, toggles, callouts, tables, icons; *Project Template* is the example). Never create, delete or archive pages unless asked; delete or archive needs a "go". Flag linked pages the change affects.
4. **A push only applies.** Before "push", a worker turns the drafts into one clean edit list per page from a fresh fetch of the page: every OLD text appears exactly once, and no two edits touch the same text (merge overlaps). On "push", apply the list as small edits, batched per page.
5. **Workers never write Notion or edit the mirrored Notion pages in git `docs/product/` / `docs/ux/` or in the local copy `~/notion/<app>/`.** Their output goes to its own `--out` file (drafts, critiques). When agreed text must go into a file, the worker gets that exact text and inserts it as-is.
6. **Git is a read-only copy of Notion, and so is the local copy.** Git `docs/product/` and `docs/ux/` are refreshed daily by the Hermes job and on "sync git" (also before a UI/Dev handoff). The local copy `~/notion/<app>/` is separate, one per machine (Orca and Hermes each copy straight from Notion, so they never sync with each other): `notion-pull` refreshes it at the start of each Notion task and right after each "push". Never hand-edit either.
7. **Git never blocks or touches Notion.** "push" touches no git. A failed git step reports in one line and retries at the next sync.
8. **Git wins for everything else.** Process docs, `docs/logs/` and `docs/decisions/log.md` live in git. Both beat bot memory.

Facts:
- Write Notion through the Notion connector (Hermes: its own connector via Nous); don't use `notion-update-page`.
- `notion-pull` (if the command isn't found, run `global/bin/notion-pull` from your product-workspace checkout) reads Notion with this machine's own Notion key (no model, no quota) and never writes Notion. App home pages are in `product-workspace/global/config/notion-roots.json` (add a line for a new app). `notion-pull <app> --check` tests the key; pages the key can't see are listed in `INDEX.md` as not copied.
- Every page update adds `YYYY-MM-DD · what changed` as the first item under `## Log` (newest on top) and keeps the `Related pages:` line. That `## Log` line is the step's log until the next mirror writes `docs/logs/`.
- The mirror (daily or "sync git") exports pages edited since the last mirror commit, commits pending `docs/logs/`, `docs/context.md` and worker output files, adds `docs/logs/<task-id>.md` entries from the `## Log` lines, then one commit and push of `docs/ux-product`, opens or reuses its PR, merges it and pulls the default branch. "sync git" and the daily job are the merge approval for this docs-only PR.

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
  - Product/UX: if `git status --short` is clean, check out `docs/ux-product` (`docs/` only, never app code) and `git fetch origin && git pull --ff-only`. If the only uncommitted files are `docs/logs/` or worker outputs under `docs/`, use `--autostash` and continue. Any other dirt or conflict: stop and report in one line. In `~/code/product-workspace`, `git pull --ff-only origin main` only if clean.
  - Dev/UI: no auto-pull or auto-push; never move branches during Ivan's review.
  - Read the latest entry of `docs/logs/<task-id>.md` (create it if new) and the app's `docs/context.md` (current phase, page structure, Ivan's preferences and decisions). When Ivan states a new preference or decision, add one dated line there (newest on top); the next mirror commits it.
- **Each step:** save output to a file, not only chat; append a log entry (`task-logs.md`, always fill "Next"); stop (`SKILL.md` G10).
- **Calls:** `delegate`, `critique` (UX: `critique <file> --role ux`) and fallbacks per `SKILL.md` Tools. If `delegate` is not found, use `~/.local/bin/delegate`. With `--edit`, `--out` is only a short summary.

## Never
- **Default branch (`main`, or the repo default like `heartbreak-recovery`):** never commit to it, merge to it, delete branches or release publicly without Ivan's OK (the docs-only mirror PR above is the exception).
- **"merge" / "merge #N" is that OK:** add the closing log entry (`Status: done`) to the PR branch, merge the PR and pull the local default branch in one step, no extra questions.
- **Dev/UI:** edit code yourself or delegate it (`SKILL.md` G4). When the work is checked, commit to a work branch, push it and open the PR without asking; only "merge" puts it on the default branch. "push" always means Notion, never git. Releases and deploys need Ivan's separate OK.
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
