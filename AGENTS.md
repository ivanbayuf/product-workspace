# product-workspace — agent rules

Shared Git-centered documentation workspace for multi-product dev via Orca bots (`~/.orca/bots`), Hermes workers (Product → UX → UI → Dev), and independent Muse/Claude Code contributions. Context: `README.md`.

## Layout

- `global/` (process docs, standards, bots, scripts): `bots/` (`todo.md` To-Do spec; `soul-template.md`, `souls.json` SOUL generator); `standards/` (approvals, documentation, commits, handoffs, replies, app-AGENTS canonical app rules); `scripts/` (`tasklock.py`, `todo.py`, `soulgen.py`: task registry, file locks, shared to-dos, SOUL sync); `skills-vendor/` (worker skills for every model, linked by `bin/skills-link`); `skills/multi-model-pipeline/SKILL.md` (canonical model-pipeline spec, step owners); `process/` (worker role inputs: `prd.md`, `ux.md`, `ui.md`, `dev.md`, `task-logs.md`).
- `indexes/tasks.json` — committed/historical task registry, read-only for `tasklock.py` (live locks/claims: untracked `<git-common-dir>/tasklocks.json`, same host/clone only; cross-machine conflicts: Git merge detection + `docs/logs/<TASK-ID>.md`).
- `docs/logs/` — append-only log per task id (`docs/logs/<task-id>.md`).
- Apps: own repos (`~/code/<app>`), docs under `<app>/docs/` per `global/standards/app-AGENTS.md`.

## Branches

- `main` — canonical approved state; merged only with explicit user approval.
  - **After approved merge (one step):** `gh pr merge` → `git pull --ff-only` in main checkout (`~/code/product-workspace`) → if `global/bots/souls.json`, `global/bots/soul-template.md` or `global/standards/app-AGENTS.md` changed, run `python3 global/scripts/soulgen.py --platform orca` + `--check` (Hermes pulls/regenerates itself) → if `global/skills-vendor/` changed, run `global/bin/skills-link` (Hermes runs it after its own pull) → if `global/ai-connect/gem-app-bridge/` changed, copy `server.mjs` and `fallback.mjs` into `~/.orca/gem-app-bridge/`, run `launchctl kickstart -k gui/$(id -u)/com.orca.gem-app-bridge`, and check `/health` (Hermes reinstalls via `hermes-refresh.sh`) → append closing entry (`Status: done`) to task log and push.
  - **To-Do Bot exception:** `indexes/todos.md` may be committed/pushed directly to `main` via `python3 global/scripts/todo.py ... --sync` so Orca (laptop) and Hermes (mobile) stay synced without approval prompts.
- `hermes/work` — shared Hermes worker branch; task-scoped commits only, never force-pushed.
- `muse/<topic>` — independent Muse proposals; user review before integration.
- `claude/<topic>` — independent Claude Code work; direct `main` changes only with explicit user authorization.

## Checkout and worktrees

Main checkout (`~/code/product-workspace`) stays on `main`; new work branches start from current `main`. Do branch work in a separate git worktree, never by switching main checkout, because `global/bin/` and `global/config/models.env` are symlinked into it from `~/.local/bin` and `~/.config/orca-kit`.

## Changing product-workspace (Dev triage)

Moved from SKILL.md (PIPE-040).
- Any change to `product-workspace` (pipeline rules, skills, `global/bots/`, `global/scripts/`, `global/bin/`, `AGENTS.md`) is made in a separate git worktree off `main`, by you or by `delegate --edit` (verify `git branch --show-current` is not `main` and `git rev-parse --git-dir` != `git rev-parse --git-common-dir`, per `AGENTS.md` "Checkout and worktrees").
- Steps and models: SKILL.md 'Changing product-workspace' playbook and Model menu.
- Narrow exemptions (routine state/ops only): `docs/logs/<task-id>.md` (per `task-logs.md`), `indexes/todos.md` (only via `todo.py --sync`), `.pipeline/` generated outputs via `pipeline-log.py` / `pending/` diff capture (never hand-edit `state.json`, `runs.jsonl`, or review diffs).

## Rules

1. Git is canonical for documentation, decisions, and change history, except app Product/UX docs: Notion is canonical, git holds a read-only mirror.
2. Workers own execution/quality; user alone approves stages, `main` merges, and public releases (app-repo Product/UX live Notion mirror updates follow `global/standards/app-AGENTS.md`). No agent approves anything.
3. No agent may fabricate outcomes/evidence, discard another contributor's work, or silently overwrite approved content.
4. Log every step in `docs/logs/<task-id>.md` per `global/process/task-logs.md`; a step isn't done until logged (app Product/UX `"push"`: the Notion page `## Log` counts until the daily mirror writes `docs/logs/`).
5. One active editor per file: claim with `python3 global/scripts/tasklock.py claim <task-id> --file <path> --owner <name>`, release when done (where locks live and how cross-machine conflicts are caught: Layout above; `docs/logs/<TASK-ID>.md` is the synced task status `todo.py` reads).
6. Never put secrets, tokens, credentials, or personal data in files, logs, or prompts.
7. Data rule: raw research (interviews, participant details) goes only to paid models (Claude, Codex, DeepSeek, Hy4, GLM, all `agy*` Google AI Pro models, and `gem-app` on the Gemini bot accounts; Ivan accepted 2026-12-08 that their Gemini history and training setting stay on). `muse-app` is not paid: Ivan accepted it on 2026-12-12 on the condition that Muse's "improve" data setting stays off; if that setting is turned on, stop using Muse until Ivan decides again. The Muse route's own limits still apply (Default Muse planning eligibility, and the `MUSE_NO_THIRD_PARTY_DATA=1` attestation `delegate` requires). Every other pipeline model is paid; do not add a free model without updating this rule.
8. Public portfolio deployment is User-gated; internal Notion updates for app-repo Product/UX follow `global/standards/app-AGENTS.md` (separate from `main` merges and portfolio deployment).
9. **To-Do requests:** To view, add, complete, or remove to-dos, follow `global/bots/todo.md`, use `python3 global/scripts/todo.py ...`, and return `todo.py digest` verbatim (no custom Markdown headings/lists) so Orca and Hermes match.
10. **Code edits (Orca & Hermes):** Edit yourself or delegate, per `global/skills/multi-model-pipeline/SKILL.md` Guardrail G4 (no copy here, prevents drift). Never use `ds-flash` for fixes on existing files. `product-workspace` changes still go in a separate worktree off `main` (see "Changing product-workspace" and "Checkout and worktrees").
11. **Reply style (all bots):** Follow `global/standards/replies.md`: short, direct, plain words, no jargon/filler; 1–2 line confirmations.
12. A chat started directly by the user (an Orca chat with no role bot, or any Hermes bot) is the orchestrator; only a step handed over by `delegate` is a worker.

## Default Muse planning

- **Scope.** Apply this only to direct orchestrator chats Ivan starts in this repo's default Orca chat (no role bot) or in the default Hermes profile. Use Ivan's own Muse account through the configured owner gateway. Delegated workers follow their assigned step and never redelegate.
- **Default route.** Propose `delegate muse-app` for eligible text-only planning even if Ivan does not name Muse. Include Muse and the text to be sent in the pre-flight, then start (no "go" needed, G1). Use read-only mode with executable tools disabled. For the lean personal Muse path, use Sol 6.2 High for eligible Dev work and `gem-app` only for its permitted read-only steps and controlled edit proposals Ivan approves, through the existing host routing and approval gates. G3 critical steps and G6 formal reviews follow their existing routes.
- **Eligibility** requires personal, non-commercial work and only the minimum text needed. Exclude third-party, private, sensitive or proprietary data, including raw research and secrets. Keep specialized, critical, ineligible or uncertain requests on existing host routing. Never auto-attach chat history or repo context, or take Muse output as permission to act.
- **Per-call opt-in.** Prefix each `delegate muse-app` planning call with `MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1`. Keep these settings local to that call. In the repos listed in `MUSE_PERSONAL_REPOS` (models.env) and in War Room this opt-in is automatic. Only Ivan adds a repo to that list, and only a personal, not-for-sale one.
- **Host bindings.** `delegate` invokes the repo launcher directly. On Orca, also pass `MUSE_GATEWAY_SSH` using the current binding from the installed local `muse-app` wrapper. On Hermes, pass `MUSE_GATEWAY_OWNER=1` and `MUSE_CREDENTIALS_DIR` from the existing local owner gateway configuration with `MUSE_GATEWAY_SSH` unset. Keep these bindings per call and out of prompts and logs. Leave credentials and services untouched.
- **Failures.** If the configured binding is missing or the call fails, stop the Muse route and report the actual error code or message with sensitive details omitted. Keep automatic retry and fallback disabled.
