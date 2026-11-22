# Product Pipeline

**Trigger:** new product initiative or project start.
**Owner:** Codex (Product worker). **Orchestration:** MiMo/Hermes.
**Stage gate:** the user approves direction, scope, and PRD before UX starts.

Critique is **sequential — never simultaneous** (VPS memory rule: one active pipeline at a time).

| # | Actor | Action | Output |
|---|---|---|---|
| 1 | DeepSeek | Frame the problem, users, assumptions, research questions | framing draft |
| 2 | Gemini *(fallback: Codex)* | Critique the framing: alternative perspectives, overlooked users | critique notes |
| 3 | Antigravity *(fallback: Codex)* | Critique feasibility and implementation constraints | critique notes |
| 4 | Codex | Critique evidence gaps, scope clarity, requirements structure | critique notes |
| 5 | Claude Pro / Opus 5.5 | Analyze the opportunity and strategic trade-offs using the framing + critique findings | analysis |
| 6 | **Codex (Product worker)** | Produce business brief, opportunity assessment, strategy, scope, PRD — resolving the critiques | deliverable set |
| 7 | Claude Pro / Opus 5.5 | Review unresolved high-impact decisions; Codex applies agreed revisions | resolved deliverables |
| 8 | **User** | **Approve product direction, scope, PRD** → decision record + manifest update | approval |

## Rules

- Pass only relevant context between steps; save every intermediate artifact to Git so a failed step can rerun without redoing prior ones.
- Gemini and Antigravity are optional and never required gates — if unavailable, Codex covers that review; never block on them.
- Escalate any proposed change to business direction or scope to the user immediately.
- Completion contract: define the deliverable checklist and acceptance criteria **before** step 1. Revisions are unlimited; models recommend readiness, the user approves.
- Write worker commands as scripts, not inline one-liners (payload scrubber may rewrite inline commands).
