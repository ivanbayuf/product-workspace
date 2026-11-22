# UI Pipeline

**Trigger:** **user-triggered only — never automatic.** Starts from **user-provided moodboards and references** plus the approved UX flows.
**Owner:** Codex (UI implementation worker). **Orchestration:** MiMo/Hermes (coordination only).
**Stage gates:** the user approves visual direction, then the design-system foundation, then reviews the implementation.

There is **no model critique session** in the UI pipeline — the user guides critique with their own design skills. Gemini and Antigravity are optional; Codex covers any needed review.

| # | Actor | Action | Gate |
|---|---|---|---|
| 1 | DeepSeek + Codex | Develop the visual direction from the user's moodboards and approved UX flows | |
| 2 | **User** | **Approve the visual direction** → decision record | ✅ gate A |
| 3 | Claude Pro / Opus 5.5 | Define the design-system foundation: tokens, variables, component rules | |
| 4 | **User** | **Approve the design-system foundation** → decision record | ✅ gate B |
| 5 | Codex (UI worker) | Implement the approved system and screens from UX flows — **code-first** | |
| 6 | **User** | **Review the implementation** — approve or request revisions (unlimited) | ✅ gate C |

## Rules

- Figma is for design-system documentation and selected main-screen references only — it is not a competing source of truth for implemented screens or flows.
- Code-first: the implementation in Git is the source of truth for what ships.
- MiMo coordinates only; it never decides design questions.
- **Task log:** keep a task-scoped, append-only log per `global/standards/task-logs.md` — model/tool used, artifacts, critique decisions, approvals, handoffs, failures, outcomes.
- **Model verification:** Claude Pro / Opus 5.5 is the intended model for the design-system foundation (step 3); before each run, verify the model actually selected in the tool, record the verified model in the task log, and flag any mismatch to the user before proceeding.
- Write worker commands as scripts, not inline one-liners.
