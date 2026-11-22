# UX Pipeline

**Trigger:** user approval of the Product stage gate (direction/scope/PRD).
**Owner:** Codex (UX worker). **Orchestration:** MiMo/Hermes.
**Stage gate:** the user approves findings/problem framing at the relevant point.

Critique is **sequential — never simultaneous**.

| # | Actor | Action | Output |
|---|---|---|---|
| 1 | Codex (UX worker) | Frame the research task: decision to inform, source data, research questions, evidence needs | research plan |
| 2 | Claude Pro / Opus 5.5 | Analyze research; draft findings, personas, journeys — citing evidence and uncertainty | findings draft |
| 3 | Gemini *(fallback: Codex)* | Critique alternative interpretations, overlooked users, contradictions, unsupported conclusions | critique notes |
| 4 | Antigravity *(fallback: Codex)* | Critique accessibility, edge cases, implementation constraints | critique notes |
| 5 | Codex | Critique evidence traceability, reasoning, missing data, and whether problem framing follows from findings | critique notes |
| 6 | **Codex (UX worker)** | Synthesize: problem statements, opportunity areas, information architecture, user flows; record unresolved issues and evidence limitations | UX deliverable set |
| 7 | *(conditional)* | If material gaps or consequential disagreements remain: a **targeted second round on those issues only**, one reviewer at a time | addendum |
| 8 | **User** | **Approve findings / problem framing** → decision record + manifest update | approval |

## Rules

- Codex owns UX deliverables. Muse and Claude Code may contribute from separate Git branches at any stage; Codex reviews their UX changes against source evidence and approved decisions.
- If a contribution changes findings, problem framing, or approved direction: **pause affected downstream work**, escalate to the user, then repeat only the dependent stages. Unrelated work continues.
- Fallbacks: Gemini/Antigravity unavailable → Codex covers that review.
- Completion contract before step 1; unlimited revisions; models recommend readiness, the user approves.
