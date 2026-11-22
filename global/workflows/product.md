# Product Pipeline

**Trigger:** new product initiative or project start.
**Owner:** Codex (Product worker). **Orchestration:** MiMo/Hermes.
**Stage gate:** the user approves direction, scope, and PRD before UX starts.

Critique is **sequential — never simultaneous** (VPS memory rule: one active pipeline at a time).

| # | Actor | Action | Output |
|---|---|---|---|
| 1 | DeepSeek | Frame the problem, users, assumptions, research questions | framing draft |
| 2 | Gemini *(if unavailable → focus folded into step 4)* | Critique the framing: alternative perspectives, overlooked users | critique notes |
| 3 | Antigravity *(if unavailable → focus folded into step 4)* | Critique feasibility and implementation constraints | critique notes |
| 4 | Codex | Critique evidence gaps, scope clarity, requirements structure — **plus the focus of any unavailable reviewer above; one Codex run per round, never a second review** | critique notes |
| 5 | Claude Pro / Opus 5.5 | Analyze the opportunity and strategic trade-offs using the framing + critique findings | analysis |
| 6 | **Codex (Product worker)** | Produce business brief, opportunity assessment, strategy, scope, PRD — resolving the critiques | deliverable set |
| 7 | Claude Pro / Opus 5.5 | Review unresolved high-impact decisions; Codex applies agreed revisions | resolved deliverables |
| 8 | **User** | **Approve product direction, scope, PRD** → decision record + manifest update | approval |

## Rules

- Pass only relevant context between steps; save every intermediate artifact to Git so a failed step can rerun without redoing prior ones.
- Gemini and Antigravity are optional and never required gates — never block on them. If one is unavailable, **fold its critique focus into Codex's existing critique step (step 4)** — do not run Codex a second time for the same round.
- Escalate any proposed change to business direction or scope to the user immediately.
- Completion contract: define the deliverable checklist and acceptance criteria **before** step 1. Revisions are unlimited; models recommend readiness, the user approves.
- Write worker commands as scripts, not inline one-liners (payload scrubber may rewrite inline commands).
- **Task log:** keep a task-scoped, append-only log per `global/standards/task-logs.md` — model/tool used, artifacts, critique decisions, approvals, handoffs, failures, outcomes.
- **Model verification:** Claude Pro / Opus 5.5 is the intended model for steps 5 and 7; before each run, verify the model actually selected in the tool, record the verified model in the task log, and flag any mismatch to the user before proceeding.
