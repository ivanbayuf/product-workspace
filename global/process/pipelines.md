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

In this UX pipeline, `glm-flash` means GLM-5.3-Flash, never GLM-5.3.

**Task size (propose at the start; You confirm)**
- Small (one screen or flow, no new evidence): `codex` does it, **You** approve.
- Normal: full Path A.
- Big research (new interview round, discovery): full Path A with `claude-opus` on research steps.

**Path A: a worker starts the task**
| # | Alias | Step |
|---|---|---|
| 1 | `codex` | (Luna, falls back to 6) Frame the decision, questions and evidence needs. Write an evidence pack containing only the interview excerpts relevant to those questions. Fallback: `glm-flash`, flagged |
| 2a | `agy` | Only if new outside evidence is needed: desk research with links and source strength. `claude-opus` for big research. Fallback: `claude` |
| 2b | `claude` | Findings, personas, journeys from the evidence pack. `claude-opus` for big research. Fallback: `glm-flash`, flagged |
| 3 ∥ | `codex` + `ds-flash` | `codex`: every finding traces to a source. `ds-flash`: interpretations, overlooked users, accessibility, edge cases. Fallback: `codex` alone (never `glm-flash` here; self-review if it wrote 2b) |
| 4 | `codex` | Synthesize problems, opportunities, IA, flows; record open issues. Fallback: `glm-flash`, flagged |
| 5 | **You** | Approve |

**Path B: contributors (`muse/*` and `claude/*` branches)**
| # | Alias | Step |
|---|---|---|
| 1 | `codex` | Brief with decision, questions and evidence pack. Muse and Claude Code both work from it. Add the line: "Interview excerpts to Muse? Ivan's call." |
| 2 | Muse, Claude Code | Work on their own branches on your Mac, each with a log entry. Agents do not run this step |
| 3 | `codex` | When you say the branches are ready, `git fetch`, record both commit hashes in the log, create local branch `ux/<task>-integration` |
| 4 ∥ | `codex` + `glm-flash` | Critique both branches. `codex`: traceability, contradictions with approved framing. `glm-flash`: interpretations, overlooked users, accessibility, edge cases. Fallback: `codex` alone |
| 5 | `codex` | Combine both branches; list where Muse and Claude disagree. Optional if you combine them yourself |
| 6 | `claude` (`claude-opus` if you ask) | Finalize wording and structure only. Then compare findings before and after, and flag any finding removed or changed. If Claude is out, skip and send Codex's output to you |
| 7 | **You** | Approve and decide the disagreements |

**Rules**
- Critique runs at most 2 models in parallel. Never add a third critic; to use a different model, replace one of the two.
- Every finding has an ID (F-01, F-02…) that stays the same through every step.
- Interview evidence and desk research stay separate until synthesis.
- Personas are hypotheses unless the interviews back them.
- Finalize cannot add or delete findings or settle disagreements.
- Interview material never goes to `agy`, `nemotron` or `agnes`. Only public desk research goes to `agy`.
- Critics are always a different model family from the writer.
- Claude runs at normal effort, never max.
- Every log entry records the model actually used, including Luna vs 6 and any fallback.
- Usability testing is run by you; workers draft the plan and turn your notes into the issue log. The test-build loop with Dev stays as it is.

---

## UI (owner: `claude`) — no model critique; you review and do Design QA

**Path A**
| # | Alias | Step |
|---|---|---|
| 0 | **You** | Moodboards and references |
| 1 | `claude` (Sonnet) | 2–3 visual direction options from the moodboards and the approved UX synthesis |
| 2 | **You** | Pick or mix |
| 3 | `claude-opus` | Design system: tokens, components, spec |
| 4 | **You** | Approve |
| 5a | `claude` (Sonnet) | Build one pilot screen (sets the pattern) |
| 5b | **You** | Approve the pilot |
| 5c ∥ | `codex` per screen (`kimi-code` for very hard screens) | Build the remaining screens from tokens + spec + the approved pilot |
| 5d | **You** | Check the first 5c screen against the pilot (the model changed here) |
| 6 | **You** | Review, Design QA |

**UI rules**
- Step 5c gets only: tokens, spec, the approved pilot, and the screen brief. A screen that drifts from the pilot goes back with the difference named; a screen that keeps failing is rebuilt by `claude`.
- Design QA checklist (step 6): states covered, contrast, touch targets, matches tokens, what you want changed.
- Talking a design through with Sonnet before a gate is not a review step and is not logged as one. You are the check.
- UI fallbacks (override the list below): `codex` (limit) → `claude` (Sonnet) for 5c, never `ds-flash`/`glm-flash`; `claude-opus` (limit) → `claude` (Sonnet) or wait for the reset. A screen built by a fallback is flagged in the log and you re-check it against the pilot.
- The tokens must include the font source (provider and link), so every screen loads the same fonts.
- Never state a contrast ratio without computing it. Estimates are not allowed; run a script and record the number.
- Claude runs at normal effort, never max. Interview-derived input goes to paid models only (see Data rule).
- The log records the model that actually ran, including fallbacks.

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
A role's own fallbacks override this list.
| Stopped | Use | Then |
|---|---|---|
| `codex` (limit) | `ds-flash` (OpenCode; lighter than Codex running the same model) | `glm-flash` |
| `claude-opus` (limit) | `claude` (Sonnet) | Wait for reset. Never drop a quality gate to a cheap model |
| `ds-flash` (drift, loop, allowance) | `glm-flash` | `nemotron` → `agnes` |
| `glm-flash` | `ds-flash` | `nemotron` → `agnes` |
| `agy` (critic) | `codex` covers its focus | `nemotron` |

Switch on a clear signal: a limit error, or looping/drifting for more than a couple of turns.

## Data rule
Raw research (interviews, participant details) goes only to paid models: Claude, Codex, DeepSeek V4.1 Flash, GLM-5.3-Flash. Free models (Antigravity, Nemotron, Agnes) get redacted summaries only.
