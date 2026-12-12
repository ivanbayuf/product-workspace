# V1 pipeline and fallbacks (archive)

Reference only. These are NOT active rules: the active spec is `../SKILL.md` (V2). Kept for a possible switch back to the OpenCode / `legacy` model profile (`MODEL_PROFILE="legacy"` in `global/config/models.env`, where the aliases below are defined).

Copied verbatim from V1 `SKILL.md` (version 1.4.0, sections 3 and 4) when V2 archived it (2026-12-12). Where this text conflicts with V2 (for example "go" gates, "Standing Rule #11", direct edits), V2 wins. The full V1 file is in git history: `git show f0d6e8f:.orig-SKILL.md`.

---

## 3. Pipeline

∥ = parallel. Every swarm is a base pair plus an optional third worker. The runtime's max-workers setting (runtime config, e.g. models.env for Orca) decides how many workers run; default is 2 when unset. Dev step 1 is a pair with fixed roles (code vs tests) and UI step 6 uses a single base worker by default (optional second worker `agy` on complex screens), not a base-plus-third swarm.

Artifacts: Product → PRD.md · UX → ux-synthesis.md · UI → tokens.json + screens · Dev → code + review.md.

**Standing override (Ivan, updated 2026-11-29), read before the tables below:**
- Until `codex` resets (~2026-12-15 15:24):
  - Non-PII / redacted `codex` steps (`Product #4` PRD merge, `Dev #3` review) use `agy-neon` (`gemini-4-neon-high`).
  - `Path B` / `fix` on unredacted PRD/UX docs use `luna-oc`. Log: `fallback: <alias> (standing, codex quota)`. No park, no ask. After the reset, try `codex` first again (and split Product #4 / Dev #3 with `agy-neon`) and tell Ivan it is back.

### Product (critical) → PRD.md
| # | Role                                           | Primary                                    | Fallback list               |
|---|------------------------------------------------|--------------------------------------------|-----------------------------|
| 1 | Swarm ∥: problem hypotheses, users, risks      | ds-flash + luna-oc, third glm-flash        | agy → agy-sonnet            |
| 2 | Draft framing from swarm output                | ds-flash (or codex when reset)             | agy → agy-sonnet → claude   |
| 3 | Critique ∥                                     | ds-flash + glm-flash                       | agy → agy-sonnet            |
| 4 | Merge: brief, scope, PRD, acceptance criteria  | agy-neon (or codex when reset)             | agy-sonnet → claude |
| 5 | Review                                         | agy-sonnet                                 | claude (ask user if #4 used agy-sonnet/claude) |
| 6 | Polish ★                                       | agy-opus                                   | claude-opus → ask user      |
| 7 | Approve                                        | user                                       |                             |

#### Product rules
- Critique steps: run `critique <file> --task <task-id>`, then revise using `docs/product/critiques/`.
- Fix small factual typos in docs yourself (a wrong date, name, number, link or spelling; Standing Rule #11 exception); put product decisions under "Open decisions" with options.

### UX (high; Big tasks = critical) → ux-synthesis.md
Small tasks: agy-sonnet (fallback claude) does it in one pass → user approves.
| # | Role                                                            | Primary                                                                 | Fallback list                                              |
|---|-----------------------------------------------------------------|-------------------------------------------------------------------------|------------------------------------------------------------|
| 1 | Discover + Define research: desk research and competitors, public sources, every claim has a URL (only if gaps) | Small: agy-med / agy (App/Orca) · Big: agy-neon (App/Orca) + claude --web --redacted ∥ | claude --web --redacted (Sonnet); if claude --web --redacted fails: ask |
| 2 | Swarm ∥: extract candidate insights, split by source            | ds-flash + luna-oc, third glm-flash                                     | agy-sonnet → claude                                        |
| 3 | Draft Discover + Define: research synthesis, users & journeys, problem statements + HMWs, competitive analysis + gaps, opportunity ranking, positioning input (with IDs; read originals) | agy-sonnet                                                              | claude                                                      |
| 4 | Critique ∥                                                      | ds-flash + glm-flash                                                    | luna-oc                                                    |
| 5 | Merge Define: final problems/HMWs, opportunity ranking (cite finding IDs) | agy | agy-sonnet → claude |
| 5b | Develop + Deliver: solution exploration, intervention concepts, product logic + assumption register, IA + screen list, user flows with real copy, validation findings, solution prioritization (cite finding/HMW IDs) | agy-neon | agy-sonnet → claude |
| 6 | Polish ★ (Big only)                                             | agy-opus                                                                | claude-opus → ask user                                     |
| 7 | Approve                                                         | user                                                                    |                                                            |

#### UX rules
- Phases and outputs follow `ux.md` (Discover → Define → Develop → Deliver); each output section in `ux-synthesis.md` names its Notion page. Concept and usability tests are run by the user with real users; test builds go through the Dev pipeline; their results re-enter at Step 5b (`references/re-entry-maps.md`). The PRD itself is the Product pipeline.
- Propose a task size (small, normal, big research) at the start and wait for user OK.
- Run the two critics §3 UX assigns with `critique <draft> --role ux --task <id>` (runs them in parallel and logs the verdicts Standing Rule #12 counts; add `--prev <critique>` on a re-review), then revise. Never run UX critics as plain `delegate` calls: those skip the verdict and the round limit. Send disputed claims to a worker to verify (Standing Rule #11: never verify yourself).
- Desk research (the research step in §3 UX): `agy` / `agy-neon` desk research runs in the Antigravity app or Orca chat (if it fails, fall back to `delegate` `claude --web --redacted`, or ask the user to run Claude deep research and wait for the file); the bot delegates `claude --web --redacted` via `delegate` on Big tasks.
- Fix small factual typos in docs yourself (a wrong date, name, number, link or spelling; Standing Rule #11 exception); put product questions under "Open decisions" with options.

### UI → tokens.json + screens
| # | Role                                                           | Case     | Primary                                         | Fallback list |
|---|----------------------------------------------------------------|----------|-------------------------------------------------|---------------|
| 1 | Moodboards (optional Antigravity/Orca helper: agy / agy-neon + image-generator) |          | user                                            |               |
| 2 | 2–3 visual directions → user picks                             | High     | agy-sonnet                                      | claude                |
| 3 | Design system draft                                            | Critical | agy-sonnet                                      | claude                |
| 4 | Design system polish ★ + lint script                           | Critical | agy-opus                                        | claude-opus → ask user |
| 5 | Pilot screen → user approves                                   | High     | agy-sonnet                                      | claude                |
| 6 | Swarm ∥: remaining screens, by screen                          | Medium   | luna-oc (single base worker by default; optional second worker agy on complex screens) | agy-sonnet → claude |
| 7 | Design QA                                                      |          | user                                            |               |

#### UI rules
- The tokens must include the font source (provider and link), so every screen loads the same fonts.
- Never state a contrast ratio without computing it. Estimates are not allowed; run a script and record the number.
- The screens step gets only: tokens, spec, the approved pilot screen, and the screen brief. Build one screen at a time until the user has checked the first one against the pilot.
- If a screen drifts from the pilot, the user will name the difference; fix it. If a screen keeps failing, escalate per Standing Rule #11; ask only if it is a UX choice or no allowed model remains. Do not rebuild it yourself.
- No model critique for UI. Do not use the `critique` command. The user reviews the design and does Design QA. Talking a design through is not a review step; do not log it as one.

### Dev → code + review.md
Small new features: glm-flash builds + Step 2 build/test fix loop (fallback agy-med → agy-sonnet → claude) → user approves. Bugs and tweaks on existing code never route here: §8 Bug triage decides the model.
| # | Role                                         | Case     | Primary                                    | Fallback list                 |
|---|----------------------------------------------|----------|--------------------------------------------|-------------------------------|
| 1 | Swarm ∥: code / tests, per feature           | Medium   | ds-flash (code) + glm-flash (tests)        | agy → agy-sonnet → claude     |
| 2 | Build/test fix loop, max 3 rounds (failures during a build only; bugs → §8) | Medium   | glm-flash                                  | agy-med → agy-sonnet → claude |
| 3 | Review: security + PRD acceptance criteria   | High     | agy-neon (split with codex when reset)     | agy-sonnet → claude |
| 4 | Hard bugs / still failing after 3 rounds ★   | Critical | agy-opus                                   | claude-opus → ask user        |
| 5 | Approve                                      |          | user                                       |                               |

#### Dev rules
- New builds: build → review → build and tests until green → final polish → tests again. Bug fixes and tweaks: §8 'Bug triage' only (no polish step unless Critical ★).
- Review: run `critique <changed file or diff> --task <task-id>` with the reviewer §3 Dev assigns.
- Failing tests: delegate to the model §3 Dev assigns for the fix loop (`delegate <alias> "Fix: <failure>" --in <log> --out docs/dev/<task-id>-fix.md --task <task-id> --edit --fallback "<§3 fallback list>"`; for UI bug fixes, use §8 UI bug triage rules instead; `claude` is the last fallback and the switch is reported in one line).
- Final polish and hard bugs (★ step): `delegate <alias per §3 Dev> "<polish/bug>" --out docs/dev/<task-id>-polish.md --task <task-id> --edit --star`, then run build and tests again. Log build/test commands and results.

Bots: run CLI workers (`codex`, `claude`, `agy`, `agy-neon`, `agy-sonnet`, `agy-opus`) through `delegate`, passing this step's §3 fallback list verbatim as `--fallback "<space-separated aliases only>"` (no `→`, notes, or flags; never reordered or invented); `--star` for ★ steps. Note: `delegate --web` supports `claude` / `claude-opus` only (do not pass non-`claude` aliases to `--fallback` on `--web` calls; `claude --web` has no non-`claude` CLI fallback — ask), so UX Step 1 `agy` / `agy-neon` desk research runs in the Antigravity app / Orca chat.

## 4. Fallbacks: automatic after "go"; ask only for the Standing Rule #11 exceptions

**Default after "go":** take the recommended model — the first in the step's fallback list that hasn't failed and didn't write the work being checked — and report the switch in one line (Standing Rule #11). Ask only for Critical ★, deleting data, merges, UX choices, or when no allowed model remains.

**Exception: the runner was given the step's §3 `--fallback` list.** It may then switch without asking, by failure class:
- Quota or usage limit: save a "blocked until" note per pool (parsed reset time, else 6 hours) and use the next model in the list; when that time passes, try the original again and clear the note. Antigravity has two pools: `agy-gemini` (`agy`, `agy-med`, `agy-neon`) and `agy-claude` (`agy-sonnet`, `agy-opus`).
- Temporary error (timeout, overload, 5xx): retry once, then use the next model for that call only.
- Guards, never violated: ★ steps never drop below Opus (`agy-opus`, `claude-opus`); if no allowed model remains in the list, ask.
- Every switch, in either direction, is logged in the task log and reported; no asking.

**`--fallback` validation:** `agy-neon` is **read-only**; the runner rejects it on any `--edit` step (`error: agy-neon can only run read-only steps here`). Never put `agy-neon` in the fallback list of a fix/build call; use `agy-med → agy-sonnet` (or `agy-sonnet` alone). Piped through `tail`, a rejected-fallback line still exits 0: never read the exit code as proof the step ran; check the task log.

**When you ask:**
- Recommended option = the first model in the step's fallback list that hasn't failed and didn't write the work being checked.
- Several models fail in the same parallel group: take the recommended option for the group and say so in one line. Phases run sequentially, so decisions are never collected across the whole pipeline.
- A swarm worker fails: continue with fewer workers and say so in one line; ask only per the Standing Rule #11 exceptions.
- One critic of a critique pair fails: rerun once with the next reviewer and say so in one line; ask only if none remains. Never silently continue with a single critic.
- "!" after a choice (e.g. "1!") = use it for the rest of this run for that model and step. Don't ask again.
- The user can type any model (option 5). No model is "down" by rule: the user decides.
- Claude's limit hit: on a non-★ `claude` step use the next allowed model in the fallback list and say so in one line; on a ★ (`claude-opus`) step use `agy-opus` or wait for reset. If no allowed model remains, ask.

Prompt format (always the same):

```
[Parked · <Phase> · <Feature/Task> · Step <#>: <role> · <round if loop>]
<model> failed (<reason>, resets ~<time if known>) · inputs <unchanged | CHANGED>
Recommended: <model>
1) <recommended>  2) <next option>  3) wait for <model> reset  4) skip  5) type a model
Add "!" to use this for the rest of the run
```

- Inputs changed: option 1 becomes "rerun from start".
- Option 3 shows the reset time when known; if it is more than 30 minutes away, the recommendation flips to the next fallback candidate and "wait" stays option 3. Unknown: `wait for reset (time unknown)`.
- "Skip" on a worker: the swarm continues with fewer workers. On a solo step: the step waits.

