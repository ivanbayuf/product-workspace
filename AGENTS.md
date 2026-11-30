# product-workspace — agent rules

Shared, Git-centered documentation workspace for multi-product development through Orca bots (`~/.orca/bots`) and Hermes workers (Product → UX → UI → Dev), with independent contributions from Muse and Claude Code. Full context: `README.md`.

## Layout

```text
global/            # shared process docs, standards, templates, bots, scripts
  workflows/       # role workflows and handoff rules
  standards/       # approvals, documentation, commits, task-logs, app-AGENTS (canonical app rules)
  templates/       # manifest, brief, PRD, research, case study
  scripts/         # tasklock.py — task registry + file locks
  skills/multi-model-pipeline/  # SKILL.md — canonical model-pipeline spec (who does each step)
  process/         # role docs: prd.md, ux.md, ui.md, dev.md; pipelines.md is a pointer to SKILL.md
projects/
  <project-slug>/
    manifest.yaml
    product/  ux/  ui/  engineering/  decisions/  evidence/  portfolio/
indexes/
  projects.yaml    # project registry
  tasks.json       # task registry + file locks (managed by tasklock.py; tasks.yaml kept as legacy backup)
docs/logs/         # one append-only log per task id: docs/logs/<task-id>.md
```

## Branches

- `main` — canonical approved state. Merged only with explicit user approval.
  - **To-Do Bot exception:** `indexes/todos.md` may be committed and pushed directly to `main` via `python3 global/scripts/todo.py ... --sync` so Orca (laptop) and Hermes (mobile) stay in sync without approval prompts.
- `hermes/work` — shared working branch for Hermes workers. Task-scoped commits only; never force-pushed.
- `muse/<topic>` — independent Muse proposals; user review before integration.
- `claude/<topic>` — independent Claude Code work; direct `main` changes only with explicit user authorization.

## Checkout and worktrees

- The main checkout (`~/code/product-workspace`) stays on `main`.
- New work branches start from the current `main`.
- Do branch work in a separate git worktree, never by switching the main checkout, because the tooling in `global/bin/` and `global/config/models.env` is symlinked into this checkout from `~/.local/bin` and `~/.config/orca-kit`.

## Rules

1. Git is the canonical source for documentation, decisions, and change history.
2. Workers own execution and quality; the user alone approves stages, merges, Notion publication, and public releases. No agent approves anything.
3. No agent may fabricate outcomes or evidence, discard another contributor's work, or silently overwrite approved content.
4. Log every step in `docs/logs/<task-id>.md` per `global/process/task-logs.md`. A step is not done until its log entry is written.
5. One active editor per file: claim it with `python3 global/scripts/tasklock.py claim <task-id> --file <path> --owner <name>` and release it when finished.
6. Never put secrets, tokens, credentials, or personal data in files, logs, or prompts.
7. Data rule: raw research (interviews, participant details) goes only to paid models (Claude, Codex, DeepSeek, GLM, and all `agy*` Google AI Pro models). Free models (Nemotron, Agnes) get redacted summaries only.
8. Internal Notion publication and public portfolio deployment are separate pipelines with separate approval gates.
9. **To-Do requests:** When the user asks to view, add, complete, or remove to-dos, follow `global/bots/todo.md`, use `python3 global/scripts/todo.py ...`, and return the `todo.py digest` output verbatim (do not reformat into custom Markdown headings/lists) so Orca and Hermes match.
11. **Reply style (all bots):** every reply follows `global/standards/replies.md`: short, direct, plain words, no jargon, no filler; confirmations are one or two lines.
10. **No direct source edits (Orca & Hermes):** Per `global/skills/multi-model-pipeline/SKILL.md` Standing Rule #9, orchestrators and role bots never edit source files directly—even for 1-line UI or code fixes; delegate via `delegate` / `hermes-delegate`. Always triage **per item** and split mixed-tier batches automatically (lower tier first, sequentially on the same file; never blanket-promote, never ask to split), and post the 1-line tier triage before delegating. Orchestrator scope (restate, triage, draft note, wait for "go", delegate, report, stop; never diagnose or verify yourself): SKILL.md Standing Rule #11. Models, tiers, fallbacks and verification: SKILL.md §8 'Bug triage' only (no copy here, so it cannot drift). Never use `ds-flash` for fixes on existing files.
