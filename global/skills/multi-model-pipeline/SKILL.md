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

Load to run a project or any Product/UX/UI/Dev step through the pipeline. Phases run in order: Product → UX → UI → Dev; the user approves each phase end. Fallbacks: §4.

## Quick map (orchestrators read this first)

- Job: Standing Rule #11 (§6). Step models: §3. Bugs/tweaks on existing files: §8 `Bug triage`.
- Until ~2026-12-15 `codex` is out of quota: §3 standing override.
- Failures: §4. Raw research → paid models only (all §1 models are paid; `Data rule`); `--redacted` is only needed with `--web` (Product/UX desk research).
- Read references only when needed: `references/` (`bug-fix-pipeline.md`, `invoking-workers.md`, `run-log.md`, `commands.md`, `re-entry-maps.md`, `path-b.md`, `dry-run-procedure.md`, `maintenance.md`).

## 1. Models

| Alias | Model | Plan | Effort | Tier |
|---|---|---|---|---|
| ds-flash | DeepSeek V4.1 Flash (`deepseek-v4.1-flash`) | OpenCode Go | Default | Cheap |
| glm-flash | GLM-5.3-Flash (`glm-5.3-flash`) | OpenCode Go | Default | Cheap |
| luna-oc | GPT-6 Luna via OpenCode (`gpt-6-luna`) | OpenCode Go | Default | Cheap / Raw |
| agy-med | Gemini 4 Hydrogen (`gemini-4-hydrogen-medium`) | Google AI Pro | Medium | Medium UI / light research |
| agy | Gemini 4 Hydrogen (`gemini-4-hydrogen-high`) | Google AI Pro | High | Medium |
| agy-neon | Gemini 4 Neon (`gemini-4-neon-high`) | Google AI Pro | High | Medium+ |
| agy-sonnet | Claude Sonnet 5.5 (`claude-sonnet-5-5-medium`) | Google AI Pro | Medium | High |
| agy-opus | Claude Opus 5.5 (`claude-opus-5-5-medium`) | Google AI Pro | Medium | Highest |
| codex | GPT-6 Luna via Codex | ChatGPT Go | Default | Medium |
| claude | Claude Sonnet (`sonnet`) | Claude Pro | Normal | High |
| claude-opus | Claude Opus (`opus`) | Claude Pro | Normal | Highest |

Prefer best Value Score (`Task Performance / Total Cost`) within a tier:
- Cheap: `ds-flash`, `glm-flash` (coding/tests/critiques); `luna-oc` (fast extraction, raw-data swarms/merges)
- Medium: `agy` (execution/UX #5) → `agy-neon` (PRD merge, Dev review) → `codex` (in quota)
- High: `agy-sonnet` (Antigravity Claude pool first) → `claude` (Claude Pro fallback)
- Highest (★ only): `agy-opus` → `claude-opus`

Every §1 model is paid. Never add a free model without updating `Data rule`.

## 2. Case priority

★ = highest-quality bar; never skimp.
- Medium: Cheap (`ds-flash` / `glm-flash` / `luna-oc`) or Medium (`agy-med` / `agy` / `agy-neon` / `codex`)
- High: stops at High (`agy-sonnet` / `claude`)
- Critical (★): ends with `agy-opus` / `claude-opus`. Opus (`agy-opus`, `claude-opus`) runs ONLY on ★ steps.

## 3. Pipeline

∥ = parallel. Swarms are a base pair + optional 3rd worker; runtime `max-workers` (`models.env` for Orca) sets worker count (default 2 when unset). Exceptions: Dev #1 is a fixed pair (code vs tests); UI #6 defaults to 1 base worker (optional 2nd `agy` on complex screens).

Artifacts: Product → `PRD.md` · UX → `ux-synthesis.md` · UI → `tokens.json` + screens · Dev → code + `review.md`.

**Standing override (Ivan, updated 2026-11-29):** until `codex` resets (~2026-12-15 15:24), non-PII/redacted `codex` steps (`Product #4` PRD merge, `Dev #3` review) use `agy-neon` (`gemini-4-neon-high`); `Path B` / `fix` on unredacted PRD/UX docs use `luna-oc` (log `fallback: <alias> (standing, codex quota)`; no park, no ask). After reset, try `codex` first again (splitting Product #4 / Dev #3 with `agy-neon`) and tell Ivan it is back.

### Product (critical) → PRD.md
| # | Role | Primary | Fallback list |
|---|---|---|---|
| 1 | Swarm ∥: problem hypotheses, users, risks | ds-flash + luna-oc, third glm-flash | agy → agy-sonnet |
| 2 | Draft framing from swarm output | ds-flash (or codex when reset) | agy → agy-sonnet → claude |
| 3 | Critique ∥ | ds-flash + glm-flash | agy → agy-sonnet |
| 4 | Merge: brief, scope, PRD, acceptance criteria | agy-neon (or codex when reset) | agy-sonnet → claude |
| 5 | Review | agy-sonnet | claude (ask user if #4 used agy-sonnet/claude) |
| 6 | Polish ★ | agy-opus | claude-opus → ask user |
| 7 | Approve | user | |

#### Product rules
- Critiques: `critique <file> --task <task-id>`, then revise using `docs/product/critiques/`.
- Fix small factual typos in docs yourself (a wrong date, name, number, link or spelling; Standing Rule #11 exception); put product decisions under "Open decisions" with options.

### UX (high; Big tasks = critical) → ux-synthesis.md
Small tasks: `agy-sonnet` (fallback `claude`) in one pass → user approves.
| # | Role | Primary | Fallback list |
|---|---|---|---|
| 1 | Discover + Define research: desk research & competitors, public sources, every claim has a URL (only if gaps) | Small: agy-med / agy (App/Orca) · Big: agy-neon (App/Orca) + claude --web --redacted ∥ | claude --web --redacted (Sonnet); if it fails: ask |
| 2 | Swarm ∥: extract candidate insights, split by source | ds-flash + luna-oc, third glm-flash | agy-sonnet → claude |
| 3 | Draft Discover + Define: research synthesis, users & journeys, problem statements + HMWs, competitive analysis + gaps, opportunity ranking, positioning input (with IDs; read originals) | agy-sonnet | claude |
| 4 | Critique ∥ | ds-flash + glm-flash | luna-oc |
| 5 | Merge Define: final problems/HMWs, opportunity ranking (cite finding IDs) | agy | agy-sonnet → claude |
| 5b | Develop + Deliver: solution exploration, intervention concepts, product logic + assumption register, IA + screen list, user flows with real copy, validation findings, solution prioritization (cite finding/HMW IDs) | agy-neon | agy-sonnet → claude |
| 6 | Polish ★ (Big only) | agy-opus | claude-opus → ask user |
| 7 | Approve | user | |

#### UX rules
- Follow `ux.md` (Discover → Define → Develop → Deliver); each section in `ux-synthesis.md` names its Notion page. Propose a task size (`small`, `normal`, `big research`) at start and wait for user OK.
- User runs real-user concept/usability tests; test builds go through Dev and results re-enter at Step 5b (`references/re-entry-maps.md`). PRD = Product pipeline.
- Critics: run both assigned critics via `critique <draft> --role ux --task <id>` (parallel, Standing Rule #12 verdicts, `--prev <critique>` on re-review), then revise — never plain `delegate`. Disputed claims go to a worker to verify (Standing Rule #11).
- Desk research: `agy`/`agy-neon` run in Antigravity app / Orca chat (fallback: `delegate claude --web --redacted`, or ask user for Claude deep research and wait for file); Big tasks also delegate `claude --web --redacted`.
- Fix small factual typos in docs yourself (a wrong date, name, number, link or spelling; Standing Rule #11 exception); put product questions under "Open decisions" with options.

### UI → tokens.json + screens
| # | Role | Case | Primary | Fallback list |
|---|---|---|---|---|
| 1 | Moodboards (optional App/Orca helper: agy / agy-neon + image-generator) | | user | |
| 2 | 2–3 visual directions → user picks | High | agy-sonnet | claude |
| 3 | Design system draft | Critical | agy-sonnet | claude |
| 4 | Design system polish ★ + lint script | Critical | agy-opus | claude-opus → ask user |
| 5 | Pilot screen → user approves | High | agy-sonnet | claude |
| 6 | Swarm ∥: remaining screens, by screen | Medium | luna-oc (1 base worker default; optional 2nd agy on complex screens) | agy-sonnet → claude |
| 7 | Design QA | | user | |

#### UI rules
- `tokens.json` must include font source (provider and link). Never state a contrast ratio without computing it by script and recording the number (no estimates).
- Screens step gets only: tokens, spec, approved pilot screen, and screen brief; build one screen at a time until user checks the first against the pilot.
- Screen drift: fix what user names; if still failing, escalate per Standing Rule #11 (never rebuild yourself).
- No model critique for UI (`critique` forbidden). User reviews and runs Design QA; talking a design through is not a review step and must not be logged as one.

### Dev → code + review.md
Small new features: `glm-flash` builds + Step 2 fix loop (fallback `agy-med → agy-sonnet → claude`) → user approves. Bugs/tweaks on existing code never route here (§8 `Bug triage`).
| # | Role | Case | Primary | Fallback list |
|---|---|---|---|---|
| 1 | Swarm ∥: code / tests, per feature | Medium | ds-flash (code) + glm-flash (tests) | agy → agy-sonnet → claude |
| 2 | Build/test fix loop, max 3 rounds (build failures only; bugs → §8) | Medium | glm-flash | agy-med → agy-sonnet → claude |
| 3 | Review: security + PRD acceptance criteria | High | agy-neon (split with codex when reset) | agy-sonnet → claude |
| 4 | Hard bugs / still failing after 3 rounds ★ | Critical | agy-opus | claude-opus → ask user |
| 5 | Approve | | user | |

#### Dev rules
- New builds: build → review → build and tests until green → final polish → tests again. Bug fixes/tweaks: §8 `Bug triage` only (no polish unless Critical ★).
- Review: `critique <changed file or diff> --task <task-id>` with §3 Dev reviewer.
- Failing tests: delegate to the model §3 Dev assigns for the fix loop (`delegate <alias> "Fix: <failure>" --in <log> --out docs/dev/<task-id>-fix.md --task <task-id> --edit --fallback "<§3 fallback list>"`; for UI bug fixes, use §8 UI bug triage rules instead; `claude` is the last fallback and the switch is reported in one line).
- Final polish / hard bugs (★): delegate per §3 Dev (`--out docs/dev/<task-id>-polish.md --edit --star`), rerun build and tests, log commands and results.

Bots: run CLI workers (`codex`, `claude`, `agy`, `agy-neon`, `agy-sonnet`, `agy-opus`) via `delegate`, passing §3 fallback list verbatim as `--fallback "<space-separated aliases only>"` (no `→`, notes, or flags; never reordered/invented), with `--star` on ★ steps. `delegate --web` supports `claude` / `claude-opus` only (never pass non-`claude` aliases in `--fallback` on `--web`; `claude --web` has no non-`claude` CLI fallback — ask), so UX #1 `agy`/`agy-neon` runs in Antigravity app / Orca chat.

## 4. Fallbacks

**Default after "go" (§6 #11):** take recommended model (first in step's fallback list that hasn't failed and didn't write the work) and report switch in 1 line. Ask only for §6 #11 exceptions (Critical ★, deleting data, merges, UX choices, or no allowed model remaining).

**When `--fallback` is passed (auto-switch by failure class):**
- Quota/usage limit: save per-pool "blocked until" note (parsed reset time, else 6 hours) and use next model; retry original and clear note once time passes. Pools: `agy-gemini` (`agy`, `agy-med`, `agy-neon`), `agy-claude` (`agy-sonnet`, `agy-opus`).
- Temporary error (timeout, overload, 5xx): retry once, then next model for that call only.
- Guards: ★ steps never drop below Opus (`agy-opus`, `claude-opus`); ask if no allowed model remains. Log and report every switch (either direction); never ask.

**`--fallback` validation:** `agy-neon` is **read-only** and rejected on `--edit` (`error: agy-neon can only run read-only steps here`); never put `agy-neon` in fix/build `--fallback` — use `agy-med → agy-sonnet` (or `agy-sonnet`). Piped through `tail`, a rejected-fallback line exits 0: check the task log, never exit code alone.

**Group, critic, and Claude limits:**
- Parallel-group failures: take recommended option for the group in 1 line (phases run sequentially; decisions never span the pipeline).
- Swarm worker fails: continue with fewer workers in 1 line; ask only per §6 #11.
- One critic of a pair fails: rerun once with next reviewer in 1 line; ask only if none remains; never silently continue with 1 critic.
- Claude limit hit: non-★ `claude` → next allowed model in 1 line; ★ (`claude-opus`) → `agy-opus` or wait for reset; ask if none remains.

## 5. Parking and resume

Parked step saves: original inputs + file hashes, partial outputs (finished workers), Dev branch + commit + fix-loop round count, triggering prompt, and run decisions (models run).
- Only the parked step waits; independent work continues.
- Resume uses the same prompt format. No separate interactive mode. On resume, compare input fingerprints, warn and offer rerun if any changed, and never rerun from scratch silently.

## 6. Standing rules

1. Fallbacks go same tier first, then up; never down unless the user chooses it.
2. A critic or fallback never checks work it wrote; author check compares model families (`agy-sonnet` and `claude` are one family — skip both if either wrote it).
3. The model after a swarm checks original evidence, not just swarm output.
4. Opus (`agy-opus`, `claude-opus`) runs only on ★ steps; `agy-opus` may `--edit` only on ★ steps; `agy-sonnet` may `--edit`.
5. Raw interviews go only to paid models (`Data rule`); every §1 model is paid.
6. Tests change only with reviewer approval (`codex` or `agy-neon`) in Dev step 3.
7. Claude runs at normal effort, never max; log the model that actually ran.
8. In UI Design QA, remind user to check the first 2–3 screens closely against the pilot.
9. Code changes are made only by the step's assigned model; a non-assigned bot never edits source files itself.
10. Repo binding (`repo-guard`):
    - Run `repo-guard check` before any git action (commit, branch, push, PR); `delegate` enforces it on `--edit` (exit 2 → exit 9 with `repo-guard bind --profile <p> --project <slug> --repo <url> --workdir <path>` and no model runs; exits 3/4/5 pass through; `--no-guard` bypasses and prints bypass).
    - Never edit, commit, or push on non-zero exit. If nothing bound, ask once: `"Paste the repo link, or say 'no repo'."` Bots never create repos; on link + user yes, clone to `~/code/<repo>` if missing and run `repo-guard bind --project <repo> --repo <link> --workdir ~/code/<repo> --set-active`. Non-repo work continues normally.
    - In an Orca terminal (`ORCA_AGENT_SESSION_ID` set), the Orca project/worktree is the binding, so `repo-guard` is skipped with a 1-line note from `delegate`.
11. Orchestrator scope (Orca/Hermes orchestrators and bots handing a step to a worker): canonical `"Orchestrator scope:"` line lives in `global/standards/app-AGENTS.md` (no copy here); details:
    - Pre-flight (≤8 lines total): 1-line restatement + 1 triage line per item; post worker note to user only for builds and Medium+ (goal, differences from user message, done-when; Minor workers still get full note). Never repeat user message; no extra sections (gates, plans, risks); blocker is 1 line.
    - Builds, fixes, and changes wait for "go" after pre-flight (lookups start same turn; `"go"`/`"just do it"` counts as approval). Also wait for "go" before deleting data, uninstalling, restarting a gateway, or pushing/merging (`main` merges always need approval). Unclear → ask in 1 line, fold feedback into note.
    - After "go", never ask pipeline questions. Take the recommended option yourself and say so in one line: a review that did not run → rerun once with the next reviewer; Minor `glm-flash` fails twice → `agy-med`; round limit → escalate one tier. Ask only for Critical ★, deleting data, merges, or UX choices (or when no allowed model remains).
    - Explicit "go", push, merge, or delegate is approval for that action; check real capability before saying impossible (`"never push unless asked"` carries approval when asked — report guard message if blocked). Framing uses ≤1 search to locate the file.
    - Worker note: goal, symptom, expected behavior, file/line, exact change, check command (each only if user/worker report gives it), constraints, done-when (research: question and scope, never expected answer). Always add: `"Reproduce first. After the fix, rerun the same repro and paste its output. With no repro command, write not verified: <why>."` New/changed code also runs repo-root tests + 1 bad-input case and pastes both outputs.
    - Fixes run fix, diff, and review in ONE shell call (§8 Review).
    - Narrow exception (Product/UX docs only): orchestrator may fix small factual typos itself (date, name, number, link, spelling; app-repo Product/UX sync to Notion on "push" per `app-AGENTS.md`), never substance/decisions/scope/code; log in task log.
    - Report: `Step · Model` line + ≤5 lines (what ran, model, files changed, repro result, review verdict); failed review → #12; then stop.
12. Review rounds (Product, UX, UI fixes, Dev; enforced by `critique` + `delegate`):
    - Critiques label issues `[BLOCKING]` or `[FOLLOW-UP]` and end with `VERDICT: pass|fail`; only `[BLOCKING]` fails. Follow-ups never start a round — add each to `todo.py` tagged `[<task-id>] follow-up:`.
    - Round 1 fails → round 2 runs on the same model WITHOUT asking (exception to "wait for go"), fixing `[BLOCKING]` issues only, reviewed with `critique <round diff or new draft> --prev <round-1 critique>`.
    - 2 consecutive failed rounds on one model → `delegate` refuses a 3rd (exit 10, `ROUND LIMIT`); auto-escalate one tier in 1 line (§4/#11); ask only for Critical ★. Escalating resets count on new model; pass resets count. `--force-round` only when user says so.
    - User alone decides merges, Notion/publication, and scope cuts; escalation follows #11.

## Data rule

Raw research (interviews, participant details) goes only to paid models: `claude`, `claude-opus`, `codex`, `luna-oc`, `ds-flash`, `glm-flash`, and all `agy*` models. Every §1 model is paid; no free model may be added without changing this rule.

## Across roles

- Same feature: Product → UX → UI → Dev sequentially (each needs previous approval).
- Parallel: independent work (Dev setup during Product, design system during UX research, different features, different projects).

## 7. Run log

Pipeline state lives in `.pipeline/` in the project repo (sole source of truth for status, back, staleness, resume). Formats, staleness math, and `pipeline-log.py` path/subcommands: `references/run-log.md`.

**Scope:** `pipeline-log.py`, `state.json`, and `runs.jsonl` track full phase runs (§3) and fixes that change an approved artifact others depend on (`tokens.json`, `PRD.md`, `ux-synthesis.md`). All other bug fixes, `fix <file>`, and routine edits log only to `docs/logs/<task-id>.md` (`delegate`). Every worker code edit (tracked or not) keeps `.pipeline/pending/<run_id>.diff`.

Rules:
- Workers edit working tree directly (`--edit`). Save `.pipeline/pending/<run_id>.diff` before asking approval: a review record for `critique`, never applied and not sha256-checked on ship.
- On "ship": deploy if applicable, commit on fix branch, update state — no `git apply`, re-verify, or re-reading (Standing Rule #11).
- Orchestrator never applies `VERDICT: fail` findings: fixes are a NEW worker run (Standing Rule #12).
- Dry runs are observation-only: change no file (including `pipeline-log.py` and `SKILL.md`) until finished and summarized; if blocked, stop and ask.
- Never log an unproduced output, even in simulation (`outputs []`, `output_hash null`).
- In-scope steps use `pipeline-log.py`; never write `state.json` or `runs.jsonl` by hand.

## 8. Control mode: manual, non-linear

§3 tables are defaults for NEW work only; pipeline never self-advances; user can run, rerun, or go back anytime.

### Behaviour
- Stop after EVERY step, show short summary + output file, suggest next step, wait (`Bug triage` batch = one step: tiers run sequentially, stops once after verified; ★ and Full Dev items stop at own gates). Never run next step without user command.
- Every step reads inputs from files and writes output to a file; record input fingerprints and refs (§7).

### Run types
- Full: steps 1→N of a phase (new work).
- Touch-up: run owning step only, PROPOSE the downstream steps that use its output (do not run until user says so).
- Rework: on rejection at approval, re-enter owning step and propose downstream steps.
Each touch-up or rework is its own logged run.

### Commands
Command syntax (`status`, `run`, `back`, `fix`, `next`) and `[Re-entry]` prompt format: `references/commands.md`.
- `fix` routing: existing UI/code bugs → `Bug triage` (never `ds-flash`) · brand-new feature or UI screen only → `ds-flash` · PRD/UX docs → `codex` (§3 standing override; app-repo Product/UX sync to Notion on "push" per `app-AGENTS.md`) · `tokens.json` values → `agy-sonnet` (fallback `claude`). Change only what was asked, show diff, user approves/rejects.
- Uncommanded problem report: propose entry via `references/re-entry-maps.md`.

**Bug routing — one rule.** `state.json` phase sets only WHO owns a defect (`ui.*` → UI bot, `dev.*` → Dev bot; no phase → UI for visual, Dev for behaviour). `Bug triage` ALWAYS picks the model for any defect/tweak on an existing file in any phase; §3 tables (Dev #2, UI #6, "Small tasks") and user/profile preferences never pick a bug's model/tier.

**product-workspace routing:** changes follow `references/bug-fix-pipeline.md` (triage → one edit+verify run including broken tests → one read-only review → report; every tier reviewed, including new scripts/tools — never §3 Dev build swarm or spec file). Tiers:
- `Minor (glm-flash)`: 1–2 isolated wording/config spots, no behavior change.
- `Medium (agy-med, fallback agy-sonnet)`: multi-file rule/doc edits, or any change to `global/bots/`, `global/bin/`, or `global/scripts/`.
- `High`: new scripts/tools → `Dev Step 1→3` (review `agy-neon`); cross-file behavior changes or `Medium` still failing on existing files → `agy` (fallback `agy-sonnet`, review per `Dev Major` / `bug-fix-pipeline.md` Stage 5, park & ask only if none can run; never `Dev Step 1`/`ds-flash`).
- `Critical ★ (agy-opus)`: structural/safety rules or hard failures after `High`.

### Bug triage: Minor vs. Medium vs. High vs. Critical ★
Standing Rule #9 applies to every bug (every fix via `delegate`). **`ds-flash` is ONLY for brand-new features or screens (Step 1 / initial Step 6): never delegate fixes/tweaks on existing files to `ds-flash`, and never route UI fixes through §3 Step 6.**

- Triage **per item** (never bundle into `>3`-component High or blanket-promote Minor).
- Mixed tiers split **automatically** (never ask): run **Minor** first (`glm-flash`), then **Medium** (`agy-med --fallback "agy-sonnet"`), sequentially on same file (never two parallel writers).
- Same-tier items on one file go in **one** `delegate` call; different tiers stay separate.
- Choice between two valid behaviors: escalate to UX/user first instead of guessing.

| Tier | Objective Scope & Examples | Model & Escalation |
|---|---|---|
| **Minor** | **All true:** 1–2 isolated static CSS/markup/copy spots (`color`, `background`, `padding`, `width/height`, `crop`, `z-index`, static text) **or** 1-spot plain JS bug · exact line/cause known · repro `<1 min` · uses existing tokens/pattern · no animations, no audio/3D/auth/data, no UX choice & safe 1-line revert | **`glm-flash` only** (max 2 passes; no `ds-flash`). If it fails 2 passes or hits quota → move to `agy-med` and say so in one line (Standing Rule #11). |
| **Medium** | **Any of (and nothing from High/★):** UI animations/transitions/timing curves · visual handoff states (`hover`, `pressed`, `disabled`, `loading`, `empty`, `dark mode`, `375px` mobile) · 2–3 UI components/files or 1 shared component · deterministic repro matching the pilot | **`agy-med` (`gemini-4-hydrogen-medium`)** with `--fallback "agy-sonnet"` (`agy-sonnet` with `--fallback "claude"` directly only for `tokens.json` value edits). If `agy-med` completes and still misses → escalate to **High (`agy`)** and say so in one line; then `claude` Sonnet (say so in one line). |
| **High** | **UI High:** single item `>3` UI components/files, pilot/visual direction flaw, or still broken after Medium (`agy-med`)<br>**Dev Major:** cross-layer, 3D, audio, auth, user data, API, intermittent, or device-only bug (e.g. iOS Safari) | **UI High:** **`agy`** (`gemini-4-hydrogen-high`; fallback **`agy-sonnet`**, then **`claude`** Sonnet (say so in one line)).<br>**Dev Major:** brand-new scripts/tools → **Full Dev pipeline** (`Step 1→3`, review `agy-neon`); existing files → **`agy`** (fallback **`agy-sonnet`**, then **`claude`** Sonnet (say so in one line); review **`agy-sonnet`** — if blocked, `claude` reviews; if a Claude model (`agy-sonnet` or `claude`) authored the fix, `agy-neon` reviews instead; ask only when none can run; never `Dev Step 1` / `ds-flash`).<br>*(UX choice → UX Step 5b; `tokens.json` values → `agy-sonnet` → `claude`.)* |
| **Critical ★** | `tokens.json` structure (`UI #4 ★`) **or** hard bugs still failing after High / 3 Dev rounds (`Dev #4 ★`) | **`agy-opus` ★** (fallback **`claude-opus`**) — always ask first; never auto-triggered or auto-dropped below Opus. |

UI fixes use this table's fallbacks, **never** UI Step 6's `agy → claude` auto-fallback. Fix stages: `references/bug-fix-pipeline.md`.

**Verification (worker only, Standing Rule #11):** reproduce before fixing, rerun same repro after, paste output:
- Minor: read code path; no browser/screenshots. Medium/High: project E2E/probe command (High/3D adds one build).
- Doc/rule-only: `git diff --stat` (targets only) + a `grep` check or quoted lines showing the new rule text, with no duplicate copies.
- `global/bin/`: matching `global/bin/tests/` (`bash global/bin/tests/test-*.sh` / `python3 -m pytest global/bin/tests/`).
- `global/scripts/`: matching `global/scripts/test_*.py` (`unittest` / `pytest`).
- `global/bots/`: `python3 global/scripts/soulgen.py --out-dir /tmp/soulgen-check` + `python3 -m unittest global/scripts/test_soulgen.py` (never overwrite live `~/.orca/bots` or `~/.hermes` from a worktree).
- No repro command (only then): `not verified: <why>`, never bare pass. Browser/screenshots only on user visual QA request or unexplained scripted check failure.

**Review (separate read-only worker on every fix, Minor included):** Minor = `ds-flash`; Medium+ = `references/bug-fix-pipeline.md` Stage 5. Run fix, diff, and review in one shell call (Standing Rule #11), e.g.:
`delegate glm-flash "<note>" --out <summary> --task <id> --edit && mkdir -p .pipeline/pending && git add -N . && git diff > .pipeline/pending/<run>.diff && critique .pipeline/pending/<run>.diff --only ds-flash --role dev --task <id>`
Reviewer fails any pass lacking pasted verification output. Findings never auto-applied; rounds follow Standing Rule #12.

Pre-flight/go: Standing Rule #11. Triage rules: unsure Minor/Medium → Medium; escalate only when one item exceeds tier criteria; fill `cause:` only if reported (else `"worker finds"`):
- `[<Role> / minor (glm-flash)] — <1–2 spots in file>, cause: <line/value or "worker finds">, revert: 1 line`
- `[<Role> / medium (agy-med)] — <animation/state or 2–3 components>, cause: <module/state or "worker finds">`
- `[<Role> / high | critical ★] — <reason>, route: <agy | Dev Step 1→3 | agy-opus ★>`

### Re-entry maps

Moved verbatim to `references/re-entry-maps.md` (Product, UX, UI, Dev tables).

### Scoping rule
- Stale only what uses the changed part (§7): token → only screens using that token (code search, never guess) · PRD wording → nothing downstream · one UX finding → only flows/screens citing its ID · one feature → only its tests and review.
- Upstream steps reopen only when user sends work back. Log every re-entry: entry step, reason, steps run/skipped, newly stale items.

### Approval of touch-ups
- User approves DIFF only (artifact stays approved), unless patch changes a critical artifact in substance (PRD decisions/scope, token structure) — then ask user to re-approve whole artifact.
- `claude-opus` never runs on touch-ups unless ★ or user asks. §4–§5 apply to every command and re-entry.

## Path B: contributor branches (muse/*, claude/*)

Moved verbatim to `references/path-b.md`. Read only when integrating a contributor branch.

## Dry runs (observation-only)

- Record every mismatch as one line in `.pipeline/observations.jsonl`: `{expected, happened, classification}` — classification is `code bug in pipeline-log.py`, `skill-following issue`, or `to classify after run`. Do NOT patch code or SKILL.md mid-run, even when the bug is obvious; fixing during the run destroys the evidence the user asked for.
- Post-run: split findings, get approval, fix code via Dev pipeline and skill issues as PROPOSED `SKILL.md` wording (never edit `SKILL.md` unapproved), fix `pipeline-log.py` in place (no `'UPDATE:'` notes), and rerun from scratch. Procedure: `references/dry-run-procedure.md`.

## Maintenance

Read `references/maintenance.md` before editing `SKILL.md` or any file in this skill.
