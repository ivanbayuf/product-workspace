---
name: multi-model-pipeline
description: "Run the multi-model Product → UX → UI → Dev pipeline."
version: 1.3.1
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

Orchestrator runs every project through four phases in order: Product → UX → UI → Dev. The user approves the end of every phase and every model fallback.

## 1. Models

| Alias       | Model                                       | Plan          | Effort  | Tier            |
|-------------|---------------------------------------------|---------------|---------|-----------------|
| ds-flash    | DeepSeek V4.1 Flash (`deepseek-v4.1-flash`) | OpenCode Go   | Default | Cheap           |
| glm-flash   | GLM-5.3-Flash (`glm-5.3-flash`)             | OpenCode Go   | Default | Cheap           |
| luna-oc     | GPT-6 Luna via OpenCode (`gpt-6-luna`)      | OpenCode Go   | Default | Cheap / Raw     |
| agnes       | Agnes (`agnes-3.0-flash`)                   | Free          | Default | Cheap (backup)  |
| nemotron    | Nemotron (`nemotron-3-ultra-550b-a55b`)     | Free          | Default | Cheap (backup)  |
| agy-med     | Gemini 4 Hydrogen (`gemini-4-hydrogen-medium`) | Google AI Pro | Medium  | Medium UI / light research |
| agy         | Gemini 4 Hydrogen (`gemini-4-hydrogen-high`) | Google AI Pro | High    | Medium          |
| agy-neon    | Gemini 4 Neon (`gemini-4-neon-high`)        | Google AI Pro | High    | Medium+         |
| agy-carbon  | Gemini 4 Carbon (`gemini-4-carbon-high`)    | Google AI Pro | High    | High (escalation) |
| agy-sonnet  | Claude Sonnet 5.5 (`claude-sonnet-5-5-medium`) | Google AI Pro | Medium  | High            |
| agy-opus    | Claude Opus 5.5 (`claude-opus-5-5-medium`)  | Google AI Pro | Medium  | Highest         |
| codex       | GPT-6 Luna via Codex                        | ChatGPT Go    | Default | Medium          |
| claude      | Claude Sonnet (`sonnet`)                    | Claude Pro    | Normal  | High            |
| claude-opus | Claude Opus (`opus`)                        | Claude Pro    | Normal  | Highest         |

Within a tier, prefer best Value Score (`Task Performance / Total Cost`) first:
- Cheap: `ds-flash`, `glm-flash` (coding/tests/critiques); `luna-oc` (fast extraction & raw-data swarms/merges); `agnes`, `nemotron` (manual last-resort backup only)
- Medium: `agy` (`gemini-4-hydrogen-high`, execution/UX #5) → `agy-neon` (`gemini-4-neon-high`, PRD merge & Dev review) → `codex` (when in quota)
- High: `agy-sonnet` (Antigravity Claude pool first) → `claude` (Claude Pro fallback), `agy-carbon` (`gemini-4-carbon-high`, escalation only)
- Highest (★ only): `agy-opus` → `claude-opus`

`agnes` and `nemotron` count as UNAVAILABLE unless the runtime config says the runtime has a call path for them. They appear as fallback candidates only on such runtimes. Availability is runtime config (e.g. `models.env` for Orca), never this spec: on a runtime without a call path, skip them in all fallback recommendations and never list them as an option.

## 2. Case priority

★ = highest-quality bar in the pipeline; do not skimp here.

- Medium case: stops at ds-flash / glm-flash
- High case: stops at agy, Luna or claude
- Critical case (★): ends with `agy-opus` / `claude-opus`. Opus (`agy-opus`, `claude-opus`) runs ONLY on ★ steps.

## 3. Pipeline

∥ = parallel. Every swarm is a base pair plus an optional third worker. The runtime's max-workers setting (runtime config, e.g. models.env for Orca) decides how many workers run; default is 2 when unset. Dev step 1 is a pair with fixed roles (code vs tests), not a base-plus-third swarm.

Artifacts: Product → PRD.md · UX → ux-synthesis.md · UI → tokens.json + screens · Dev → code + review.md.

### Product (critical) → PRD.md
| # | Role                                           | Primary                                    | Fallback list               |
|---|------------------------------------------------|--------------------------------------------|-----------------------------|
| 1 | Swarm ∥: problem hypotheses, users, risks      | ds-flash + luna-oc, third glm-flash        | agy-sonnet → agy            |
| 2 | Draft framing from swarm output                | ds-flash (or codex when reset)             | agy-sonnet → agy → claude   |
| 3 | Critique ∥                                     | ds-flash + glm-flash                       | agy-sonnet → agy            |
| 4 | Merge: brief, scope, PRD, acceptance criteria  | agy-neon (or codex when reset)             | agy-sonnet → agy-carbon → claude |
| 5 | Review                                         | agy-sonnet                                 | claude (ask user if #4 used agy-sonnet/claude) |
| 6 | Polish ★                                       | agy-opus                                   | claude-opus → ask user      |
| 7 | Approve                                        | user                                       |                             |

### UX (high; Big tasks = critical) → ux-synthesis.md
Small tasks: agy-sonnet (fallback claude) does it in one pass → user approves.
| # | Role                                                            | Primary                                                                 | Fallback list                                              |
|---|-----------------------------------------------------------------|-------------------------------------------------------------------------|------------------------------------------------------------|
| 1 | Research, public sources, every claim has a URL (only if gaps)  | Small: agy-med / agy (App/Orca) · Big: agy-neon (App/Orca) + claude --web ∥ | agy-sonnet → claude --web                                  |
| 2 | Swarm ∥: extract candidate insights, split by source            | ds-flash + luna-oc, third glm-flash                                     | agy-sonnet → claude                                        |
| 3 | Draft findings, personas, journeys (with IDs; read originals)   | agy-sonnet                                                              | claude                                                      |
| 4 | Critique ∥                                                      | ds-flash + glm-flash                                                    | luna-oc                                                    |
| 5 | Merge: problems, IA, flows (cite finding IDs)                   | codex (while out: agy std; agy-neon Big)                                | Std: agy-sonnet → claude · Big: agy-sonnet → agy-carbon → claude |
| 6 | Polish ★ (Big only)                                             | agy-opus                                                                | claude-opus → ask user                                     |
| 7 | Approve                                                         | user                                                                    |                                                            |

### UI → tokens.json + screens
| # | Role                                                           | Case     | Primary                                         | Fallback list |
|---|----------------------------------------------------------------|----------|-------------------------------------------------|---------------|
| 1 | Moodboards (optional Antigravity/Orca helper: agy / agy-neon + image-generator) |          | user                                            |               |
| 2 | 2–3 visual directions → user picks                             | High     | agy-sonnet                                      | claude                |
| 3 | Design system draft                                            | Critical | agy-sonnet                                      | claude                |
| 4 | Design system polish ★ + lint script                           | Critical | agy-opus                                        | claude-opus → ask user |
| 5 | Pilot screen → user approves                                   | High     | agy-sonnet                                      | claude                |
| 6 | Swarm ∥: remaining screens, by screen                          | Medium   | luna-oc, third agy (gemini-4-hydrogen-high) on complex screens | agy-sonnet → claude |
| 7 | Design QA                                                      |          | user                                            |               |

#### UI rules
- The tokens must include the font source (provider and link), so every screen loads the same fonts.
- Never state a contrast ratio without computing it. Estimates are not allowed; run a script and record the number.

### Dev → code + review.md
Small new features: glm-flash → agy-med fix loop → user approves. Bugs and tweaks on existing code never route here: §8 Bug triage decides the model.
| # | Role                                         | Case     | Primary                                    | Fallback list                 |
|---|----------------------------------------------|----------|--------------------------------------------|-------------------------------|
| 1 | Swarm ∥: code / tests, per feature           | Medium   | ds-flash (code) + glm-flash (tests)        | agy-sonnet → agy → claude     |
| 2 | Build/test fix loop, max 3 rounds (failures during a build only; bugs → §8) | Medium   | glm-flash                                  | agy-sonnet → agy → claude     |
| 3 | Review: security + PRD acceptance criteria   | High     | agy-neon (split with codex when reset)     | agy-sonnet → agy-carbon → claude |
| 4 | Hard bugs / still failing after 3 rounds ★   | Critical | agy-opus                                   | claude-opus → ask user        |
| 5 | Approve                                      |          | user                                       |                               |

Hermes bots: run CLI workers (`codex`, `claude`, `agy`, `agy-neon`, `agy-carbon`, `agy-sonnet`, `agy-opus`) through `hermes-delegate`, passing this step's §3 fallback list verbatim as `--fallback "<aliases in table order>"` (never reordered or invented); `--star` for ★ steps. Note: `delegate --web` supports `claude` / `claude-opus` only, so UX Step 1 `agy` / `agy-neon` desk research runs in the Antigravity app / Orca chat.

## 4. Fallbacks: park and ask by default; automatic fallback only per the exception below

- Never switch models automatically. When a model fails, PARK the step and ask. One exception: when the step's §3 fallback list was provided to the runner, it may switch automatically without asking, by failure class: quota or usage limit -> save a "blocked until" note per pool (parsed reset time, else 6 hours; Antigravity uses two pools: `agy-gemini` for `agy`/`agy-med`/`agy-neon`/`agy-carbon` and `agy-claude` for `agy-sonnet`/`agy-opus`), use the next model in the list, and when the date passes try the original again and clear the note; temporary errors (timeout, overload, 5xx) -> retry once, then use the next model for that call only. Guards, never violated: raw-research steps never auto-switch to free models (nemotron, agnes); ★ steps never drop below Opus (`agy-opus`, `claude-opus`); if no allowed model remains in the list, park and ask. Every switch, in either direction, is logged in the task log and reported; no asking.
- `--fallback` lists are validated by the runner: `agy-neon` is **read-only** and is rejected on any `--edit` step (`error: agy-neon can only run read-only steps here`). Never put `agy-neon` in the fallback list of a fix/build call; use `agy-med → agy-sonnet → agy-carbon` (or `agy-sonnet → agy-carbon`). A rejected-fallback line still exits 0 when the command is piped through `tail`, so never read exit code as proof the step ran — check the task log.
- Recommended option = the first model in that step's fallback list that hasn't failed and didn't write the work being checked.
- Batch: if several models in the same parallel group fail, ask once for the whole group. Phases run sequentially, so decisions are never collected across the whole pipeline.
- Swarm: if a worker fails, park and ask, with "continue with fewer workers" as an option.
- Critique pair: if one critic fails, always ask. Never silently continue with a single critic.
- "!" after a choice = use it for the rest of this run for that model and step (e.g. "1!"). Don't ask again.
- The user can also type any model (option 5). No model is "down" by rule: the user decides.
- If Claude's limit is hit on a claude or claude-opus step, recommend Luna (luna-oc when codex is out), flag it in the log, and the user decides.

Prompt format (always the same):

```
[Parked · <Phase> · <Feature/Task> · Step <#>: <role> · <round if loop>]
<model> failed (<reason>, resets ~<time if known>) · inputs <unchanged | CHANGED>
Recommended: <model>
1) <recommended>  2) <next option>  3) wait for <model> reset  4) skip  5) type a model
Add "!" to use this for the rest of the run
```

If inputs changed, make option 1 "rerun from start".

Option 3 shows the reset time when known; if it is more than 30 minutes away, the recommendation flips to the next fallback candidate and "wait" stays as option 3. If unknown: `wait for reset (time unknown)`.

"Skip" on a worker means the swarm continues with fewer workers; on a solo step it means the step waits.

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
5. Free / redacted-only models (`agnes`, `nemotron`) get redacted data only on Product/UX. Raw interviews go to paid models (`claude`, `claude-opus`, `codex`, `luna-oc`, `ds-flash`, `glm-flash`, and all `agy*` models) only.
6. Tests change only with reviewer approval (`codex` or `agy-neon`) in Dev step 3.
7. Claude runs at normal effort, never max. The log records the model that actually ran.
8. In UI Design QA, remind the user to check the first 2–3 screens closely against the pilot.
9. Code changes are made only by the model assigned to the step. A bot that is not the assigned model never edits source files itself.
10. Session start: run `repo-guard show` (read-only; it reads the profile's project.yaml when no --profile is given). Exit 0 gives this profile's binding, use it. Exit 2 means nothing is bound for this profile: ask once, in exactly these words, "Which GitHub repo is this project? Paste the link, or say 'no repo'." If the user pastes a link, show the exact `repo-guard bind --profile <p> --project <slug> --repo <url> --workdir <path>` command and run it only after the user says yes. If the user says "no repo", continue normally, but code edits and git (commit, branch, push, PR) stay blocked until a repo is bound. Never ask twice in one session. Then, before the first file edit or git action of EVERY session, the bot runs `repo-guard check` for the active project (it reads project.yaml when no --project is given). Two outcomes, and they are not the same. (a) No binding (exit 2: nothing bound, pending, or ambiguous) never blocks non-repo work: reading, research, planning, Product framing and ordinary conversation continue normally and without a lecture. But the moment the work needs the repo — code or file edits, commits, branches, pushes, PRs — the bot stops, states in one plain sentence what is missing, gives the exact `repo-guard bind --profile <p> --project <slug> --repo <url> --workdir <path>` command, and waits. (b) A real mismatch (exit 3 wrong origin, 4 duplicate clone, 5 wrong toplevel) always stops repo work: the bot reports the guard's message and waits. Never edit, commit or push on a non-zero exit. `hermes-delegate` enforces the same check on every --edit step: exit 2 becomes exit 9 with the same one-sentence message and bind command (no model runs), and 3/4/5 pass through; `--no-guard` bypasses it deliberately and prints the bypass.
11. Orchestrator scope (Orca and Hermes orchestrators, and any bot handing a step to a worker): read the instruction, restate it in one line, triage, draft the worker note, wait for the user's "go", delegate, report, stop.
   - Before "go": post the restatement, the triage line(s) and the draft worker note, then ask "Anything else before I start?" and wait. Fold the user's feedback into the note. If the instruction is unclear, ask about that instead. If the message already says go ("go", "just do it"), delegate in the same turn.
   - An explicit "go", push, merge or delegate instruction is approval for that action. Check the real capability (command, guard, connector) before saying something is impossible. The "never push unless asked" rule already carries the approval: do not answer "I cannot" when the user just asked and the path exists; report the guard's actual message instead if it blocks.
   - Framing may use at most one search to locate the file. Never diagnose, measure, reproduce, browse, screenshot, verify or review yourself: workers do that.
   - Worker note: goal, symptom, expected result, file if known, constraints, done-when. Always add: "Reproduce first. After the fix, rerun the same repro and paste its output. With no repro command, write `not verified: <why>`."
   - Fixes: run fix, diff and review in ONE shell call (§8 Bug triage, Review).
   - Report: the `Step · Model` line plus at most 5 lines: what ran, model, files changed, repro result, review verdict. A failed review ends with `1) back to same tier  2) escalate  3) leave it`. Then stop.
- Orca: in an Orca terminal the Orca project and worktree are the binding, and Orca bots never ask for a repo; ORCA_AGENT_SESSION_ID is set there, so repo-guard is skipped and delegate prints a one-line note.

## Data rule

Raw research (interviews, participant details) goes only to paid models: `claude`, `claude-opus`, `codex`, `luna-oc`, `ds-flash`, `glm-flash`, and all `agy*` models (`agy`, `agy-med`, `agy-neon`, `agy-carbon`, `agy-sonnet`, `agy-opus`). Free models (`nemotron`, `agnes`) get redacted summaries only on Product/UX and never receive raw interview material.

## Across roles

- Same feature: Product → UX → UI → Dev, in order (each needs the previous approval).
- Parallel: independent work (Dev setup during Product, design system during UX research, different features, different projects).

## 7. Run log

Implementation: `skills/multi-model-pipeline/pipeline-log.py` (see `references/invoking-workers.md` for how to call worker CLIs and pass JSON args to it).

All pipeline state lives in .pipeline/ in the project repo. It is the only source of truth for status, back, staleness and resume.

- .pipeline/state.json: latest state of every step, overwritten after each run
- .pipeline/runs.jsonl: one line per run, append-only, never edited
- .pipeline/parked/<run_id>.json: saved state of a parked step (see section 5)

state.json, one entry per step, or per item where a step works per screen or per feature:

```json
{
  "ui.6/checkout-screen": {
    "status": "done",
    "approved": "full",
    "model": "ds-flash",
    "run_id": "r-0042",
    "output": "screens/checkout.tsx",
    "output_hash": "…",
    "inputs": [
      { "file": "tokens.json", "hash": "…", "refs": { "color.primary": "#3366EE", "space.4": "16px" } },
      { "file": "ux-synthesis.md", "hash": "…", "refs": { "F3": "<finding text hash>", "FL2": "<flow text hash>" } }
    ]
  }
}
```

- status: done | parked | not_run. Stale is NEVER stored; it is computed.
- approved: full | diff | none
- refs: the parts of an input the step actually used (token names, finding IDs, flow IDs, feature names). Empty if the whole file was used.

runs.jsonl, one line per run:

```json
{ "run_id": "r-0043", "time": "…", "command": "fix tokens.json \"primary darker\"",
  "type": "touch-up", "phase": "ui", "step": "fix", "item": null,
  "model": "claude", "fallback": null, "reason": "",
  "inputs": [], "outputs": [{ "file": "tokens.json", "hash": "…" }],
  "changed_refs": ["color.primary"],
  "marked_stale": ["ui.6/checkout-screen", "ui.6/cart-screen"],
  "approval": "diff" }
```

- type: full | touch-up | rework

How staleness is computed:
1. For each step or item, compare each input's recorded hash with the file's current hash.
2. If a hash differs and the input has refs: at RUN TIME each ref's value was stored in state.json (JSON inputs: the ref's value, e.g. "refs": {"color.primary": "#3366EE"}; non-JSON files: a hash of the referenced section). Stale = any current ref value differs from the stored one. Never use git HEAD as the baseline — it breaks once files are committed after a step ran.
3. If a hash differs and the input has no refs: stale.
4. Never match refs against the whole file — a dotted ref like `color.primary` never appears literally in nested JSON (`"color": { "primary": … }`), so whole-file substring matching never fires.
5. Legacy entries whose refs are still a LIST of names (no stored values) are stale by definition (`no baseline values`); never fall back to git HEAD for them.

Rules:
- Every approved artifact has a state entry (e.g. ui.4/tokens.json, approved full).
  No approval exists unless it is recorded in state.json.
  State keys: `<phase>.<step>/<item>`; phase and step are plain identifiers, the ITEM
  component may contain one dot so FILENAME keys like `ui.4/tokens.json` are valid
  (ITEM_COMPONENT_RE = `^[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)?$`).
- append-run OVERWRITES run_id and time on an existing state entry, so a resumed entry
  always carries the completing run's ID, not the park run's.
- Workers edit the working tree directly (`--edit`). Before asking for approval, save the
  change as .pipeline/pending/<run_id>.diff: a RECORD for review, never applied.
- On the user's "ship": record the diff file's sha256 in the run line, deploy if the project
  deploys, commit on the fix branch, update state. No `git apply`, no re-verify, no re-reading:
  these are plain commands, not checks (Standing Rule #11).
- Review findings (verdict request-changes) never auto-fix: they go to the user, and a fix
  for them is a NEW worker run after the user's "go".
- Every multi-step instruction from me is saved to .pipeline/plans/<task>.md before you act on it.
  Work from that file, not from chat history.
- A dry run is observation only: change no file (including pipeline-log.py and SKILL.md)
  until the run is finished and summarised. If something blocks the run, stop and ask me.
- Never log an output that was not produced, even in a simulation: outputs [] and output_hash null.
- Every step uses skills/multi-model-pipeline/pipeline-log.py (subcommands: append-run, set-state, park, resume, status). Never write state.json or runs.jsonl by hand.
- Apply the approved diff BEFORE logging the run — append-run records the output file's hash, so logging first stores the pre-change hash and runs.jsonl (append-only) keeps it wrong forever.
- Every approved artifact has its own state entry, including its own approval (full/diff) recorded at setup time.
- Run IDs are unique across BOTH runs.jsonl and state.json; a run-id generator that reads only runs.jsonl reuses IDs whenever runs.jsonl is missing or younger than state.json.
- status reads state.json and computes staleness on the fly.
- After any run: write the runs.jsonl line first, then update state.json. If they disagree, runs.jsonl wins.
- state.json is a cache: everything in it is derivable from runs.jsonl plus the artifacts.
- Screens must use token names, never raw values. UX items need stable IDs.
- Renaming a token or ID counts as a change to everything that used it: treat it as a full re-approval change.
- pipeline-log.py resolves .pipeline/ from the CURRENT WORKING DIRECTORY (or the
  PIPELINE_DIR env var), never from the script's own location. Run it from the repo root
  you want to log into — a run log must never end up inside the skill folder.
- After running pipeline-log.py or pytest inside a repo folder, delete .pytest_cache/
  and __pycache__/ from it before `git add` of that folder — a folder add sweeps the
  cache dirs into the commit.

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
  Model by file: Minor fix/bug on existing UI or code → glm-flash · Medium UI → agy-med · High UI → agy (park & ask before claude) · brand-new feature or new UI screen only → ds-flash · PRD / UX docs → codex · token values → agy-sonnet (fallback claude). Never use ds-flash for fixes on existing files.
  Change only what was asked. Show the diff. User approves or rejects.
- next: run the suggested next step.

When the user describes a problem without a command, use the re-entry maps to propose an entry point:

```
[Re-entry] <what was found>
Proposed: <phase> step <#> (<model>) → then <steps / items>
1) proposed   2) <alternative entry>   3) fix only, no reruns   4) type a step
```

**Bug routing — one rule.** The phase in state.json decides only WHO owns a defect (UI phase → UI bot, coding phase → Dev bot; no phase → UI for visual, Dev for behaviour). The `Bug triage` tier below ALWAYS decides the model, for every defect or tweak on an existing file, in every phase. §3 tables (Dev Step 2 fix loop, UI Step 6, "Small tasks") never pick a bug's model, and user or profile preferences (e.g. "uses Codex") never pick a tier.

**`product-workspace` routing (canonical rule):**
- Any change to `product-workspace` (pipeline rules, skills, `global/bots/`, `global/scripts/`, `global/bin/`, `AGENTS.md`) routes through Dev triage and runs `--edit` in a separate git worktree off `main` (verify `git branch --show-current` is not `main` and `git rev-parse --git-dir` != `git rev-parse --git-common-dir`, per `AGENTS.md` "Checkout and worktrees").
- Tier mapping for `product-workspace`:
  - `Minor (glm-flash)`: 1–2 isolated wording/config spots with no behavior change.
  - `Medium (agy-med, fallback agy-sonnet)`: multi-file rule/doc edits, or any change to `global/bots/`, `global/bin/`, or `global/scripts/`.
  - `High (Dev Step 1→3, review agy-neon)`: new scripts/tools, cross-file behavior changes, or `Medium` still failing.
  - `Critical ★ (agy-opus)`: structural/safety rules or hard failures after `High`.
- Narrow exemptions (routine state/ops only): `docs/logs/<task-id>.md` (per `task-logs.md`), `indexes/todos.md` (only via `todo.py --sync`), `indexes/tasks.json` (only via `tasklock.py`), and `.pipeline/` generated outputs via `pipeline-log.py` / `plans/` / `pending/` diff capture (never hand-edit `state.json`, `runs.jsonl`, or review diffs).

### Bug triage: Minor vs. Medium vs. High vs. Critical ★
Standing Rule #9 applies to every bug: the orchestrator never edits source files itself, even for a 1-line fix. Every fix routes through `delegate` / `hermes-delegate`. **`ds-flash` is ONLY for building brand-new features or screens (Step 1 / initial Step 6) — never delegate fixes or tweaks on existing files to `ds-flash`, and never route UI fixes through §3 Step 6.**

Always triage **per item** (never count a multi-item list as one `>3`-component High ticket or blanket-promote Minor items). When a message mixes tiers, **automatically** split by item and run **Minor** first (`glm-flash`), then **Medium** (`agy-med --fallback "agy-sonnet"`) sequentially on the same file — never ask "want that split?", and never run two writers on the same file in parallel. Items of the **same tier** on the same file go in **one** `delegate` call (one cold start); different tiers stay separate calls. Anytime fixing an item chooses between two valid behaviors, escalate to UX/user first instead of guessing.

| Tier | Objective Scope & Examples | Model & Escalation |
|---|---|---|
| **Minor** | **All true:** 1–2 isolated static CSS/markup/copy spots (`color`, `background`, `padding`, `width/height`, `crop`, `z-index`, static text) **or** 1-spot plain JS bug · exact line/cause known · repro `<1 min` · uses existing tokens/pattern · no animations, no audio/3D/auth/data, no UX choice & safe 1-line revert | **`glm-flash` only** (max 2 passes; no `ds-flash`, no auto-fallback). If it fails 2 passes or hits quota → **park & ask** before moving to `agy-med`. |
| **Medium** | **Any of (and nothing from High/★):** UI animations/transitions/timing curves · visual handoff states (`hover`, `pressed`, `disabled`, `loading`, `empty`, `dark mode`, `375px` mobile) · 2–3 UI components/files or 1 shared component · deterministic repro matching the pilot | **`agy-med` (`gemini-4-hydrogen-medium`)** with `--fallback "agy-sonnet"` (`agy-sonnet` with `--fallback "claude"` directly only for `tokens.json` value edits). If `agy-med` completes and still misses → ask to escalate to **High (`agy`)**; park & ask before `claude`. |
| **High** | **UI High:** single item `>3` UI components/files, pilot/visual direction flaw, or still broken after Medium (`agy-med`)<br>**Dev Major:** cross-layer, 3D, audio, auth, user data, API, intermittent, or device-only bug (e.g. iOS Safari) | **UI High:** **`agy`** (`gemini-4-hydrogen-high`; fallback **`agy-sonnet`**, park & ask before **`claude`** Sonnet).<br>**Dev Major:** **Full Dev pipeline** (`Step 1→3`, review `agy-neon`).<br>*(UX choice → UX Step 5; `tokens.json` values → `agy-sonnet` → `claude`.)* |
| **Critical ★** | `tokens.json` structure (`UI #4 ★`) **or** hard bugs still failing after High / 3 Dev rounds (`Dev #4 ★`) | **`agy-opus` ★** (fallback **`claude-opus`**) — always ask first; never auto-triggered or auto-dropped below Opus. |

UI bug fixes use the fallback rules in this table—**never** UI Step 6's `agy → claude` auto-fallback.

Stage order for every fix (route check → triage → delegate → worker reproduces, fixes, verifies → read-only review → report, log, stop) lives in `references/bug-fix-pipeline.md`. This table decides the tier and the model; that file decides the stages.

**Verification — by the worker, never the orchestrator (Standing Rule #11).** The worker reproduces before fixing and reruns the same repro after, pasting the output:
- Minor: read the code path; no browser, no screenshots.
- Medium or High: the project's E2E/probe command (text pass/fail). High/3D adds the one build it needs.
- Doc/rule-only edits: paste `git diff --stat` (confirming only target files changed) plus a `grep` check or quoted lines confirming the new rule text appears without duplicate copies. (Keep `not verified: <why>` strictly for cases with no check.)
- `global/bin/` changes: run matching tests in `global/bin/tests/` (`bash global/bin/tests/test-*.sh` / `python3 -m pytest global/bin/tests/`).
- `global/scripts/` changes: run `python3 -m unittest` / `pytest` on matching `global/scripts/test_*.py`.
- `global/bots/` changes: run `python3 global/scripts/soulgen.py --out-dir /tmp/soulgen-check` and `python3 -m unittest global/scripts/test_soulgen.py` (never overwrite live `~/.orca/bots` or `~/.hermes` from a worktree).
- No repro command: the worker writes `not verified: <why>`, never a bare pass.
- Interactive browser sessions or screenshots only when the user asks for visual QA, or the scripted check fails and its output does not show why.

**Review — a separate read-only worker on every fix, Minor included.** Minor: `ds-flash` (fastest; different family from `glm-flash`; read-only, so it never fixes). Medium and above: the reviewers in `references/bug-fix-pipeline.md` Stage 5. The orchestrator runs fix, diff and review in one shell call, e.g.:
`delegate glm-flash "<note>" --out <summary> --task <id> --edit && mkdir -p .pipeline/pending && git add -N . && git diff > .pipeline/pending/<run>.diff && critique .pipeline/pending/<run>.diff --only ds-flash --role dev --task <id>`
The reviewer fails any pass without pasted verification output (runtime repro, test output, or the doc-edit `git diff --stat` + `grep` check per §8 Verification). Findings are never auto-applied: a fail goes back to the user as `1) back to same tier  2) escalate  3) leave it`.

Post one triage line per tier, the one-line restatement and the draft worker note, then wait for "go" (Standing Rule #11); delegate in the same turn only when the message already says go. When unsure between Minor and Medium, pick Medium. Escalate only when a single item expands past its tier criteria. `cause:` is filled only when the report states it; the worker finds it otherwise:
- `[<Role> / minor (glm-flash)] — <1–2 spots in file>, cause: <line/value or "worker finds">, revert: 1 line`
- `[<Role> / medium (agy-med)] — <animation/state or 2–3 components>, cause: <module/state or "worker finds">`
- `[<Role> / high | critical ★] — <reason>, route: <agy | Dev Step 1→3 | agy-opus ★>`

### Re-entry maps




#### Product
| You found                                | Re-enter at              | Then propose |
|------------------------------------------|--------------------------|--------------|
| Wording / copy in PRD                    | fix PRD.md (codex)       | nothing |
| Scope change (add / remove / change)     | Step 4 merge             | 5 review; affected UX/UI/Dev items become stale |
| Missing user segment, risk or assumption | Step 1 swarm (with note) | 2 → 5 |
| Direction / problem is wrong             | Step 2 draft (with note) | 3 → 6 ★ |

#### UX
| You found                                | Re-enter at              | Then propose |
|------------------------------------------|--------------------------|--------------|
| Wording in ux-synthesis.md               | fix (codex)              | nothing |
| A flow or IA is wrong, findings are fine | Step 5 merge (with note) | 6 if Big; affected screens become stale |
| One finding / persona is wrong           | Step 3, that item only   | 4 critique on changed items, then 5 |
| Missing evidence or research gap         | Step 1 research          | 2 → 5 |

#### UI
| You found                               | Re-enter at                   | Then propose |
|-----------------------------------------|-------------------------------|--------------|
| Token value (color, spacing, type size) | fix tokens.json (agy-sonnet → claude) | screens that use that token, then 7 |
| Token structure is wrong                | Step 4 polish ★ (agy-opus → claude-opus) | affected screens in 6, then 7 |
| One screen broken / off-pattern         | UI bug triage (Minor → `glm-flash`; Medium → `agy-med --fallback "agy-sonnet"`; High → `agy` / Dev; ★ → `agy-opus` → `claude-opus`) | 7 |
| Pilot pattern is wrong                  | Step 5 pilot                  | screens using that pattern in 6, then 7 |
| Visual direction is wrong               | Step 2                        | 3 → 7 (major: confirm first) |

#### Dev
| You found                      | Re-enter at                          | Then propose |
|--------------------------------|--------------------------------------|--------------|
| A bug in one feature           | §8 Bug triage (tier decides model)   | review per bug-fix-pipeline.md Stage 5 |
| Feature behaviour must change  | Step 1, that feature (code + tests)  | 2, 3 |
| Security issue                 | Step 3 review (with note)            | 2 if a fix is needed, then 3 on the diff |
| Still failing after 3 rounds   | Step 4 ★ (agy-opus → claude-opus)    | 3 on the diff |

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

Same rules as Path A: fallbacks need user approval, critics never check their own work, claude-opus only on ★ steps, swarms are a base pair plus an optional third worker capped by the runtime setting, free models get redacted data only.

### Product, Path B
| # | Role                                                     | Case     | Primary              | Fallback list          |
|---|----------------------------------------------------------|----------|----------------------|------------------------|
| 1 | Pin commit, create integration branch                    | Medium   | glm-flash            | agy-sonnet → agy       |
| 2 | Check against approved direction and scope; flag changes | High     | codex                | luna-oc → agy → claude |
| 3 | Critique ∥                                               | Medium   | ds-flash + glm-flash | agnes / nemotron → agy |
| 4 | Revise, resolving critiques                              | High     | codex                | luna-oc → agy → claude |
| 5 | Polish ★ (only if direction or scope changed)            | Critical | agy-opus             | claude-opus → ask user |
| 6 | Approve                                                  |          | user                 |                        |

### UX, Path B
| # | Role | Case | Primary | Fallback list |
|---|------|------|---------|---------------|
| 1 | Brief: decision, questions, evidence pack. Add line: "Interview excerpts to Muse? Ivan's call." | High | codex | luna-oc → agy → claude |
| 2 | Contributors work on own branches on Ivan's Mac, each with a log entry. Agents do NOT run this step. | | Muse, Claude Code | |
| 3 | When user says ready: git fetch, record both commit hashes in log, create ux/<task>-integration | Medium | glm-flash | agy-sonnet → agy |
| 4 | Critique both branches ∥ — ds-flash: traceability, contradictions with approved framing · glm-flash: interpretations, overlooked users, accessibility, edge cases | Medium | ds-flash + glm-flash | agnes / nemotron → agy |
| 5 | Combine both branches; list where Muse and Claude disagree (optional if user combines) | High | codex | luna-oc → agy → ask user |
| 6 | Finalize wording and structure only; compare findings before/after, flag any removed or changed | High | agy-sonnet (agy-opus ★ if user asks or Big) | claude (claude-opus on ★); if Claude is out: skip, send codex output to user |
| 7 | Approve and decide disagreements | | user | |

Data: step 4 critics see raw evidence, so only paid models (ds-flash, glm-flash). If falling back to agnes / nemotron / agy, send redacted summaries only.

### UI, Path B
| # | Role                                                           | Case     | Primary                       | Fallback list  |
|---|----------------------------------------------------------------|----------|-------------------------------|----------------|
| 1 | Pin commit, create integration branch                          | Medium   | glm-flash                     | agy-sonnet → agy |
| 2 | Review direction or screens visually                           |          | user                          |                |
| 3 | Run lint script; if design system touched: consistency check ★ | Critical | agy-opus (only if touched) | claude-opus → ask user |
| 4 | Swarm ∥: integrate, split by screen                            | Medium   | ds-flash + glm-flash          | nemotron → agy |
| 5 | Build + tests, fix loop max 3 rounds                           | Medium   | glm-flash                     | nemotron → agy |
| 6 | Still failing after 3 rounds ★                                 | Critical | agy-opus                      | claude-opus → ask user |
| 7 | Approve                                                        |          | user                          |                |

## Dry runs (observation-only)

When the user declares a dry run as observation-only:
- Record every mismatch as one line in `.pipeline/observations.jsonl`: `{expected, happened, classification}` — classification is `code bug in pipeline-log.py`, `skill-following issue`, or `to classify after run`. Do NOT patch code or SKILL.md mid-run, even when the bug is obvious; fixing during the run destroys the evidence the user asked for.
- After the run, split findings into code bugs and skill-following issues, get approval, then fix (code via the Dev pipeline; skill issues as PROPOSED SKILL.md wording — never edit SKILL.md without approval) and rerun the full dry run from scratch.
- Fix the pipeline-log script in place when it is wrong: replace the misleading function, do not append an 'UPDATE:' note.
- Follow `references/dry-run-procedure.md` for the concrete end-to-end procedure (fresh folder setup, seeded failing feature, per-step observation lines, final split + summary).

## Maintenance

- Apply user-dictated section text verbatim — never summarize, shorten or reword; the user verifies edits by line count, heading list, and table presence afterward.
- After context compression, `skill_view` / `read_file` can return an "unchanged/dedup" marker without content; read the file directly from disk before claiming it is updated or complete.
- When inserting or reordering sections with one big replace, re-check the heading order and re-grep for every section that should exist — a replace that swallowed a neighboring section has dropped content silently before.
- Skill-file edits survive a gateway restart with no reload step, but the CURRENT session's skill index is cached until `/new` — don't promise a new session-level behavior is live in this chat.
- When re-verifying a moved or copied skill, report the suite's ACTUAL test count and
  name any growth since the user last checked (self-fix rounds legitimately add tests).
  Never pad or trim to the number the user quoted.
