# product-workspace — agent rules

Shared, Git-centered documentation workspace for multi-product development through Orca bots (`~/.orca/bots`) and Hermes workers (Product → UX → UI → Dev), with independent contributions from Muse and Claude Code. Full context: `README.md`.

## Layout

```text
global/            # shared process docs, standards, bots, scripts
  bots/            # shared To-Do spec (todo.md) + SOUL generator (soul-template.md, souls.json)
  standards/       # approvals, documentation, commits, handoffs, replies, app-AGENTS (canonical app rules)
  scripts/         # tasklock.py, todo.py, soulgen.py — task registry, file locks, shared to-dos, SOUL sync
  skills/multi-model-pipeline/  # SKILL.md — canonical model-pipeline spec (who does each step)
  process/         # role docs (worker inputs): prd.md, ux.md, ui.md, dev.md, task-logs.md
indexes/
  tasks.json       # committed/historical task registry, read-only for tasklock.py (live locks/claims live in untracked <git-common-dir>/tasklocks.json on the same host/clone only; cross-machine conflicts use Git merge detection and docs/logs/<TASK-ID>.md)
docs/logs/         # one append-only log per task id: docs/logs/<task-id>.md
```

Apps live in their own repos (`~/code/<app>`), with docs under `<app>/docs/` per `global/standards/app-AGENTS.md`.

## Branches

- `main` — canonical approved state. Merged only with explicit user approval.
  - **After an approved merge:** do it in one step: `gh pr merge`, then `git pull --ff-only` in the main checkout (`~/code/product-workspace`), then `python3 global/scripts/soulgen.py --platform all` + `--check` (the Mac runs Orca and a local Hermes) if `global/bots/souls.json` or `global/standards/app-AGENTS.md` changed. Hermes pulls and regenerates on its own.
  - **To-Do Bot exception:** `indexes/todos.md` may be committed and pushed directly to `main` via `python3 global/scripts/todo.py ... --sync` so Orca (laptop) and Hermes (mobile) stay in sync without approval prompts.
- `hermes/work` — shared working branch for Hermes workers. Task-scoped commits only; never force-pushed.
- `muse/<topic>` — independent Muse proposals; user review before integration.
- `claude/<topic>` — independent Claude Code work; direct `main` changes only with explicit user authorization.

## Checkout and worktrees

- The main checkout (`~/code/product-workspace`) stays on `main`.
- New work branches start from the current `main`.
- Do branch work in a separate git worktree, never by switching the main checkout, because the tooling in `global/bin/` and `global/config/models.env` is symlinked into this checkout from `~/.local/bin` and `~/.config/orca-kit`.

## Changing product-workspace (Dev triage)

Moved from SKILL.md §8 (PIPE-040).

- Any change to `product-workspace` (pipeline rules, skills, `global/bots/`, `global/scripts/`, `global/bin/`, `AGENTS.md`) routes through Dev triage and runs `--edit` in a separate git worktree off `main` (verify `git branch --show-current` is not `main` and `git rev-parse --git-dir` != `git rev-parse --git-common-dir`, per `AGENTS.md` "Checkout and worktrees").
- Tier mapping for `product-workspace`:
  - `Minor (glm-flash)`: 1–2 isolated wording/config spots with no behavior change.
  - `Medium (agy-med, fallback agy-sonnet)`: multi-file rule/doc edits, or any change to `global/bots/`, `global/bin/`, or `global/scripts/`.
  - `High`: brand-new scripts/tools → `Dev Step 1→3` (review `agy-neon`); cross-file behavior changes or `Medium` still failing on existing files → `agy` (fallback `agy-sonnet`, review `agy-sonnet` — if blocked, `claude` reviews; if a Claude model (`agy-sonnet` or `claude`) authored it, `agy-neon` reviews instead; park & ask only when none can run; never `Dev Step 1` / `ds-flash`).
  - `Critical ★ (agy-opus)`: structural/safety rules or hard failures after `High`.
- Narrow exemptions (routine state/ops only): `docs/logs/<task-id>.md` (per `task-logs.md`), `indexes/todos.md` (only via `todo.py --sync`), and `.pipeline/` generated outputs via `pipeline-log.py` / `pending/` diff capture (never hand-edit `state.json`, `runs.jsonl`, or review diffs).

## Rules

1. Git is the canonical source for documentation, decisions, and change history.
2. Workers own execution and quality; the user alone approves stages, merges to `main`, and public releases (for app-repo Product/UX live Notion mirror updates, follow `global/standards/app-AGENTS.md`). No agent approves anything.
3. No agent may fabricate outcomes or evidence, discard another contributor's work, or silently overwrite approved content.
4. Log every step in `docs/logs/<task-id>.md` per `global/process/task-logs.md`. A step is not done until its log entry is written.
5. One active editor per file: claim it with `python3 global/scripts/tasklock.py claim <task-id> --file <path> --owner <name>` and release it when finished (live locks and claims live in untracked `<git-common-dir>/tasklocks.json` to coordinate file locks on the same host/clone only without modifying `indexes/tasks.json`; cross-machine conflicts are caught by Git merge detection and `docs/logs/<TASK-ID>.md`, and `tasklocks.json` status is local to that clone while `docs/logs/<TASK-ID>.md` is the synced task-status source for `todo.py`).
6. Never put secrets, tokens, credentials, or personal data in files, logs, or prompts.
7. Data rule: raw research (interviews, participant details) goes only to paid models (Claude, Codex, DeepSeek, GLM, and all `agy*` Google AI Pro models). Every pipeline model is paid; do not add a free model without updating this rule.
8. Public portfolio deployment is User-gated; internal Notion updates for app-repo Product/UX follow `global/standards/app-AGENTS.md` (separate from `main` merges and portfolio deployment).
9. **To-Do requests:** When the user asks to view, add, complete, or remove to-dos, follow `global/bots/todo.md`, use `python3 global/scripts/todo.py ...`, and return the `todo.py digest` output verbatim (do not reformat into custom Markdown headings/lists) so Orca and Hermes match.
10. **No direct source edits (Orca & Hermes):** Follow `global/skills/multi-model-pipeline/SKILL.md` Standing Rules #9 & #11 and §8 'Bug triage' only (no copy here, so it cannot drift). Never use `ds-flash` for fixes on existing files. The same no-direct-edit / Dev-triage rule applies to changes to `product-workspace` itself (see "Changing product-workspace" and "Checkout and worktrees" above).
11. **Reply style (all bots):** every reply follows `global/standards/replies.md`: short, direct, plain words, no jargon, no filler; confirmations are one or two lines.
