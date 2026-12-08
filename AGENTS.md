# product-workspace — agent rules

Shared Git-centered documentation workspace for multi-product dev via Orca bots (`~/.orca/bots`), Hermes workers (Product → UX → UI → Dev), and independent Muse/Claude Code contributions. Context: `README.md`.

## Layout

- `global/` (process docs, standards, bots, scripts): `bots/` (`todo.md` To-Do spec; `soul-template.md`, `souls.json` SOUL generator); `standards/` (approvals, documentation, commits, handoffs, replies, app-AGENTS canonical app rules); `scripts/` (`tasklock.py`, `todo.py`, `soulgen.py`: task registry, file locks, shared to-dos, SOUL sync); `skills-vendor/` (worker skills for every model, linked by `bin/skills-link`); `skills/multi-model-pipeline/SKILL.md` (canonical model-pipeline spec, step owners); `process/` (worker role inputs: `prd.md`, `ux.md`, `ui.md`, `dev.md`, `task-logs.md`).
- `indexes/tasks.json` — committed/historical task registry, read-only for `tasklock.py` (live locks/claims: untracked `<git-common-dir>/tasklocks.json`, same host/clone only; cross-machine conflicts: Git merge detection + `docs/logs/<TASK-ID>.md`).
- `docs/logs/` — append-only log per task id (`docs/logs/<task-id>.md`).
- Apps: own repos (`~/code/<app>`), docs under `<app>/docs/` per `global/standards/app-AGENTS.md`.

## Branches

- `main` — canonical approved state; merged only with explicit user approval.
  - **After approved merge (one step):** `gh pr merge` → `git pull --ff-only` in main checkout (`~/code/product-workspace`) → if `global/bots/souls.json` or `global/standards/app-AGENTS.md` changed, run `python3 global/scripts/soulgen.py --platform orca` + `--check` (Hermes pulls/regenerates itself) → if `global/skills-vendor/` changed, run `global/bin/skills-link` (Hermes runs it after its own pull) → append closing entry (`Status: done`) to task log and push.
  - **To-Do Bot exception:** `indexes/todos.md` may be committed/pushed directly to `main` via `python3 global/scripts/todo.py ... --sync` so Orca (laptop) and Hermes (mobile) stay synced without approval prompts.
- `hermes/work` — shared Hermes worker branch; task-scoped commits only, never force-pushed.
- `muse/<topic>` — independent Muse proposals; user review before integration.
- `claude/<topic>` — independent Claude Code work; direct `main` changes only with explicit user authorization.

## Checkout and worktrees

Main checkout (`~/code/product-workspace`) stays on `main`; new work branches start from current `main`. Do branch work in a separate git worktree, never by switching main checkout, because `global/bin/` and `global/config/models.env` are symlinked into it from `~/.local/bin` and `~/.config/orca-kit`.

## Changing product-workspace (Dev triage)

Moved from SKILL.md (PIPE-040).
- Any change to `product-workspace` (pipeline rules, skills, `global/bots/`, `global/scripts/`, `global/bin/`, `AGENTS.md`) routes through Dev triage and runs `--edit` in a separate git worktree off `main` (verify `git branch --show-current` is not `main` and `git rev-parse --git-dir` != `git rev-parse --git-common-dir`, per `AGENTS.md` "Checkout and worktrees").
- Steps and models: SKILL.md 'Changing product-workspace' playbook and Model menu.
- Narrow exemptions (routine state/ops only): `docs/logs/<task-id>.md` (per `task-logs.md`), `indexes/todos.md` (only via `todo.py --sync`), `.pipeline/` generated outputs via `pipeline-log.py` / `pending/` diff capture (never hand-edit `state.json`, `runs.jsonl`, or review diffs).

## Rules

1. Git is canonical for documentation, decisions, and change history, except app Product/UX docs: Notion is canonical, git holds a read-only mirror.
2. Workers own execution/quality; user alone approves stages, `main` merges, and public releases (app-repo Product/UX live Notion mirror updates follow `global/standards/app-AGENTS.md`). No agent approves anything.
3. No agent may fabricate outcomes/evidence, discard another contributor's work, or silently overwrite approved content.
4. Log every step in `docs/logs/<task-id>.md` per `global/process/task-logs.md`; a step isn't done until logged (app Product/UX `"push"`: the Notion page `## Log` counts until the daily mirror writes `docs/logs/`).
5. One active editor per file: claim with `python3 global/scripts/tasklock.py claim <task-id> --file <path> --owner <name>`, release when done (live locks/claims in untracked `<git-common-dir>/tasklocks.json`, same host/clone only, without modifying `indexes/tasks.json`; cross-machine conflicts caught by Git merge detection + `docs/logs/<TASK-ID>.md`; `tasklocks.json` status is clone-local while `docs/logs/<TASK-ID>.md` is synced task-status source for `todo.py`).
6. Never put secrets, tokens, credentials, or personal data in files, logs, or prompts.
7. Data rule: raw research (interviews, participant details) goes only to paid models (Claude, Codex, DeepSeek, Hy4, GLM, all `agy*` Google AI Pro models, and `gem-app` on the Gemini bot accounts; Ivan accepted 2026-12-08 that their Gemini history and training setting stay on). Every pipeline model is paid; do not add a free model without updating this rule.
8. Public portfolio deployment is User-gated; internal Notion updates for app-repo Product/UX follow `global/standards/app-AGENTS.md` (separate from `main` merges and portfolio deployment).
9. **To-Do requests:** To view, add, complete, or remove to-dos, follow `global/bots/todo.md`, use `python3 global/scripts/todo.py ...`, and return `todo.py digest` verbatim (no custom Markdown headings/lists) so Orca and Hermes match.
10. **No direct source edits (Orca & Hermes):** Follow `global/skills/multi-model-pipeline/SKILL.md` Guardrail G4, Judgment and the 'Bug fixes' playbook only (no copy here, prevents drift). Never use `ds-flash` for fixes on existing files. Same no-direct-edit / Dev-triage rule applies to `product-workspace` changes (see "Changing product-workspace" and "Checkout and worktrees").
11. **Reply style (all bots):** Follow `global/standards/replies.md`: short, direct, plain words, no jargon/filler; 1–2 line confirmations.
12. A chat started directly by the user (an Orca chat with no role bot, or any Hermes bot) is the orchestrator; only a step handed over by `delegate` is a worker.
