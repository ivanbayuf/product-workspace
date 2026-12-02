# product-workspace

Shared, Git-centered documentation workspace for multi-product development through Orca bots (`~/.orca/bots`) and Hermes workers (Product → UX → UI → Developer), with independent contributions from Muse and Claude Code.

## Layout

```text
global/
  bots/         # shared To-Do spec (todo.md) + SOUL generator (soul-template.md, souls.json)
  process/      # phase deliverables (prd, ux, ui, dev, task-logs, pipelines)
  skills/       # canonical model pipeline & worker operations (SKILL.md)
  standards/    # approvals, commits, documentation, handoffs, replies, app-AGENTS
  templates/    # manifest, brief, PRD, research, decision record, case study
  scripts/      # task registry / file-lock helper (tasklock.py), todo.py, soulgen.py
projects/
  <project-slug>/
    manifest.yaml
    product/  ux/  ui/  engineering/  decisions/  evidence/  portfolio/
indexes/
  projects.yaml # registry of projects
```

## Branches

- `main` — canonical approved state. Merged only with explicit user approval (pull request; diff reviewed in chat or locally on the user's Mac).
- `hermes/work` — shared working branch for Hermes workers. Task-scoped commits only; never force-pushed.
- `muse/<topic>` — independent Muse proposals; user review before integration.
- `claude/<topic>` — independent Claude Code work; direct `main` changes only with explicit user authorization.

## Rules (summary)

1. Git is the canonical source for documentation, decisions, and change history.
2. Workers own execution and quality; Orca / Hermes coordinates; the user alone approves stages, merges, Notion publication, and public releases.
3. No agent may fabricate outcomes or evidence, discard another contributor's work, or silently overwrite approved content.
4. Internal Notion publication and public portfolio deployment are separate pipelines with separate approval gates.

Full specification: see the architecture handoff document (23 Nov 2026).
