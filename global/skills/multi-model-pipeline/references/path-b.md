# Path B: contributor branches (muse/*, claude/*)

Moved from SKILL.md (PIPE-039); free-model fallbacks and the agy redaction note were removed with the free models. Read only when integrating a `muse/*` or `claude/*` contributor branch.


Same rules as Path A: fallbacks follow SKILL.md Tools and the active profile's Model menu, critics never check their own work, Opus is reserved for ★ steps, swarms are a base pair plus an optional third worker capped by the runtime setting, and raw research goes to paid models only. Use the listed tiers; `models.env` supplies profile-specific workers and fallbacks.

### Product, Path B
| # | Role                                                     | Case     | Tier / routing |
|---|----------------------------------------------------------|----------|----------------|
| 1 | Read the contributor PR as it stands                     | Medium   | `medium` |
| 2 | Check against approved direction and scope; flag changes | High     | `high` |
| 3 | Critique ∥                                               | Medium   | Profile-configured critics; `gem-app` only for a known non-Gemini author |
| 4 | Revise, resolving critiques                              | High     | `high` |
| 5 | Polish ★ (only if direction or scope changed)            | Critical | `star` (Opus first; G3) |
| 6 | Approve                                                  |          | user |

### UX, Path B
| # | Role | Case | Tier / routing |
|---|------|------|---------------|
| 1 | Brief: decision, questions, evidence pack. Add line: "Interview excerpts to Muse? Ivan's call." | High | `high` |
| 2 | Contributors work on own branches on Ivan's Mac, each with a log entry. Agents do NOT run this step. | | Muse, Claude Code |
| 3 | When user says ready: git fetch, record both commit hashes in log, create ux/<task>-integration | Medium | `medium` |
| 4 | Critique both branches ∥ — check traceability, contradictions with approved framing, interpretations, overlooked users, accessibility and edge cases | Medium | Profile-configured UX critics; `gem-app` only for a known non-Gemini author |
| 5 | Combine both branches; list where Muse and Claude disagree (optional if user combines) | High | `high` |
| 6 | Finalize wording and structure only; compare findings before/after, flag any removed or changed | High | `high`; use `star` for ★ (Opus first, G3) |
| 7 | Approve and decide disagreements | | user |

Data: step 4 critics see raw evidence; every model listed here is paid (SKILL.md Data rule).

### UI, Path B
| # | Role                                                           | Case     | Tier / routing |
|---|----------------------------------------------------------------|----------|----------------|
| 1 | Read the contributor PR as it stands                           | Medium   | `medium` |
| 2 | Review direction or screens visually                           |          | user |
| 3 | Run lint script; if design system touched: consistency check ★ | Critical | `star` (only if touched; Opus first, G3) |
| 4 | Swarm ∥: integrate, split by screen                            | Medium   | `medium` tier; apply profile swarm limits |
| 5 | Build + tests, fix loop max 2 rounds (luna > agy)               | Medium   | `--tier dev --edit` |
| 6 | Still failing after 2 rounds ★                                 | Critical | `star` (Opus first, G3) |
| 7 | Approve                                                        |          | user |
