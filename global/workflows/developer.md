# Developer / Coding Pipeline

**Owner:** Developer worker (implementation). **Orchestration:** MiMo/Hermes.
**Stage gate:** the user reviews and approves before release.
Gemini and Antigravity are optional at every step and **never required gates** — if one is unavailable, **fold its focus into Codex's existing review step**; Codex never runs twice for the same round.

## Path A — Hermes initiates implementation

| # | Actor | Action |
|---|---|---|
| 1 | DeepSeek Flash | Write the initial code from the approved product, UX, and UI requirements |
| 2 | Codex | Review and fix security, quality, patterns, defects — **plus architecture and testability if Antigravity is unavailable; one Codex review per round, never a second run** |
| 3 | Antigravity *(optional; if unavailable → focus folded into step 2)* | Review architecture and testability |
| 4 | Claude Opus 5.5 | Handle hard bugs and perform final polish |
| 5 | — | Run native builds and tests after Claude's pass. **If checks fail → return to the earliest relevant fix step**, then repeat Claude's final pass and the affected checks |
| 6 | **User** | **Review and approve before release** |

## Path B — Muse or Claude Code initiates implementation

| # | Actor | Action |
|---|---|---|
| 1 | — | Read the existing code from the contributor's Git branch, **pinned to a specific commit**. Preserve the contributor branch |
| 2 | — | Create a separate **integration branch** for review and fixes |
| 3 | DeepSeek Flash | Review and fix straightforward defects |
| 4 | Codex | Review and fix security, quality, patterns, and other findings — **plus architecture and testability if Antigravity is unavailable; one Codex review per round, never a second run** |
| 5 | Antigravity *(optional; if unavailable → focus folded into step 4)* | Review architecture and testability |
| 6 | Claude Opus 5.5 | Final polish |
| 7 | — | Run native builds and tests. Failures → earliest relevant fix step → repeat Claude's pass and affected checks |
| 8 | **User** | **Review and approve the diff and integration** |

## Rules

- **Bug routing:** a bug found late goes to the earliest relevant fix step, not a new ad-hoc step.
- **Preserve contributor branches**; all fixes happen on the integration branch — never on the contributor's branch or by rewriting their history.
- **Swift apps:** only a real `xcodebuild` on the user's Mac counts as a successful build.
- Claude Opus 5.5 is reserved for hard bugs and final polish — cheap models do the easy fixes first (protects the shared Claude quota).
- The Claude-only bug-fix override was **revoked 2026-11-23** — the normal cascade above applies to fix tasks.
- Completion contract before step 1: deliverables + acceptance criteria checklist. Unlimited revisions; models recommend readiness, the user approves.
- **Task log:** keep a task-scoped, append-only log per `global/standards/task-logs.md` — developer entries additionally record branches/commits (pinned contributor commit + integration branch), changed files, and build/test results.
- **Model verification:** Claude Opus 5.5 is the intended model for the final-polish steps (Path A step 4, Path B step 6); before each run, verify the model actually selected in the tool, record the verified model in the task log, and flag any mismatch to the user before proceeding.
- Write worker commands as scripts, not inline one-liners.
