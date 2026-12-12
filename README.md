# product-workspace

Shared, Git-centered documentation workspace for multi-product development through Orca bots (`~/.orca/bots`) and Hermes workers (Product → UX → UI → Developer), with independent contributions from Muse and Claude Code.

## Layout

```text
global/
  ai-connect/   # AI Connect: controlled-edit, gem-app bridge, gem orchestrator, muse
  bin/          # pipeline commands (delegate, critique, swarm, repo-guard, ...)
  bots/         # shared To-Do spec (todo.md) + SOUL generator (soul-template.md, souls.json)
  config/       # models.env (model profiles and tiers)
  process/      # phase docs, worker inputs (prd, ux, ui, dev, task-logs)
  skills/       # canonical model pipeline & worker operations (SKILL.md)
  skills-vendor/ # worker skills for every model (linked by bin/skills-link)
  standards/    # approvals, commits, documentation, handoffs, replies, app-AGENTS
  scripts/      # task registry / file-lock helper (tasklock.py), todo.py, soulgen.py
indexes/
  tasks.json    # committed/historical task registry (live locks live in untracked <git-common-dir>/tasklocks.json)
  todos.md      # shared to-dos (todo.py)
```

Apps live in their own repos (`~/code/<app>`), with docs under `<app>/docs/` per `global/standards/app-AGENTS.md`.

## Branches

- `main` — canonical approved state. Merged only with explicit user approval (pull request; diff reviewed in chat or locally on the user's Mac).
- `hermes/work` — shared working branch for Hermes workers. Task-scoped commits only; never force-pushed.
- `muse/<topic>` — independent Muse proposals; user review before integration.
- `claude/<topic>` — independent Claude Code work; direct `main` changes only with explicit user authorization.

## Rules (summary)

1. Git is the canonical source for documentation, decisions, and change history, except app Product/UX docs: Notion is canonical, git holds a read-only mirror.
2. Workers own execution and quality; Orca / Hermes coordinates; the user alone approves stages, merges to `main`, and public releases (Notion updates sync on the user's `"push"` after review per `global/standards/approvals.md` and `global/standards/app-AGENTS.md`).
3. No agent may fabricate outcomes or evidence, discard another contributor's work, or silently overwrite approved content.
4. Internal Notion publication, `main` merges, and public portfolio deployment are separate gates (see `global/standards/approvals.md`).

Full specification: see [AGENTS.md](AGENTS.md) and [SKILL.md](global/skills/multi-model-pipeline/SKILL.md).
