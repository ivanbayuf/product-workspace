# Model Pipelines (Orca)

Which model does each step. The role docs (`prd.md`, `ux.md`, `ui.md`, `dev.md`) say **what** each step produces; this file says **who** does it. Every phase in a role doc runs through that role's pipeline below.

Names in `code` are agent aliases from `~/.config/orca-kit/models.env`. Open one with `agent <alias>`; run critics with `critique`; switch on failure with `fallback`.

**∥ = runs in parallel** (same input, separate output files). Everything else is sequential.
**You** = user approval gate. No model approves anything.

---

## Product (owner: `codex`)

**Path A: starts from your brief**
| # | Alias | Step |
|---|---|---|
| 1 | `glm-flash` | Frame problem, users, assumptions, research questions |
| 2 ∥ | `critique` → `agy` (perspectives + feasibility), `codex` (evidence gaps, scope, requirements); optional `nemotron` or `agnes` | Critiques |
| 3 | `claude-opus` | Opportunity analysis and trade-offs, using framing + critiques |
| 4 | `codex` | Brief, strategy, scope, PRD, resolving critiques |
| 5 | `claude-opus` → `codex` | Review unresolved high-impact decisions → apply revisions |
| 6 | **You** | Approve direction, scope, PRD |

**Path B: starts from a contributor branch (`muse/*`, `claude/*`)**
| # | Alias | Step |
|---|---|---|
| 1 | — | Pin commit, create integration branch |
| 2 | `codex` | Check against approved direction and scope; flag what changed |
| 3 ∥ | `critique` → `agy`, `codex`; optional `nemotron` | Critiques |
| 4 | `codex` | Revise, resolving critiques |
| 5 | `claude-opus` | Only if direction or scope changed |
| 6 | **You** | Approve |

---

## UX (owner: `codex`)

**Path A**
| # | Alias | Step |
|---|---|---|
| 1 | `codex` | Frame research: decision to inform, sources, questions, evidence needs |
| 2 | `claude` | Findings, personas, journeys, with evidence and uncertainty |
| 3 ∥ | `critique` → `agy` (interpretations, overlooked users, accessibility, edge cases), `codex` (evidence traceability); optional `nemotron` | Critiques |
| 4 | `codex` | Synthesize problems, opportunities, IA, flows; record open issues |
| 5 ∥ | `critique` on gaps only | Second round, only if needed |
| 6 | **You** | Approve findings and framing |

Test builds are a loop with Dev (`dev.md` Phase 3), not a fixed step. Usability testing is run by you; agents draft the plan and turn your notes into the issue log.

**Path B**
| # | Alias | Step |
|---|---|---|
| 1 | — | Pin commit, integration branch |
| 2 | `codex` | Traceability: every finding sourced? contradicts approved framing? |
| 3 ∥ | `critique` → `agy`, `codex`; optional `nemotron` | Critiques |
| 4 | `codex` | Synthesize into problems, IA, flows |
| 5 | **You** | Approve |

---

## UI (owner: `claude`) — no model critique; you critique and you do Design QA

**Path A**
| # | Alias | Step |
|---|---|---|
| 0 | **You** | Moodboards and references |
| 1 | `glm-flash` | 2–3 visual direction options from the moodboards |
| 2 | **You** | Pick or mix |
| 3 | `claude-opus` | Design system: tokens, components |
| 4 | **You** | Approve |
| 5 ∥ | `codex` per screen (`kimi-code` for very hard screens) | Build screens, following the design skill files |
| 6 | **You** | Review, Design QA |

**Path B**
| # | Alias | Step |
|---|---|---|
| 1 | — | Pin commit, integration branch |
| 2 | **You** | Review direction or screens visually |
| 3 | `claude-opus` | Only if it touches the design system: consistency check |
| 4 ∥ | `codex` per screen | Integrate |
| 5 | build + tests; `glm-flash` fixes | Loop until green |
| 6 | **You** | Approve |

---

## Dev (owner: `ds-flash`)

**Path A**
| # | Alias | Step |
|---|---|---|
| 1 ∥ | `ds-flash` per independent feature | Initial code |
| 2 | `codex` | Review: security, quality, defects |
| 3 | `agy` | Architecture, testability (optional) |
| 4 | build + tests → `glm-flash` fixes → `codex` if security/quality → retest | Loop until green |
| 5 | `claude-opus` | Hard bugs GLM couldn't solve + final polish |
| 6 | build + tests → `glm-flash` fixes | Final check, loop until green |
| 7 | **You** | Approve |

**Path B**
| # | Alias | Step |
|---|---|---|
| 1 | — | Pin commit, integration branch |
| 2 | `glm-flash` | Fix simple defects |
| 3 | `codex` | Security, quality |
| 4 | `agy` | Architecture |
| 5 | build + tests → `glm-flash` → `codex` if needed | Loop until green |
| 6 | `claude-opus` | Final polish |
| 7 | build + tests | Final check |
| 8 | **You** | Approve |

Dev steps that edit code run in order, never in parallel on the same files.

---

## Across roles
- Same feature: Product → UX → UI → Dev, in order (each needs the previous approval).
- Parallel: independent work (Dev setup during Product, design system during UX research, different features, different projects).

## Fallbacks (`fallback`)
| Stopped | Use | Then |
|---|---|---|
| `codex` (limit) | `ds-flash` (OpenCode; lighter than Codex running the same model) | `glm-flash` |
| `claude-opus` (limit) | `claude` (Sonnet) | Wait for reset. Never drop a quality gate to a cheap model |
| `ds-flash` (drift, loop, allowance) | `glm-flash` | `nemotron` → `agnes` |
| `glm-flash` | `ds-flash` | `nemotron` → `agnes` |
| `agy` (critic) | `codex` covers its focus | `nemotron` |

Switch on a clear signal: a limit error, or looping/drifting for more than a couple of turns.

## Data rule
Raw research (interviews, participant details) goes only to `claude*` and `codex*`. Free models (`agy`, `nemotron`, `agnes`) get redacted summaries.
