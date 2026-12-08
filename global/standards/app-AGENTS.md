# Canonical App Agent Rules

Shared rules for every app repo (`~/code/<app>`); keep each app's `AGENTS.md` a short pointer here. *(Use your local `~/code/product-workspace` checkout.)*

Process docs (`product-workspace/global/process/` → `prd.md`, `ux.md`, `ui.md`, `dev.md`): worker inputs (workers read current phase doc; orchestrators pass via `--in` on full builds, unneeded to route/triage).
Who does each step: `product-workspace/global/skills/multi-model-pipeline/SKILL.md` (Guardrails, Judgment, Model menu) · Logging: `product-workspace/global/process/task-logs.md`.

## Roles and where they write
Write only in your area: Product → `docs/product/` · `prd.md` (Parts A, C, D); UX → `docs/ux/` · `ux.md`; UI → `docs/ui/` + UI code · `ui.md`; Dev → app code + `docs/dev/` · `dev.md` + `prd.md` Part B. Critiques → `docs/<role>/critiques/<YYYY-MM-DD>-<model>.md`. Decisions → `docs/decisions/log.md`.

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
New projects: duplicate *Project Template* (under Projects & Work), rename and fill in—don't rebuild by hand; existing projects move to it only when user asks.
Every Notion page update adds `YYYY-MM-DD · what changed` as the first item under `## Log` (newest on top) and keeps a `Related pages:` line linking project pages (*Project Template* is format example).

## Every step
1. **Session start sync & log** (once per chat, not every step or push):
   - **Product / UX:** When `git status --short` is clean, check out `docs/ux-product` (`docs/`-only, never app code) and `git fetch origin && git pull --ff-only` (if the only uncommitted files are `docs/logs/` or worker outputs under `docs/`, use `git pull --ff-only --autostash` and continue; they are committed at the next mirror. Any other dirt/conflict: stop and report in 1 line); in `~/code/product-workspace`, stay on `main` and `git pull --ff-only origin main` only if clean (skip silently if dirty).
   - **Dev / UI:** **No auto-pull/auto-push** (never move branches during user review; pull, commit, or push only when explicitly asked).
   - **Precedence:** Notion is canonical for Product / UX content (always, not only after push): read the live Notion page first, never the git copy. Git `docs/product/` + `docs/ux/` are a read-only mirror of Notion, refreshed daily or on `"sync git"` (never hand-edit). Git is the full record for everything else. On conflict, live Notion wins for Product / UX content; git wins for all else (process docs, `docs/logs/`, `docs/decisions/log.md`). Both beat bot memory.
   - Read latest entry of `docs/logs/<task-id>.md` first (create if new).
   - **Project memory:** read the app's `docs/context.md` at chat start (current phase, page structure/format, user preferences and decisions); when the user states a new preference or decision, add one dated line (newest on top) and commit it with the next push.
2. Do step; save output to a file (not only in chat).
3. Append log entry (format in `task-logs.md`); always fill "Next".
4. Steps owned by another model (`SKILL.md` Model menu): `delegate <alias> "<step>" --in <inputs> --out <file> --task <id>` (`--edit` for code). Critiques: `critique <file> --task <id>`. UX: `critique <file> --role ux --task <id>` (runs the two UX critics; never plain `delegate`, which skips round limit). UI: no model critique.
   Run `delegate` and `critique` in foreground (shell-tool timeout = `delegate --timeout` + 60s, default 660s; `--timeout` covers the whole call incl. fallbacks) and read output only after the ✓/✗ line; if your shell tool's limit is lower, run it in background and wait for the ✓/✗ line; if a call is cut off, re-run the same command (same `--fallback`), never one model alone; if `delegate` is not found, use `~/.local/bin/delegate`; one `--in` per file; with `--edit`, `--out` is only a short summary and never points at a file you want to keep.
   Failures/timeouts/fallback: `multi-model-pipeline/SKILL.md` Tools and Model menu only — pass the step's tier chain to `delegate --fallback` (no second copy here).
   - A chat started directly by the user (an Orca chat with no role bot, or any Hermes bot) is the orchestrator; only a step handed over by `delegate` is a worker.
   Orchestrator scope: orchestrators only; a worker running a delegated step does the work itself and never re-delegates. For build, change, design, research or fix tasks: pre-flight and "go" follow `SKILL.md` Judgment (fixed pre-flight format, ≤8 lines; every build/fix/change waits for "go"; lookups don't), delegate, report, stop. Never research, write substance, synthesize, design, code, diagnose, measure, reproduce, browse, screenshot, verify or review yourself, even when small: workers do (reading code/config to plan a build is research: delegate it). Worker `SUMMARY` / `READ FULL: no` is only for moving to the next sub-step inside a step (draft → critique → revise); at a step's stop, and whenever Ivan asks about, discusses or challenges results, or you show him content, read the full output first. Allowed: one search to locate the file, reading worker output, tiny Product/UX doc typos; git, Notion, guards, logs and to-dos follow their own rules (push applies the edits agreed in chat to the existing pages). Questions, quick lookups (a chat answer producing no file, decision or deliverable; never a review) and chat get a normal answer. User override: if Ivan says "don't delegate" or "fix it yourself", do that one task yourself with no pre-flight, go or delegate; still log it; merges still need his OK.
   **Worker context:** every `delegate` also gets `--in` a short chat-context note (`.pipeline/chat-context/<task-id>.md`, scratch): the user's request in their words, decisions and preferences from this chat, exact pages/databases in scope, and the expected deliverable.
   **Pre-flight scope (Product/UX):** say in plain words which pages (incl. child pages/databases) will be read and what will change; when unsure, take the broader reading the user likely meant and ask.
   Bug fixes: `multi-model-pipeline/SKILL.md` 'Bug fixes' playbook (never use `ds-flash` for fixes on existing files).
5. Stop at gates; only user approves.

## Never
- **Default/canonical branch (`main`, or repo default like `heartbreak-recovery`):** Never commit directly, merge to it, delete branches, or release publicly without explicit user approval (the daily Notion mirror job and `"sync git"` count as approval to merge the docs-only `docs/ux-product` PR).
- **`"merge"` / `"merge #N"` is that approval:** commit finished work, push, merge PR, pull local default branch, and append closing entry (`Status: done`) to task log in one step with no extra questions (user never needs to say commit/push).
- **Product / UX orchestrator scope (`docs/ux-product` + Notion MCP):** Follow step 4's orchestrator scope. Workers (`delegate`, always with explicit `--in <file>`) originate all thinking, reviews, synthesis, and code edits (never commit, push, or edit Notion); Product/UX worker output stays in its delegate output file (never written into git `docs/product/` / `docs/ux/` or Notion by the worker); a Product/UX review outputs **proposed edits to the reviewed page(s)** (incl. their child pages/databases), shown in chat, not a standalone report; orchestrator never originates Product/UX substance or edits code (only small factual doc typos per Rule #11) and **never auto-pushes to Notion or git before user review**.
- **Product / UX `"push"` (Notion only):** On `"push"` / `"push to Notion"` / `"update Notion"`, orchestrator writes the content already agreed in chat directly to (1) Notion. Flow: user comments in chat → worker/orchestrator show findings in chat → discuss in chat until done → user says `"push"` → Notion (git mirrors later, see below). Never write Notion before `"push"`. `"push"` is the approval: no pre-flight, go, re-sync or extra checks first. If agreed text must first go into a working file, the worker gets that exact text (inline or a scratch `--in` file) plus only the target file, and inserts it as-is: no re-reading sources or rewriting. Update the **existing** pages in place, keeping their format (sections, toggles, bold, tables); never create, delete or archive pages unless the user asked (delete/archive needs an explicit `"go"`). Write to (1) Notion (Notion MCP only; Hermes uses its Notion connector via Nous; don't use `notion-update-page`) — writing dated change-log entry, preserving existing Notion template/structure (callouts, toggles, tables, icons, headings, sections) unless asked to change structure, using *Project Template* page structure for updated pages, and syncing/flagging affected linked Product/UX docs and Notion pages. `"push"` touches no git (fast); the Notion page `## Log` entry is the step's log until the next mirror writes `docs/logs/` (to-do status may lag until then).
- **Product / UX git mirror (`"sync git"` + daily):** git `docs/` is a read-only copy of Notion, updated (a) daily by the Hermes job and (b) on `"sync git"` (also before any UI/Dev handoff): export Product/UX Notion pages edited since the last mirror commit's date into `docs/`, commit pending `docs/logs/` + worker output files, add `docs/logs/<task-id>.md` entries for pushes since last sync (from the Notion `## Log` lines), one commit + push of `docs/ux-product`, open (or reuse) its PR into the default branch, merge it, `git pull --ff-only` the local default branch, no extra questions (`"sync git"` and the daily job are the merge approval for this docs-only PR). A failed git step never touches Notion: report in 1 line, retry next sync. Workers needing a Product/UX page get a fresh Notion export in a scratch `--in` file, never the possibly stale git copy.
- **Dev / UI:** Never edit code directly (Guardrail G4); commit/push/ship only after review + explicit user command (`pull` / `push` / `ship`).
- Read `node_modules`, `ios/Pods`, `.expo`, `build`, `dist`, `android/.gradle`, lock files, or `graphify-out/` (except `GRAPH_REPORT.md`).
- Put secrets, tokens, or personal data in files, logs, or prompts.
- Send raw research data (interviews, participant details) to any model outside the Model menu in `SKILL.md`.
- Change an approved product, UX, or UI decision (flag and ask).
- Edit a contributor branch (`muse/*`, `claude/*`); integrate on a separate branch.

## Context and tokens
- Check `graphify-out/GRAPH_REPORT.md` or query graph before reading many files.
- One session per task; logs hold paths and 1-line summaries, never pasted content.
- UI work: read `SKILL.md` of relevant design skills in `~/.claude/skills/` (`frontend-design`, `mobile-native`, `animate-expo`, `gestures`, etc.).
- If RTK blocks a long file, read with `rtk bypass cat <file>`; never `rtk bulk-read` (sends files to Gemini).
- Log timestamps: run `date "+%Y-%m-%d %H:%M"` for real time; never guess.
