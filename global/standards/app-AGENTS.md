# Canonical App Agent Rules

Shared rules for every app repository (`~/code/<app>`). Keep each app repo's `AGENTS.md` as a short pointer to this file.

Process docs (`product-workspace/global/process/` → `prd.md`, `ux.md`, `ui.md`, `dev.md`): worker inputs. Workers read the current phase's doc; orchestrators pass it with `--in` on full builds and don't need it to route or triage.
Who does each step: `product-workspace/global/skills/multi-model-pipeline/SKILL.md` §3 (models: §1) · Logging: `product-workspace/global/process/task-logs.md`

*(Use your local `~/code/product-workspace` checkout.)*

## Roles and where they write
- Product → `docs/product/` · `prd.md` (Parts A, C, D)
- UX → `docs/ux/` · `ux.md`
- UI → `docs/ui/` + UI code · `ui.md`
- Dev → app code + `docs/dev/` · `dev.md` + `prd.md` Part B
Write only in your area. Critiques → `docs/<role>/critiques/<YYYY-MM-DD>-<model>.md`. Decisions → `docs/decisions/log.md`.

## Notion structure (every project)
Every project's Notion space uses the same tree, mirroring `ux.md` / `prd.md`. Reuse existing pages; create a slot's page only when its work exists (until then mark it "not created yet").
```
Project home — Decision Log; note: Notion = product thinking + UX logic, Figma = visual design, Code = implementation
1. Discover — page shows one Research Synthesis combining both sources (research only: no HMWs, segments or ideas); children: Desk Research db (one row per source) and User Interviews db (one row per participant, incl. expert interviews; current alternatives come from here)
2. Define   — Users & Journeys, Problem Statements + HMW, Competitive Analysis + Market Gaps, Opportunity Prioritization, Positioning
3. Develop  — Solution Exploration, Intervention Concepts, Product Logic, Information Architecture, User Flows, Validation Findings
4. Deliver  — Solution Prioritization, PRD
Post-launch findings → Discover (new rows, then update the synthesis)
```
Phase pages: the top of each phase page shows a short summary of that phase's outputs and status (about 5–10 lines; Discover's is the research synthesis); detail lives in the child pages. A summary is written by a worker and updated when the phase's outputs change.
Traceability: each Feature in the PRD links (direct Notion page link) to its HMW → Problem → Research insight; features without that chain stay Parked. Each phase page states what it owns.
New projects: duplicate the Notion page *Project Template* (under Projects & Work), rename it and fill it in; don't rebuild the tree by hand. Existing projects move to it only when the user asks.
Every Notion page update appends a dated entry at the bottom of the page in a '## Log' section using the form 'YYYY-MM-DD · what changed', and keeps a 'Related pages:' line linking the project's pages; the Project Template page is the format example.

## Every step
1. **Session start sync & log:**
   - **Product / UX:** When `git status --short` is clean, check out the project's `docs/ux-product` branch (`docs/`-only, never app code) and run `git fetch origin && git pull --ff-only`; if dirty or conflicting, stop and report in one line. For `~/code/product-workspace`, stay on `main` and run `git pull --ff-only origin main` only if clean (skip silently if dirty).
   - **Dev / UI:** **No auto-pull and no auto-push** (never move branches while the user is reviewing; only pull, commit, or push when explicitly asked).
   - **Precedence:** Git is the full project record. Product / UX content is edited in Notion first and mirrored to git `docs/` on push (never hand-edit the git copy). On conflict, live Notion wins for Product / UX content; git wins for everything else (process docs, `docs/logs/`, `docs/decisions/log.md`). Both beat bot memory.
   - Read the latest entry of `docs/logs/<task-id>.md` first (create the file if the task is new).
2. Do the step. Save output to a file, not only in chat.
3. Append a log entry (format in `task-logs.md`). Always fill "Next".
4. Steps owned by another model in `SKILL.md` §3: run `delegate <alias> "<step>" --in <inputs> --out <file> --task <id>` (`--edit` for code). Critiques: `critique <file> --task <id>`. UX: `critique <file> --role ux --task <id>` (runs the two §3 UX critics; never as plain `delegate` calls, which skip the round limit). UI: no model critique.
   Run `delegate` and `critique` in the foreground and read the output only after the ✓/✗ line. If `delegate` is not found, use `~/.local/bin/delegate`. One `--in` per file. With `--edit`, `--out` is only a short summary: never point it at a file you want to keep.
   Failures, timeouts, and fallback: `multi-model-pipeline/SKILL.md §4` is the only rule — pass each step's §3 fallback list to `delegate --fallback` and follow it; no second copy here.
   - A chat started directly by the user (an Orca chat with no role bot, or any Hermes bot) is the orchestrator; only a step handed over by `delegate` is a worker.
   Orchestrator scope: orchestrators only; a worker running a delegated step does the work itself and never re-delegates. For build, change, design, research or fix tasks: pre-flight and "go" follow `SKILL.md` Standing Rule #11 (≤8 lines; every build/fix/change waits for "go"; lookups don't), delegate, report, stop. Never research, write substance, synthesize, design, code, diagnose, measure, reproduce, browse, screenshot, verify or review yourself, even when small: workers do. Allowed: one search to locate the file, reading worker output, tiny Product/UX doc typos; git, Notion, guards, logs and to-dos follow their own rules (push applies worker Product/UX docs as-is). Questions, quick lookups (a chat answer producing no file, decision or deliverable) and chat get a normal answer. User override: if Ivan says "don't delegate" or "fix it yourself", do that one task yourself with no pre-flight, go or delegate; still log it; merges still need his OK.
   Bug triage: `multi-model-pipeline/SKILL.md` §8 'Bug triage' (never use `ds-flash` for fixes on existing files).
5. Stop at gates. Only the user approves.

## Never
- **Default/canonical branch (`main`, or the repo's default branch such as `heartbreak-recovery`):** Never commit directly to it, merge to it, delete branches, or release publicly without explicit user approval.
- **"merge" / "merge #N" is that approval:** commit the finished work, push, merge the PR, pull the local default branch, and append a closing entry (Status: done) to the task log, in one step with no extra questions. The user never needs to say commit or push.
- **Product / UX orchestrator scope (`docs/ux-product` + Notion MCP):** Follow the orchestrator scope line in step 4. Workers (`delegate`, always with explicit `--in <file>`) originate all thinking, reviews, synthesis, and code edits (workers never commit, push, or edit Notion). The orchestrator never originates Product/UX substance or edits code (only small factual typos in docs, per the Rule #11 exception), and **never auto-pushes to Notion or git before the user reviews**.
- **Product / UX "push" (Notion + git):** On the user's **`"push"`** (or `"push to Notion"` / `"update Notion"`): orchestrator applies worker-synthesized output faithfully to Notion (via Notion MCP, or `notion-update-page` when headless: Notion token file from `NOTION_UPDATE_TOKEN_FILE`, else `token_file` in `.notion-update.json`; writer key from `OPENCODE_API_KEY`, else `/etc/hermes/.env` on the VPS; both share the same `"push"` approval trigger, write the dated change-log entry, preserve the existing Notion template/structure (callouts, toggles, tables, icons, headings, and sections) unless asked to change the structure; Use the Project Template page structure for the pages you update, and sync/flag any linked Product/UX docs and Notion pages affected by the worker's synthesis) **and** to `docs/` + `docs/logs/<task-id>.md` (avoid `.pipeline/state.json`/`runs.jsonl` for routine Product/UX edits/reviews), then commits and pushes `docs/ux-product` in the same turn (stopping loudly if push fails). Saying **`"push git only"`** syncs `docs/ux-product` without touching Notion.
- **Dev / UI:** Never edit code directly (Standing Rule #9); commit/push/ship only after review + explicit user instruction (`pull` / `push` / `ship`).
- Read `node_modules`, `ios/Pods`, `.expo`, `build`, `dist`, `android/.gradle`, lock files, or `graphify-out/` (except `GRAPH_REPORT.md`).
- Put secrets, tokens, or personal data in files, logs, or prompts.
- Send raw research data (interviews, participant details) to any model outside the paid list in SKILL.md §1.
- Change an approved product, UX, or UI decision. Flag it and ask.
- Edit a contributor branch (`muse/*`, `claude/*`). Integrate on a separate branch.

## Context and tokens
- Check `graphify-out/GRAPH_REPORT.md` or query the graph before reading many files.
- One session per task. Logs hold paths and one-line summaries, never pasted content.
- UI work: follow the relevant design skills in `~/.claude/skills/` (e.g. `frontend-design`, `mobile-native`, `animate-expo`, `gestures`) by reading their `SKILL.md`.
- If RTK blocks a long file, read it with `rtk bypass cat <file>`. Never use `rtk bulk-read` (it sends files to Gemini).
- Log timestamps: get the real time by running `date "+%Y-%m-%d %H:%M"`. Never guess the time.
