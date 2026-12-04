# Handoffs, Parallel Work, and Conflict Handling

## Role sequence

Product → UX → UI → Developer → release / post-launch learning. Independent contributors (Muse, Claude Code) may enter at any point, but their change must be traceable to the affected project and decisions.

| Role | Typical handoff |
|---|---|
| Product | Business brief, opportunity assessment, strategy, scope, PRD |
| UX | Research findings, problem definition, validated solution, IA, flows, usability report |
| UI | Design system and tokens, selected visual references, implementation-ready UI requirements, interaction/accessibility findings |
| Developer | Technical plan, integrated working product, verification evidence, release and operational documentation |

There is no permanent QA role — the producing role checks its own work against explicit completion criteria. Independent QA can be requested for a specific risk or release; testing stays part of Developer work.

## Work lifecycle

1. **The orchestrator** (Orca or Hermes bot) receives the task, identifies the responsible role, supplies project context, and records: task ID, owner, scope, files, dependencies, expected outputs.
2. **Worker** performs the task, self-checks against explicit completion criteria, corrects defects, records evidence and unresolved issues.
3. **The orchestrator** may identify missing criteria, request revisions (stating issue, evidence, expected correction, acceptance criteria), track progress, and recommend acceptance.
4. **The orchestrator** presents a deliverable only after the completion check passes, with evidence and known limitations. Incomplete work goes back to its owner — never presented as complete.
5. **User** may approve, reject, or request revisions at any time. Only explicit user approval approves a stage or authorizes progression.
6. Material scope/decision changes return to the user. No silent progression, no agent self-approval.

## File ownership and parallel work

- Every active task declares an owner and a file set. Distinct files may proceed in parallel; **the same file has one active editor at a time**.
- Other workers request changes from the owner. Locks are coordination hints only — Git is the final conflict detector.
- Lock format: live file locks and `tasklock.py` claims live in untracked `<git-common-dir>/tasklocks.json` (not in tracked `indexes/tasks.json`) to coordinate file locks on the same host/clone only (cross-machine conflicts are caught by Git merge detection and `docs/logs/<TASK-ID>.md`; `tasklocks.json` status is local to that clone while `docs/logs/<TASK-ID>.md` is the synced task-status source for `todo.py`), managed by `global/scripts/tasklock.py` (`claim` / `release` / `status` / `set-status`). Default expiry 24 h; expired locks are reclaimable. A competing claim on a locked file is refused.

## Independent contributor intervention (Muse / Claude Code)

1. Work happens on the contributor's own branch (`muse/*`, `claude/*`).
2. The contribution is reviewed **at a pinned commit**; the contributor branch is preserved.
3. Accepted fixes are applied on a separate **integration branch** — never by editing the contributor's branch.
4. If the contribution changes an approved decision or a finding that downstream work depends on: **pause affected work**, escalate to the user, then repeat only the dependent stages. Unrelated work continues.

## Conflict handling

- Integration inspects changed paths and diff content — not just whether Git can auto-merge.
- Non-overlapping changes → combine after review and applicable approval.
- Mechanical conflicts that don't alter meaning → prepare a proposed resolution, keep provenance.
- Semantic conflicts, changes to approved content, scope changes, unclear ownership → **pause the task** and present it to the user with alternatives and trade-offs.
- Never silently overwrite, discard, or rewrite another contributor's unfinished work. Never overwrite user-approved content without explicit authorization.
- Preserve the prior version and a recovery point before any reconciliation.
- **Main is canonical:** Hermes synchronizes before assigning new work after `main` advances, and never pushes stale work over a newer `main` commit.

## Synchronization (main → VPS/Hermes)

Hermes runs `git pull --ff-only` on `main` itself before new work, and reconciles `hermes/work` without discarding work. On conflict: affected work pauses for user decision; event and failure are logged. (The Gate 5 webhook listener was never installed; removed in PIPE-039.)
