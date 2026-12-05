# PIPE-048 rules checklist

Sources: `.orig-AGENTS.md` (root AGENTS.md, "AG") and `.orig-app-AGENTS.md` (global/standards/app-AGENTS.md, "APP"). Reviewer: check every numbered item against the trimmed files for presence and unchanged meaning. Mark [BLOCKING] if an item is missing or changed. Indented sub-bullets are part of their parent item.

## PART 1: AG [Rules 1-12] (numbering identical to source)

1. [Rules 1] Git is the canonical source for documentation, decisions, and change history.
2. [Rules 2] Workers own execution and quality; the user alone approves stages, merges to `main`, and public releases (for app-repo Product/UX live Notion mirror updates, follow `global/standards/app-AGENTS.md`). No agent approves anything.
3. [Rules 3] No agent may fabricate outcomes or evidence, discard another contributor's work, or silently overwrite approved content.
4. [Rules 4] Log every step in `docs/logs/<task-id>.md` per `global/process/task-logs.md`. A step is not done until its log entry is written.
5. [Rules 5] One active editor per file: claim it with `python3 global/scripts/tasklock.py claim <task-id> --file <path> --owner <name>` and release it when finished.
   - Live locks and claims live in untracked `<git-common-dir>/tasklocks.json`, to coordinate file locks on the same host/clone only, without modifying `indexes/tasks.json`.
   - Cross-machine conflicts are caught by Git merge detection and `docs/logs/<TASK-ID>.md`.
   - `tasklocks.json` status is local to that clone, while `docs/logs/<TASK-ID>.md` is the synced task-status source for `todo.py`.
6. [Rules 6] Never put secrets, tokens, credentials, or personal data in files, logs, or prompts.
7. [Rules 7, DATA RULE] Raw research (interviews, participant details) goes only to paid models (Claude, Codex, DeepSeek, GLM, and all `agy*` Google AI Pro models).
   - Every pipeline model is paid; do not add a free model without updating this rule.
8. [Rules 8] Public portfolio deployment is User-gated.
   - Internal Notion updates for app-repo Product/UX follow `global/standards/app-AGENTS.md` (separate from `main` merges and portfolio deployment).
9. [Rules 9, To-Do requests] When the user asks to view, add, complete, or remove to-dos, follow `global/bots/todo.md` and use `python3 global/scripts/todo.py ...`.
   - Return the `todo.py digest` output verbatim (do not reformat into custom Markdown headings/lists) so Orca and Hermes match.
10. [Rules 10, NO DIRECT SOURCE EDITS (Orca & Hermes)] Follow `global/skills/multi-model-pipeline/SKILL.md` Standing Rules #9 & #11 and §8 'Bug triage' only (no copy here, so it cannot drift).
    - Never use `ds-flash` for fixes on existing files.
    - The same no-direct-edit / Dev-triage rule applies to changes to `product-workspace` itself (see "Changing product-workspace" and "Checkout and worktrees" above).
11. [Rules 11, Reply style (all bots)] Every reply follows `global/standards/replies.md`: short, direct, plain words, no jargon, no filler; confirmations are one or two lines.
12. [Rules 12, USER-STARTED CHAT IS THE ORCHESTRATOR] A chat started directly by the user (an Orca chat with no role bot, or any Hermes bot) is the orchestrator; only a step handed over by `delegate` is a worker.

## PART 2: AG [other sections]

13. [AG Intro] Title "product-workspace — agent rules". The workspace is a shared, Git-centered documentation workspace for multi-product development through Orca bots (`~/.orca/bots`) and Hermes workers (Product → UX → UI → Dev), with independent contributions from Muse and Claude Code.
14. [AG Intro] Full context is in `README.md`.
15. [AG Layout] `global/` holds shared process docs, standards, bots, scripts.
16. [AG Layout] `global/bots/` holds the shared To-Do spec (`todo.md`) and the SOUL generator (`soul-template.md`, `souls.json`).
17. [AG Layout] `global/standards/` holds approvals, documentation, commits, handoffs, replies, app-AGENTS (canonical app rules).
18. [AG Layout] `global/scripts/` holds `tasklock.py`, `todo.py`, `soulgen.py` (task registry, file locks, shared to-dos, SOUL sync).
19. [AG Layout] `global/skills/multi-model-pipeline/` holds `SKILL.md`, the canonical model-pipeline spec (who does each step).
20. [AG Layout] `global/process/` holds the role docs (worker inputs): `prd.md`, `ux.md`, `ui.md`, `dev.md`, `task-logs.md`.
21. [AG Layout] `indexes/tasks.json` is the committed/historical task registry, read-only for `tasklock.py`.
    - Live locks/claims live in untracked `<git-common-dir>/tasklocks.json` on the same host/clone only.
    - Cross-machine conflicts use Git merge detection and `docs/logs/<TASK-ID>.md`.
22. [AG Layout] `docs/logs/` holds one append-only log per task id: `docs/logs/<task-id>.md`.
23. [AG Layout] Apps live in their own repos (`~/code/<app>`), with docs under `<app>/docs/` per `global/standards/app-AGENTS.md`.
24. [AG Branches] `main` is the canonical approved state. It is merged only with explicit user approval.
25. [AG Branches, MERGE ONE-STEP RULE] After an approved merge, do it in one step: `gh pr merge`, then `git pull --ff-only` in the main checkout (`~/code/product-workspace`).
    - Then run `python3 global/scripts/soulgen.py --platform orca` + `--check` if `global/bots/souls.json` or `global/standards/app-AGENTS.md` changed.
    - Hermes pulls and regenerates on its own.
    - Then append a closing entry (Status: done) to the task's log and push it.
26. [AG Branches, To-Do Bot exception] `indexes/todos.md` may be committed and pushed directly to `main` via `python3 global/scripts/todo.py ... --sync`, so Orca (laptop) and Hermes (mobile) stay in sync without approval prompts.
27. [AG Branches] `hermes/work` is the shared working branch for Hermes workers. Task-scoped commits only; never force-pushed.
28. [AG Branches] `muse/<topic>` holds independent Muse proposals; user review before integration.
29. [AG Branches] `claude/<topic>` holds independent Claude Code work; direct `main` changes only with explicit user authorization.
30. [AG Checkout and worktrees] The main checkout (`~/code/product-workspace`) stays on `main`.
31. [AG Checkout and worktrees] New work branches start from the current `main`.
32. [AG Checkout and worktrees] Do branch work in a separate git worktree, never by switching the main checkout.
    - Reason: the tooling in `global/bin/` and `global/config/models.env` is symlinked into this checkout from `~/.local/bin` and `~/.config/orca-kit`.
33. [AG Changing product-workspace] Provenance line: "Moved from SKILL.md §8 (PIPE-040)."
34. [AG Changing product-workspace] Any change to `product-workspace` (pipeline rules, skills, `global/bots/`, `global/scripts/`, `global/bin/`, `AGENTS.md`) routes through Dev triage and runs `--edit` in a separate git worktree off `main`.
    - Verify `git branch --show-current` is not `main`.
    - Verify `git rev-parse --git-dir` != `git rev-parse --git-common-dir`, per `AGENTS.md` "Checkout and worktrees".
35. [AG Changing product-workspace] Tier mapping, steps and reviewers: SKILL.md §8 'product-workspace routing'.
36. [AG Changing product-workspace] Narrow exemptions (routine state/ops only):
    - `docs/logs/<task-id>.md` (per `task-logs.md`).
    - `indexes/todos.md` (only via `todo.py --sync`).
    - `.pipeline/` generated outputs via `pipeline-log.py` / `pending/` diff capture. Never hand-edit `state.json`, `runs.jsonl`, or review diffs.

## PART 3: APP [app-AGENTS.md]

37. [APP Header] Title "Canonical App Agent Rules". These are the shared rules for every app repository (`~/code/<app>`). Keep each app repo's `AGENTS.md` as a short pointer to this file.
38. [APP Header] Process docs (`product-workspace/global/process/` → `prd.md`, `ux.md`, `ui.md`, `dev.md`) are worker inputs.
    - Workers read the current phase's doc.
    - Orchestrators pass it with `--in` on full builds and don't need it to route or triage.
39. [APP Header] Who does each step: `product-workspace/global/skills/multi-model-pipeline/SKILL.md` §3 (models: §1). Logging: `product-workspace/global/process/task-logs.md`.
40. [APP Header] "(Use your local `~/code/product-workspace` checkout.)"
41. [APP Roles] Product → `docs/product/` · `prd.md` (Parts A, C, D).
42. [APP Roles] UX → `docs/ux/` · `ux.md`.
43. [APP Roles] UI → `docs/ui/` + UI code · `ui.md`.
44. [APP Roles] Dev → app code + `docs/dev/` · `dev.md` + `prd.md` Part B.
45. [APP Roles] Write only in your area.
46. [APP Roles] Critiques → `docs/<role>/critiques/<YYYY-MM-DD>-<model>.md`.
47. [APP Roles] Decisions → `docs/decisions/log.md`.
48. [APP Notion structure] Every project's Notion space uses the same tree, mirroring `ux.md` / `prd.md`.
49. [APP Notion structure] Reuse existing pages. Create a slot's page only when its work exists (until then mark it "not created yet").
50. [APP Notion tree] Project home: Decision Log. Note: Notion = product thinking + UX logic, Figma = visual design, Code = implementation.
51. [APP Notion tree] 1. Discover: the page shows one Research Synthesis combining both sources (research only: no HMWs, segments or ideas).
    - Children: Desk Research db (one row per source) and User Interviews db (one row per participant, incl. expert interviews; current alternatives come from here).
52. [APP Notion tree] 2. Define: Users & Journeys, Problem Statements + HMW, Competitive Analysis + Market Gaps, Opportunity Prioritization, Positioning.
53. [APP Notion tree] 3. Develop: Solution Exploration, Intervention Concepts, Product Logic, Information Architecture, User Flows, Validation Findings.
54. [APP Notion tree] 4. Deliver: Solution Prioritization, PRD.
55. [APP Notion tree] Post-launch findings → Discover (new rows, then update the synthesis).
56. [APP Notion phase pages] The top of each phase page shows a short summary of that phase's outputs and status (about 5–10 lines; Discover's is the research synthesis).
57. [APP Notion phase pages] Detail lives in the child pages.
58. [APP Notion phase pages] A summary is written by a worker and updated when the phase's outputs change.
59. [APP Notion traceability] Each Feature in the PRD links (direct Notion page link) to its HMW → Problem → Research insight. Features without that chain stay Parked.
60. [APP Notion traceability] Each phase page states what it owns.
61. [APP Notion new projects] Duplicate the Notion page *Project Template* (under Projects & Work), rename it and fill it in. Don't rebuild the tree by hand.
62. [APP Notion new projects] Existing projects move to it only when the user asks.
63. [APP Notion log] Every Notion page update appends a dated entry at the bottom of the page in a '## Log' section, using the form 'YYYY-MM-DD · what changed'.
64. [APP Notion log] Every Notion page update keeps a 'Related pages:' line linking the project's pages. The Project Template page is the format example.
65. [APP Every step 1] Session start sync & log.
66. [APP Every step 1, Product / UX] When `git status --short` is clean, check out the project's `docs/ux-product` branch (`docs/`-only, never app code) and run `git fetch origin && git pull --ff-only`. If dirty or conflicting, stop and report in one line.
67. [APP Every step 1, Product / UX] For `~/code/product-workspace`, stay on `main` and run `git pull --ff-only origin main` only if clean (skip silently if dirty).
68. [APP Every step 1, Dev / UI] No auto-pull and no auto-push (never move branches while the user is reviewing; only pull, commit, or push when explicitly asked).
69. [APP Every step 1, Precedence] Git is the full project record. Product / UX content is edited in Notion first and mirrored to git `docs/` on push (never hand-edit the git copy).
70. [APP Every step 1, Precedence] On conflict, live Notion wins for Product / UX content. Git wins for everything else (process docs, `docs/logs/`, `docs/decisions/log.md`). Both beat bot memory.
71. [APP Every step 1] Read the latest entry of `docs/logs/<task-id>.md` first (create the file if the task is new).
72. [APP Every step 2] Do the step. Save output to a file, not only in chat.
73. [APP Every step 3] Append a log entry (format in `task-logs.md`). Always fill "Next".
74. [APP Every step 4] Steps owned by another model in `SKILL.md` §3: run `delegate <alias> "<step>" --in <inputs> --out <file> --task <id>` (`--edit` for code).
75. [APP Every step 4] Critiques: `critique <file> --task <id>`.
76. [APP Every step 4] UX: `critique <file> --role ux --task <id>` (runs the two §3 UX critics; never as plain `delegate` calls, which skip the round limit). UI: no model critique.
77. [APP Every step 4] Run `delegate` and `critique` in the foreground and read the output only after the ✓/✗ line.
78. [APP Every step 4] If `delegate` is not found, use `~/.local/bin/delegate`.
79. [APP Every step 4] One `--in` per file.
80. [APP Every step 4] With `--edit`, `--out` is only a short summary: never point it at a file you want to keep.
81. [APP Every step 4] Failures, timeouts, and fallback: `multi-model-pipeline/SKILL.md §4` is the only rule. Pass each step's §3 fallback list to `delegate --fallback` and follow it; no second copy here.
82. [APP Every step 4, USER-STARTED CHAT IS THE ORCHESTRATOR bullet] A chat started directly by the user (an Orca chat with no role bot, or any Hermes bot) is the orchestrator; only a step handed over by `delegate` is a worker.
83. [APP Every step 4, ORCHESTRATOR SCOPE LINE. MUST STAY BYTE-IDENTICAL (soulgen copies it into every SOUL)] The full line, starting at "Orchestrator scope:" (source has 3 leading spaces of indentation before it):
    - `Orchestrator scope: orchestrators only; a worker running a delegated step does the work itself and never re-delegates. For build, change, design, research or fix tasks: pre-flight and "go" follow `SKILL.md` Standing Rule #11 (≤8 lines; every build/fix/change waits for "go"; lookups don't), delegate, report, stop. Never research, write substance, synthesize, design, code, diagnose, measure, reproduce, browse, screenshot, verify or review yourself, even when small: workers do. Allowed: one search to locate the file, reading worker output, tiny Product/UX doc typos; git, Notion, guards, logs and to-dos follow their own rules (push applies worker Product/UX docs as-is). Questions, quick lookups (a chat answer producing no file, decision or deliverable) and chat get a normal answer. User override: if Ivan says "don't delegate" or "fix it yourself", do that one task yourself with no pre-flight, go or delegate; still log it; merges still need his OK.`
    - Reviewer: compare against `.orig-app-AGENTS.md` line 44 and against `global/scripts/` `extract_canon_scope_line` behaviour. Any changed character is [BLOCKING].
84. [APP Every step 4] Bug triage: `multi-model-pipeline/SKILL.md` §8 'Bug triage' (never use `ds-flash` for fixes on existing files).
85. [APP Every step 5] Stop at gates. Only the user approves.
86. [APP Never, default branch] On the default/canonical branch (`main`, or the repo's default branch such as `heartbreak-recovery`), never commit directly to it, merge to it, delete branches, or release publicly without explicit user approval.
87. [APP Never, MERGE ONE-STEP RULE] "merge" / "merge #N" is that approval: commit the finished work, push, merge the PR, pull the local default branch, and append a closing entry (Status: done) to the task log, in one step with no extra questions. The user never needs to say commit or push.
88. [APP Never, Product / UX orchestrator scope (`docs/ux-product` + Notion MCP)] Follow the orchestrator scope line in step 4.
    - Workers (`delegate`, always with explicit `--in <file>`) originate all thinking, reviews, synthesis, and code edits (workers never commit, push, or edit Notion).
    - The orchestrator never originates Product/UX substance or edits code (only small factual typos in docs, per the Rule #11 exception).
    - The orchestrator **never auto-pushes to Notion or git before the user reviews**.
89. [APP Never, Product / UX "push" (Notion + git)] On the user's `"push"` (or `"push to Notion"` / `"update Notion"`), the orchestrator applies worker-synthesized output faithfully to Notion.
    - Notion route: via Notion MCP, or `notion-update-page` when headless. Token file from `NOTION_UPDATE_TOKEN_FILE`, else `token_file` in `.notion-update.json`. Writer key from `OPENCODE_API_KEY`, else `/etc/hermes/.env` on the VPS. Both share the same `"push"` approval trigger.
    - Write the dated change-log entry.
    - Preserve the existing Notion template/structure (callouts, toggles, tables, icons, headings, and sections) unless asked to change the structure.
    - Use the Project Template page structure for the pages you update.
    - Sync/flag any linked Product/UX docs and Notion pages affected by the worker's synthesis.
    - Also apply to `docs/` + `docs/logs/<task-id>.md` (avoid `.pipeline/state.json`/`runs.jsonl` for routine Product/UX edits/reviews).
    - Then commit and push `docs/ux-product` in the same turn (stopping loudly if push fails).
90. [APP Never, "push git only"] Saying `"push git only"` syncs `docs/ux-product` without touching Notion.
91. [APP Never, Dev / UI] Never edit code directly (Standing Rule #9). Commit/push/ship only after review + explicit user instruction (`pull` / `push` / `ship`).
92. [APP Never] Never read `node_modules`, `ios/Pods`, `.expo`, `build`, `dist`, `android/.gradle`, lock files, or `graphify-out/` (except `GRAPH_REPORT.md`).
93. [APP Never] Never put secrets, tokens, or personal data in files, logs, or prompts.
94. [APP Never] Never send raw research data (interviews, participant details) to any model outside the paid list in SKILL.md §1.
95. [APP Never] Never change an approved product, UX, or UI decision. Flag it and ask.
96. [APP Never] Never edit a contributor branch (`muse/*`, `claude/*`). Integrate on a separate branch.
97. [APP Context and tokens] Check `graphify-out/GRAPH_REPORT.md` or query the graph before reading many files.
98. [APP Context and tokens] One session per task. Logs hold paths and one-line summaries, never pasted content.
99. [APP Context and tokens] UI work: follow the relevant design skills in `~/.claude/skills/` (e.g. `frontend-design`, `mobile-native`, `animate-expo`, `gestures`) by reading their `SKILL.md`.
100. [APP Context and tokens] If RTK blocks a long file, read it with `rtk bypass cat <file>`. Never use `rtk bulk-read` (it sends files to Gemini).
101. [APP Context and tokens] Log timestamps: get the real time by running `date "+%Y-%m-%d %H:%M"`. Never guess the time.

Coverage: 101 numbered items. Items 1-36 cover AGENTS.md (Rules 1-12, plus Intro, Layout, Branches, Checkout and worktrees, Changing product-workspace). Items 37-101 cover app-AGENTS.md (Header, Roles, Notion structure, Every step 1-5, Never, Context and tokens). Both files were read in full and every line is covered. Item 82 duplicates item 12 on purpose, since the bullet appears in both files.
