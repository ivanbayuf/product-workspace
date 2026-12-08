# Path B: contributor branches (muse/*, claude/*)

Moved from SKILL.md (PIPE-039); free-model fallbacks and the agy redaction note were removed with the free models. Read only when integrating a `muse/*` or `claude/*` contributor branch.


Same rules as Path A: fallbacks follow SKILL.md Tools and Model menu, critics never check their own work, claude-opus only on ★ steps, swarms are a base pair plus an optional third worker capped by the runtime setting, raw research goes to paid models only. The models in these tables are the usual choices; pick per the SKILL.md Model menu (and its codex limit) when they don't fit.

### Product, Path B
| # | Role                                                     | Case     | Primary              | Fallback list          |
|---|----------------------------------------------------------|----------|----------------------|------------------------|
| 1 | Pin commit, create integration branch                    | Medium   | glm-flash            | agy → agy-sonnet       |
| 2 | Check against approved direction and scope; flag changes | High     | codex                | luna-oc → agy → claude |
| 3 | Critique ∥                                               | Medium   | hy4-flash + glm-flash | agy |
| 4 | Revise, resolving critiques                              | High     | codex                | luna-oc → agy → claude |
| 5 | Polish ★ (only if direction or scope changed)            | Critical | agy-opus             | claude-opus → ask user |
| 6 | Approve                                                  |          | user                 |                        |

### UX, Path B
| # | Role | Case | Primary | Fallback list |
|---|------|------|---------|---------------|
| 1 | Brief: decision, questions, evidence pack. Add line: "Interview excerpts to Muse? Ivan's call." | High | codex | luna-oc → agy → claude |
| 2 | Contributors work on own branches on Ivan's Mac, each with a log entry. Agents do NOT run this step. | | Muse, Claude Code | |
| 3 | When user says ready: git fetch, record both commit hashes in log, create ux/<task>-integration | Medium | glm-flash | agy → agy-sonnet |
| 4 | Critique both branches ∥ — hy4-flash: traceability, contradictions with approved framing · glm-flash: interpretations, overlooked users, accessibility, edge cases | Medium | hy4-flash + glm-flash | agy |
| 5 | Combine both branches; list where Muse and Claude disagree (optional if user combines) | High | codex | luna-oc → agy → ask user |
| 6 | Finalize wording and structure only; compare findings before/after, flag any removed or changed | High | agy-sonnet (agy-opus ★ if user asks or Big) | claude (claude-opus on ★); if Claude is out: skip, send codex output to user |
| 7 | Approve and decide disagreements | | user | |

Data: step 4 critics see raw evidence; every model listed here is paid (SKILL.md Data rule).

### UI, Path B
| # | Role                                                           | Case     | Primary                       | Fallback list  |
|---|----------------------------------------------------------------|----------|-------------------------------|----------------|
| 1 | Pin commit, create integration branch                          | Medium   | glm-flash                     | agy → agy-sonnet |
| 2 | Review direction or screens visually                           |          | user                          |                |
| 3 | Run lint script; if design system touched: consistency check ★ | Critical | agy-opus (only if touched) | claude-opus → ask user |
| 4 | Swarm ∥: integrate, split by screen                            | Medium   | ds-flash + glm-flash          | agy |
| 5 | Build + tests, fix loop max 3 rounds                           | Medium   | glm-flash                     | agy |
| 6 | Still failing after 3 rounds ★                                 | Critical | agy-opus                      | claude-opus → ask user |
| 7 | Approve                                                        |          | user                          |                |
