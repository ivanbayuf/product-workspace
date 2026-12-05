---
name: multi-model-pipeline
description: "Run the multi-model Product → UX → UI → Dev pipeline."
version: 1.4.0
author: Ivan Bayu
license: MIT
metadata:
  hermes:
    tags: [pipeline, orchestration, multi-model]
    category: pipeline-roles
---

# Multi-model pipeline operating rules

## When to Use

Load whenever the user asks to run a project through the multi-model pipeline, or any Product/UX/UI/Dev phase step within it.

Orchestrator runs every project through four phases in order: Product → UX → UI → Dev. The user approves the end of every phase. Model fallbacks follow §4: after "go" take the recommended option, report every switch in one line, and ask only for the Standing Rule #11 exceptions.

## Quick map (orchestrators read this first)

- Your job: Standing Rule #11 (§6): pre-flight (≤8 lines; every build/fix/change waits for "go"; lookups don't), delegate, report, stop.
- Who runs each step: §3 tables. Bugs and tweaks on existing files: §8 Bug triage (the tier picks the model).
- Until ~2026-12-15 `codex` is out of quota: see the standing override at the top of §3.
- When a model fails: §4 (take the recommended option; ask only per Standing Rule #11). Data rule: raw research to paid models only (all §1 models are paid).
- `--redacted` is only needed with `--web` (desk research on Product/UX); every model is paid.
- Read only when needed: `references/bug-fix-pipeline.md` (fix stages) · `references/invoking-workers.md` (worker CLIs) · `references/run-log.md` (`.pipeline/` formats, staleness) · `references/re-entry-maps.md` (where to re-enter) · `references/path-b.md` (contributor branches) · `references/dry-run-procedure.md` (dry runs) · `references/maintenance.md` (before editing this skill).

## 1. Models

| Alias       | Model                                       | Plan          | Effort  | Tier            |
|-------------|---------------------------------------------|---------------|---------|-----------------|
| ds-flash    | DeepSeek V4.1 Flash (`deepseek-v4.1-flash`) | OpenCode Go   | Default | Cheap           |
| glm-flash   | GLM-5.3-Flash (`glm-5.3-flash`)             | OpenCode Go   | Default | Cheap           |
| luna-oc     | GPT-6 Luna via OpenCode (`gpt-6-luna`)      | OpenCode Go   | Default | Cheap / Raw     |
| agy-med     | Gemini 4 Hydrogen (`gemini-4-hydrogen-medium`) | Google AI Pro | Medium  | Medium UI / light research |
| agy         | Gemini 4 Hydrogen (`gemini-4-hydrogen-high`) | Google AI Pro | High    | Medium          |
| agy-neon    | Gemini 4 Neon (`gemini-4-neon-high`)        | Google AI Pro | High    | Medium+         |
| agy-sonnet  | Claude Sonnet 5.5 (`claude-sonnet-5-5-medium`) | Google AI Pro | Medium  | High            |
| agy-opus    | Claude Opus 5.5 (`claude-opus-5-5-medium`)  | Google AI Pro | Medium  | Highest         |
| codex       | GPT-6 Luna via Codex                        | ChatGPT Go    | Default | Medium          |
| claude      | Claude Sonnet (`sonnet`)                    | Claude Pro    | Normal  | High            |
| claude-opus | Claude Opus (`opus`)                        | Claude Pro    | Normal  | Highest         |

Within a tier, prefer best Value Score (`Task Performance / Total Cost`) first:
- Cheap: `ds-flash`, `glm-flash` (coding/tests/critiques); `luna-oc` (fast extraction & raw-data swarms/merges)
- Medium: `agy` (`gemini-4-hydrogen-high`, execution/UX #5) → `agy-neon` (`gemini-4-neon-high`, PRD merge & Dev review) → `codex` (when in quota)
- High: `agy-sonnet` (Antigravity Claude pool first) → `claude` (Claude Pro fallback)
- Highest (★ only): `agy-opus` → `claude-opus`

Every model above is paid. Do not add a free model without updating the Data rule.

## 2. Case priority

★ = highest-quality bar in the pipeline; do not skimp here.

- Medium case: uses Cheap (`ds-flash` / `glm-flash` / `luna-oc`) or Medium (`agy-med` / `agy` / `agy-neon` / `codex`) models
- High case: stops at High (`agy-sonnet` / `claude`)
- Critical case (★): ends with `agy-opus` / `claude-opus`. Opus (`agy-opus`, `claude-opus`) runs ONLY on ★ steps.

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

## 5. Parking and resume

A parked step saves:
- Original inputs + a fingerprint (hash) of each input file
- Partial outputs (the workers that finished before the park, e.g. the 1 finished worker of a swarm parked at 1-of-2)
- For Dev: branch + commit, and round count for fix loops
- The prompt that triggered the ask
- Decisions so far this run (models that ran, "!" choices)

Rules:
- Only the parked step waits. Independent work continues (e.g. other features).
- Resume uses the same prompt format. No separate interactive mode.
- On resume, compare input fingerprints. If any changed, warn and offer rerun.
- Never rerun from scratch silently.

## 6. Standing rules

1. Fallbacks go to the same tier first, then up. Never down, unless the user chooses it.
2. A critic or fallback never checks work it wrote. The author check compares model families, so `agy-sonnet` and `claude` count as the same family (skip both if either wrote the work being checked).
3. The model after a swarm checks the original evidence, not just the swarm's output.
4. Opus (`agy-opus`, `claude-opus`) runs only on ★ steps, and `agy-opus` may `--edit` only on ★ steps. `agy-sonnet` may `--edit`.
5. Raw interviews go to paid models (`claude`, `claude-opus`, `codex`, `luna-oc`, `ds-flash`, `glm-flash`, and all `agy*` models) only. Every model in §1 is paid.
6. Tests change only with reviewer approval (`codex` or `agy-neon`) in Dev step 3.
7. Claude runs at normal effort, never max. The log records the model that actually ran.
8. In UI Design QA, remind the user to check the first 2–3 screens closely against the pilot.
9. Code changes are made only by the model assigned to the step. A bot that is not the assigned model never edits source files itself.
10. Repo binding (`repo-guard`):
   - Before any git action (commit, branch, push, PR), run `repo-guard check`; `delegate` covers `--edit`.
   - `delegate` enforces `repo-guard check` on every `--edit` step: exit 2 (nothing bound, pending, or ambiguous) becomes exit 9 with a one-sentence message and the exact `repo-guard bind --profile <p> --project <slug> --repo <url> --workdir <path>` command (no model runs); exits 3/4/5 (wrong origin, duplicate clone, wrong toplevel) pass through; `--no-guard` bypasses it deliberately and prints the bypass.
   - Never edit, commit or push on a non-zero exit. If `repo-guard` reports nothing bound, ask once: "Paste the repo link, or say 'no repo'." The user creates the repo; bots never create one. On a link and the user's yes, clone it to `~/code/<repo>` if missing, then run `repo-guard bind --project <repo> --repo <link> --workdir ~/code/<repo> --set-active`; non-repo work (reading, research, planning, Product framing) continues normally.
   - In an Orca terminal (`ORCA_AGENT_SESSION_ID` set), the Orca project and worktree are the binding, so `repo-guard` is skipped and `delegate` prints a one-line note.
11. Orchestrator scope (Orca and Hermes orchestrators, and any bot handing a step to a worker): the single canonical "Orchestrator scope:" line in `global/standards/app-AGENTS.md` (no copy here, so it cannot drift); the bullets below add details.
   - Pre-flight (≤8 lines total): post a one-line restatement and one triage line per item; post the note to the user only for builds and Medium+ (goal, what differs from the user's message, and done-when); Minor workers still get the full note. Never repeat the user's message; no extra sections (gates, plans, risks); a blocker is one line. Every build, fix or change waits for "go" after the pre-flight — that is the user's feedback point. Lookups start in the same turn; a message that already says go ("go", "just do it") is approval. Also wait for "go" before deleting data, uninstalling, restarting a gateway, or pushing or merging (merges to `main` still require approval). If unclear, ask in one line; fold feedback into the note.
   - After "go", never ask pipeline questions. Take the recommended option yourself and say so in one line: a review that did not run → rerun once with the next reviewer; Minor `glm-flash` fails twice → `agy-med`; round limit → escalate one tier. Ask only for Critical ★, deleting data, merges, or UX choices (or when no allowed model remains).
   - An explicit "go", push, merge or delegate instruction is approval for that action. Check the real capability (command, guard, connector) before saying something is impossible. The "never push unless asked" rule already carries the approval: do not answer "I cannot" when the user just asked and the path exists; report the guard's actual message instead if it blocks.
   - Framing may use at most one search to locate the file.
   - Worker note: goal, symptom, expected behavior, file and line, the exact change and the check command — each only if the user or a worker report already gives it; constraints; done-when. For research: the question and scope, never the expected answer. Always add: "Reproduce first. After the fix, rerun the same repro and paste its output. With no repro command, write `not verified: <why>`." For new or changed code, the worker also runs the tests from the repo root and one bad-input case, and pastes both outputs.
   - Fixes: run fix, diff and review in ONE shell call (§8 Bug triage, Review).
   - Narrow exception (Product/UX docs only): the orchestrator may fix small factual typos itself (a wrong date, name, number, link or spelling; app-repo Product/UX fixes sync to Notion on "push" per `app-AGENTS.md`). Never substance, decisions, scope or code; log the fix in the task log.
   - Report: the `Step · Model` line plus at most 5 lines: what ran, model, files changed, repro result, review verdict. A failed review follows Standing Rule #12. Then stop.
12. Review rounds (every role: Product, UX, UI fixes, Dev; enforced by `critique` + `delegate`):
   - Every critique labels each issue `[BLOCKING]` or `[FOLLOW-UP]` and ends with `VERDICT: pass|fail`; only `[BLOCKING]` issues fail it. Follow-ups never start a new round: add each to the to-do list (`todo.py`, tagged `[<task-id>] follow-up:`).
   - Round 1 fails → round 2 runs on the same model WITHOUT asking (exception to "wait for go"), fixing only the `[BLOCKING]` issues; its review uses `critique <round diff or new draft> --prev <round-1 critique>` (checks only those issues plus anything the change breaks).
   - 2 failed rounds in a row on the same model → `delegate` refuses a third (exit 10, `ROUND LIMIT`). Escalate one tier automatically and say so in one line (Standing Rule #11); ask only for Critical ★. Escalating to another model starts a new count; a pass resets it. `--force-round` only when the user says so.
   - The user alone decides merges, Notion/publication and scope cuts; escalation follows Standing Rule #11.

## Data rule

Raw research (interviews, participant details) goes only to paid models: `claude`, `claude-opus`, `codex`, `luna-oc`, `ds-flash`, `glm-flash`, and all `agy*` models (`agy`, `agy-med`, `agy-neon`, `agy-sonnet`, `agy-opus`). Every model in §1 is paid; no free model may be added without changing this rule.

## Across roles

- Same feature: Product → UX → UI → Dev, in order (each needs the previous approval).
- Parallel: independent work (Dev setup during Product, design system during UX research, different features, different projects).

## 7. Run log

Implementation: `~/code/product-workspace/global/skills/multi-model-pipeline/pipeline-log.py` (`global/skills/multi-model-pipeline/pipeline-log.py` inside `product-workspace`; see `references/invoking-workers.md` for how to call worker CLIs and pass JSON args to it).

All pipeline state lives in .pipeline/ in the project repo. It is the only source of truth for status, back, staleness and resume.

**Scope:** `pipeline-log.py`, `state.json` and `runs.jsonl` track full phase runs (the §3 tables) and fixes that change an approved artifact other items depend on (`tokens.json`, `PRD.md`, `ux-synthesis.md`), so staleness still works. Every other bug fix, `fix <file>` and routine edit logs only to `docs/logs/<task-id>.md` (written by `delegate`). Tracked or not, every worker code edit also keeps its review diff `.pipeline/pending/<run_id>.diff` (Rules below).

File formats (`state.json`, `runs.jsonl`, `parked/`), how staleness is computed, and the `pipeline-log.py` technical rules: `references/run-log.md` (read it before running or changing `pipeline-log.py` by hand).

Rules:
- Workers edit the working tree directly (`--edit`). Before asking for approval, save the
  change as .pipeline/pending/<run_id>.diff: a RECORD for review (critique's input), never applied
  and not sha256-checked on ship.
- On the user's "ship": deploy if the project
  deploys, commit on the fix branch, update state. No `git apply`, no re-verify, no re-reading:
  these are plain commands, not checks (Standing Rule #11).
- Review findings (`VERDICT: fail`) are never applied by the orchestrator: a fix is a NEW worker run.
  Round 2 on the same model runs without asking; after that, escalate one tier per Standing Rule #12.
- A dry run is observation only: change no file (including pipeline-log.py and SKILL.md)
  until the run is finished and summarised. If something blocks the run, stop and ask me.
- Never log an output that was not produced, even in a simulation: outputs [] and output_hash null.
- Every in-scope step (see Scope above) uses `~/code/product-workspace/global/skills/multi-model-pipeline/pipeline-log.py` (`global/skills/multi-model-pipeline/pipeline-log.py` inside `product-workspace`; subcommands: append-run, set-state, park, resume, status). Never write state.json or runs.jsonl by hand.

## 8. Control mode: manual, non-linear

The pipeline tables above are the default order for NEW work only. The pipeline never runs on its own. The user can run, rerun or go back to any step at any time.

### Behaviour
- After EVERY step: stop, show a short result summary + output file, suggest the next step, wait. A bug-fix batch under `Bug triage` counts as one step: its tiers run back to back and it stops once, after the batch is verified (★ and Full Dev pipeline items still stop at their own gates).
- Never run the next step without a command from the user.
- Every step reads its inputs from files and writes its output to a file.
- Record input fingerprints and refs for every run (section 7).

### Run types
- Full: steps 1→N of a phase (new work).
- Touch-up: the user found one thing. Run only the step that owns it, then PROPOSE the downstream steps that use its output. Do not run them until the user says so.
- Rework: the user rejects at an approval. Re-enter at the step that produced the rejected artifact and propose the steps after it.
Each touch-up or rework is its own logged run.

### Commands
- status: all steps per phase: done / stale / parked / not run, last model, last run.
- run <phase> <step>: run that single step, then stop.
- run <phase> from <step>: run to the end of the phase; stop only at approvals and fallbacks.
- back <phase> <step> "note": rerun that step with the note added to its input, list the dependent steps that are now stale.
- fix <file> "change": targeted fix outside the pipeline.
  Model: bugs and tweaks on existing UI or code → `Bug triage` below (the tier picks the model) · brand-new feature or new UI screen only → ds-flash · PRD / UX docs → codex (see §3 standing override while out; app-repo Product/UX fixes sync to Notion on "push" per `app-AGENTS.md`) · token values → agy-sonnet (fallback claude). Never use ds-flash for fixes on existing files.
  Change only what was asked. Show the diff. User approves or rejects.
- next: run the suggested next step.

When the user describes a problem without a command, use the re-entry maps to propose an entry point:

```
[Re-entry] <what was found>
Proposed: <phase> step <#> (<model>) → then <steps / items>
1) proposed   2) <alternative entry>   3) fix only, no reruns   4) type a step
```

**Bug routing — one rule.** The phase in state.json decides only WHO owns a defect (UI phase → UI bot, coding phase → Dev bot; no phase → UI for visual, Dev for behaviour). The `Bug triage` tier below ALWAYS decides the model, for every defect or tweak on an existing file, in every phase. §3 tables (Dev Step 2 fix loop, UI Step 6, "Small tasks") never pick a bug's model, and user or profile preferences (e.g. "uses Codex") never pick a tier.

**`product-workspace` routing:** changes to `product-workspace` itself follow the tiers and stages below.
- Tier mapping for `product-workspace`:
  - `Minor (glm-flash)`: 1–2 isolated wording/config spots with no behavior change.
  - `Medium (agy-med, fallback agy-sonnet)`: multi-file rule/doc edits, or any change to `global/bots/`, `global/bin/`, or `global/scripts/`.
  - `High`: brand-new scripts/tools → `Dev Step 1→3` (review `agy-neon`); cross-file behavior changes or `Medium` still failing on existing files → `agy` (fallback `agy-sonnet`, review `agy-sonnet` — if blocked, `claude` reviews; if a Claude model (`agy-sonnet` or `claude`) authored it, `agy-neon` reviews instead; park & ask only when none can run; never `Dev Step 1` / `ds-flash`).
  - `Critical ★ (agy-opus)`: structural/safety rules or hard failures after `High`.
Product-workspace changes follow the same stages as bug fixes (`references/bug-fix-pipeline.md`): triage → one worker run that edits and verifies (including tests it breaks) → one read-only review → report. Every tier gets a review. This includes new scripts and tools: never the §3 Dev build swarm (separate code and test workers) or a spec file.

### Bug triage: Minor vs. Medium vs. High vs. Critical ★
Standing Rule #9 applies to every bug: the orchestrator never edits source files itself, even for a 1-line fix. Every fix routes through `delegate`. **`ds-flash` is ONLY for building brand-new features or screens (Step 1 / initial Step 6): never delegate fixes or tweaks on existing files to `ds-flash`, and never route UI fixes through §3 Step 6.**

- Triage **per item**: never count a multi-item list as one `>3`-component High ticket, and never blanket-promote Minor items.
- Mixed tiers in one message: split by item **automatically** (never ask "want that split?"). Run **Minor** first (`glm-flash`), then **Medium** (`agy-med --fallback "agy-sonnet"`), sequentially on the same file. Never run two writers on the same file in parallel.
- Items of the **same tier** on the same file go in **one** `delegate` call (one cold start); different tiers stay separate calls.
- Whenever a fix must choose between two valid behaviors, escalate to UX/user first instead of guessing.

| Tier | Objective Scope & Examples | Model & Escalation |
|---|---|---|
| **Minor** | **All true:** 1–2 isolated static CSS/markup/copy spots (`color`, `background`, `padding`, `width/height`, `crop`, `z-index`, static text) **or** 1-spot plain JS bug · exact line/cause known · repro `<1 min` · uses existing tokens/pattern · no animations, no audio/3D/auth/data, no UX choice & safe 1-line revert | **`glm-flash` only** (max 2 passes; no `ds-flash`). If it fails 2 passes or hits quota → move to `agy-med` and say so in one line (Standing Rule #11). |
| **Medium** | **Any of (and nothing from High/★):** UI animations/transitions/timing curves · visual handoff states (`hover`, `pressed`, `disabled`, `loading`, `empty`, `dark mode`, `375px` mobile) · 2–3 UI components/files or 1 shared component · deterministic repro matching the pilot | **`agy-med` (`gemini-4-hydrogen-medium`)** with `--fallback "agy-sonnet"` (`agy-sonnet` with `--fallback "claude"` directly only for `tokens.json` value edits). If `agy-med` completes and still misses → escalate to **High (`agy`)** and say so in one line; then `claude` Sonnet (say so in one line). |
| **High** | **UI High:** single item `>3` UI components/files, pilot/visual direction flaw, or still broken after Medium (`agy-med`)<br>**Dev Major:** cross-layer, 3D, audio, auth, user data, API, intermittent, or device-only bug (e.g. iOS Safari) | **UI High:** **`agy`** (`gemini-4-hydrogen-high`; fallback **`agy-sonnet`**, then **`claude`** Sonnet (say so in one line)).<br>**Dev Major:** brand-new scripts/tools → **Full Dev pipeline** (`Step 1→3`, review `agy-neon`); existing files → **`agy`** (fallback **`agy-sonnet`**, then **`claude`** Sonnet (say so in one line); review **`agy-sonnet`** — if blocked, `claude` reviews; if a Claude model (`agy-sonnet` or `claude`) authored the fix, `agy-neon` reviews instead; ask only when none can run; never `Dev Step 1` / `ds-flash`).<br>*(UX choice → UX Step 5b; `tokens.json` values → `agy-sonnet` → `claude`.)* |
| **Critical ★** | `tokens.json` structure (`UI #4 ★`) **or** hard bugs still failing after High / 3 Dev rounds (`Dev #4 ★`) | **`agy-opus` ★** (fallback **`claude-opus`**) — always ask first; never auto-triggered or auto-dropped below Opus. |

UI bug fixes use the fallback rules in this table, **never** UI Step 6's `agy → claude` auto-fallback.

Stages for every fix (route check → triage → delegate → worker reproduces, fixes, verifies → read-only review → report, log, stop): `references/bug-fix-pipeline.md`. This table decides the tier and the model; that file decides the stages.

**Verification — by the worker, never the orchestrator (Standing Rule #11).** The worker reproduces before fixing, reruns the same repro after, and pastes the output:
- Minor: read the code path; no browser, no screenshots.
- Medium or High: the project's E2E/probe command (text pass/fail). High/3D adds the one build it needs.
- Doc/rule-only edits: paste `git diff --stat` (only target files changed) plus a `grep` check or quoted lines showing the new rule text, with no duplicate copies.
- `global/bin/` changes: matching tests in `global/bin/tests/` (`bash global/bin/tests/test-*.sh` / `python3 -m pytest global/bin/tests/`).
- `global/scripts/` changes: `python3 -m unittest` / `pytest` on matching `global/scripts/test_*.py`.
- `global/bots/` changes: `python3 global/scripts/soulgen.py --out-dir /tmp/soulgen-check` and `python3 -m unittest global/scripts/test_soulgen.py` (never overwrite live `~/.orca/bots` or `~/.hermes` from a worktree).
- No repro command (and only then): the worker writes `not verified: <why>`, never a bare pass.
- Interactive browser sessions or screenshots only when the user asks for visual QA, or the scripted check fails and its output does not show why.

**Review — a separate read-only worker on every fix, Minor included.** Minor: `ds-flash` (fastest; different family from `glm-flash`; read-only, so it never fixes). Medium and above: the reviewers in `references/bug-fix-pipeline.md` Stage 5. The orchestrator runs fix, diff and review in one shell call (the diff is the §7 review record: kept, never applied, no sha256 check on ship), e.g.:
`delegate glm-flash "<note>" --out <summary> --task <id> --edit && mkdir -p .pipeline/pending && git add -N . && git diff > .pipeline/pending/<run>.diff && critique .pipeline/pending/<run>.diff --only ds-flash --role dev --task <id>`
The reviewer fails any pass without pasted verification output (runtime repro, test output, or the doc-edit `git diff --stat` + `grep` check per §8 Verification). Findings are never auto-applied; rounds follow Standing Rule #12 (round 2 automatic; then escalate one tier and say so in one line).

Before delegating (Standing Rule #11): post the one-line restatement and one triage line per item; every build/fix/change waits for "go" (lookups don't); Minor workers still get the full note. Unsure between Minor and Medium: pick Medium. Escalate only when a single item expands past its tier criteria. Fill `cause:` only when the report states it; otherwise the worker finds it:
- `[<Role> / minor (glm-flash)] — <1–2 spots in file>, cause: <line/value or "worker finds">, revert: 1 line`
- `[<Role> / medium (agy-med)] — <animation/state or 2–3 components>, cause: <module/state or "worker finds">`
- `[<Role> / high | critical ★] — <reason>, route: <agy | Dev Step 1→3 | agy-opus ★>`

### Re-entry maps

Moved verbatim to `references/re-entry-maps.md` (Product, UX, UI, Dev tables). Read it to pick the entry step.

### Scoping rule
- A change makes stale only what uses the changed part (computed as in section 7):
  token change → only screens that use that token (find by searching code for the token name; never guess) · PRD wording → nothing downstream · one UX finding → only flows and screens citing its ID · one feature → only that feature's tests and review.
- Upstream steps never reopen automatically. They reopen only when the user sends work back.
- Log every re-entry: entry step, reason, steps run, steps skipped, items now stale.

### Approval of touch-ups
- The user approves the DIFF only; the artifact stays approved.
- Exception: if the patch changes a critical artifact in substance (PRD decisions or scope, token structure), ask the user to re-approve the whole artifact.
- claude-opus never runs on a touch-up unless the map says ★ or the user asks.

Fallback approval, parking and resume (sections 4–5) apply to every command and re-entry.

## Path B: contributor branches (muse/*, claude/*)

Moved verbatim to `references/path-b.md`. Read it only when integrating a contributor branch.

## Dry runs (observation-only)

When the user declares a dry run as observation-only:
- Record every mismatch as one line in `.pipeline/observations.jsonl`: `{expected, happened, classification}` — classification is `code bug in pipeline-log.py`, `skill-following issue`, or `to classify after run`. Do NOT patch code or SKILL.md mid-run, even when the bug is obvious; fixing during the run destroys the evidence the user asked for.
- After the run, split findings into code bugs and skill-following issues, get approval, then fix (code via the Dev pipeline; skill issues as PROPOSED SKILL.md wording — never edit SKILL.md without approval) and rerun the full dry run from scratch.
- Fix the pipeline-log script in place when it is wrong: replace the misleading function, do not append an 'UPDATE:' note.
- Follow `references/dry-run-procedure.md` for the concrete end-to-end procedure (fresh folder setup, seeded failing feature, per-step observation lines, final split + summary).

## Maintenance

Moved verbatim to `references/maintenance.md`. Read it before editing SKILL.md or any file in this skill.
