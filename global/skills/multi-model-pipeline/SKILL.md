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

Run a project or Product/UX/UI/Dev step. Order: Product → UX → UI → Dev (user approves each end). After "go", follow §4 (recommended option, 1-line switch report, ask only §6 #11 exceptions).

## Quick map (orchestrators read this first)

- Job: §6 #11; Models: §3; Existing-file bugs/tweaks: §8 `Bug triage`; `codex` override: §3; Failures: §4.
- Raw research → paid models (`Data rule`); `--redacted` only with `--web` (Product/UX desk research).
- Read `references/` only as needed: `bug-fix-pipeline.md`, `invoking-workers.md`, `run-log.md`, `commands.md`, `re-entry-maps.md`, `path-b.md`, `dry-run-procedure.md`, `maintenance.md`, `figcraft.md`.

## 1. Models

| Alias | Model | Plan | Effort | Tier |
|---|---|---|---|---|
| ds-flash | DeepSeek V4.1 Flash (`deepseek-v4.1-flash`) | OpenCode Go | Default | Cheap |
| hy4-flash | Hy4 Flash (`hy4-flash`) | OpenCode Go | Default | Cheap |
| glm-flash | GLM-5.3-Flash (`glm-5.3-flash`) | OpenCode Go | Default | Cheap |
| luna-oc | GPT-6 Luna via OpenCode (`gpt-6-luna`) | OpenCode Go | Default | Cheap / Raw |
| agy-med | Gemini 4 Hydrogen (`gemini-4-hydrogen-medium`) | Google AI Pro | Medium | Medium UI / light research |
| agy | Gemini 4 Hydrogen (`gemini-4-hydrogen-high`) | Google AI Pro | High | Medium |
| agy-neon | Gemini 4 Neon (`gemini-4-neon-high`) | Google AI Pro | High | Medium+ |
| agy-sonnet | Claude Sonnet 5.5 (`claude-sonnet-5-5-medium`) | Google AI Pro | Medium | High |
| agy-opus | Claude Opus 5.5 (`claude-opus-5-5-medium`) | Google AI Pro | Medium | Highest |
| gem-app | Gemini 4 Neon via Gemini app (`gemini-app-cli`, a bot account in the AI Pro family plan per machine: one for the Mac, one for the Hermes VPS; skipped where not installed) | Google AI Pro (family) | Default | Medium+, read-only fallback |
| codex | GPT-6 Luna via Codex | ChatGPT Go | Default | Medium |
| claude | Claude Sonnet (`sonnet`) | Claude Pro | Normal | High |
| claude-opus | Claude Opus (`opus`) | Claude Pro | Normal | Highest |

Value Score (`Task Performance / Total Cost`) order: Cheap `ds-flash` (code), `hy4-flash` (Product/UX swarms + critiques), `glm-flash` (coding/tests/critiques), `luna-oc` (extraction, raw swarms/merges); Medium `agy` (exec/UX #5) → `agy-neon` (PRD merge, Dev review) → `codex` (in quota); High `agy-sonnet` (Antigravity Claude pool) → `claude`; Highest (★) `agy-opus` → `claude-opus`. Every §1 model is paid; never add free models without updating `Data rule`.

## 2. Case priority

★ = highest-quality bar; never skimp.
- Medium: Cheap (`ds-flash`/`glm-flash`/`luna-oc`) or Medium (`agy-med`/`agy`/`agy-neon`/`codex`).
- High: stops at High (`agy-sonnet`/`claude`).
- Critical (★): ends with `agy-opus`/`claude-opus`.

## 3. Pipeline

∥ = parallel. Swarms = base pair + optional 3rd worker; `max-workers` (`models.env` in Orca) sets count (default 2). Exceptions: Dev #1 fixed pair (code/tests); UI #6 defaults 1 worker (optional 2nd `agy` on complex screens).
Artifacts: Product → `PRD.md`; UX → `ux-synthesis.md`; UI → `tokens.json` + screens; Dev → `code` + `review.md`.

**Standing override (until `codex` resets ~2026-12-15 15:24):** non-PII/redacted `codex` steps (`Product #4` PRD merge, `Dev #3` review) use `agy-neon` (`gemini-4-neon-high`); `Path B`/`fix` on PRD/UX docs use `luna-oc` (log `fallback: <alias> (standing, codex quota)`, no park/ask). After reset: try `codex` first (split Product #4/Dev #3 with `agy-neon`) and tell Ivan.

### Product (critical) → PRD.md
| # | Role | Primary | Fallback list |
|---|---|---|---|
| 1 | Swarm ∥: problem hypotheses, users, risks | hy4-flash + luna-oc, third glm-flash | agy → agy-sonnet |
| 2 | Draft framing from swarm | ds-flash (codex when reset) | agy → agy-sonnet → agy-neon → claude |
| 3 | Critique ∥ | hy4-flash + glm-flash | agy → agy-sonnet |
| 4 | Merge: brief, scope, PRD, acceptance criteria | agy-neon (codex when reset) | agy-sonnet → claude |
| 5 | Review | agy-sonnet | agy-neon → claude (skip any that wrote #4; ask user if none left) |
| 6 | Polish ★ | agy-opus | claude-opus → ask user |
| 7 | Approve | user | |

#### Product rules
- `critique <file> --task <task-id>`; revise via `docs/product/critiques/`. One `critique` call runs both critics: call it once per draft, never once per model.
- Small factual doc typos: fix yourself (§6 #11); decisions → "Open decisions" with options.

### UX (high; Big tasks = critical) → ux-synthesis.md
Small tasks (a new small doc only; small research follows #1 `Small`): `agy-sonnet` (fallback `agy-neon → claude`) 1 pass → user approves. Changing an existing Product/UX doc (reword, add a column or descriptions, restructure) is never a Small task: an edit (nothing new to find) is `fix` (§8, PIPE-073); a revision (new findings or research, or conclusions change) re-enters #1 → #3 → #4 (+ #6 if Big) at its proposed size (PIPE-078).
| # | Role | Primary | Fallback list |
|---|---|---|---|
| 1 | Discover + Define research: desk/competitors, public sources, URL/claim (only if gaps) | Small: agy-med · Normal: agy · Big: claude-opus --web --redacted ∥ agy-neon (full scope each) | Small: agy → claude · Normal: agy-neon → claude · Big: Opus side claude-opus → agy-opus → claude (approved drop to claude), Neon side fails → Opus side continues alone; every research model searches the web (Claude models via `--web --redacted`; agy models with their own search, no `--web`); if none left: ask |
| 2 | Swarm ∥: extract candidate insights, split by source; each insight keeps its source ID + link | hy4-flash + luna-oc, third glm-flash | agy-sonnet → agy-neon → claude |
| 3 | Draft Discover + Define: research synthesis, users & journeys, problem statements + HMWs, competitive analysis + gaps, opportunity ranking, positioning input (IDs; read originals) | agy-sonnet | agy-neon → claude |
| 4 | Critique ∥ | hy4-flash + glm-flash | luna-oc |
| 5 | Merge Define: final problems/HMWs, opportunity ranking (cite finding IDs) | agy | agy-sonnet → agy-neon → claude |
| 5b | Develop + Deliver: solution exploration, intervention concepts, product logic + assumption register, IA + screen list, user flows w/ real copy, validation findings, solution prioritization (cite finding/HMW IDs) | agy-neon | agy-sonnet → claude |
| 6 | Polish ★ (Big only) | agy-opus | claude-opus → ask user |
| 7 | Approve | user | |

#### UX rules
- Follow `ux.md` (Discover→Define→Develop→Deliver); `ux-synthesis.md` sections name their Notion page. Propose a task size (`small`/`normal`/`big research`) first, wait for OK; this includes revisions of existing UX docs (edit vs revision: §3 UX intro).
- Size: `small` = one claim or one section; `normal` = check or extend sources already in the docs; `big research` = find new studies for open gaps, or rewrite a page's conclusions.
- If the proposed size is lower than an earlier size for the same task, say so on its own line with the reason (e.g. "Size: normal, lower than the earlier big, because it only checks 2.1's studies") (PIPE-080).
- User runs real-user concept/usability tests; test builds via Dev, results → #5b (`references/re-entry-maps.md`); PRD = Product.
- Critics: both assigned §3 critics via `critique <draft> --role ux --task <id>` (∥, §6 #12 verdicts, `--prev <critique>` on re-review), then revise; never plain `delegate`. One call runs both critics: call it once per draft, never once per model (a second call on the same draft is refused). Disputed claims → worker verifies (§6 #11).
- Desk research (§3 UX #1): all sizes run via `delegate` (Orca and Hermes). agy models search with their own web tools (the task says "search the web"); always pass `--web --redacted` (it gives any Claude fallback web access) and `--timeout 1200`. Inputs are public only (no raw research/participant details: `--redacted` does not guard agy). Every source records link, author, year, peer-reviewed or not, key quote.
- Small factual doc typos: fix yourself (§6 #11); product questions → "Open decisions" with options.

### UI → tokens.json + screens
| # | Role | Case | Primary | Fallback list |
|---|---|---|---|---|
| 1 | Moodboards (optional App/Orca helper: agy / agy-neon + image-generator) | | user | |
| 2 | 2–3 visual directions → user picks | High | agy-sonnet | agy → claude |
| 3 | Design system draft | Critical | agy-sonnet | agy → claude |
| 4 | Design system polish ★ + lint script | Critical | agy-opus | claude-opus → ask user |
| 5 | Pilot screen → user approves | High | agy-sonnet | agy → claude |
| 6 | Swarm ∥: remaining screens, by screen | Medium | luna-oc (1 base worker default; optional 2nd agy on complex screens) | agy-sonnet → agy → claude |
| 7 | Design QA | | user | |

#### UI rules
- `tokens.json` includes font source (provider + link) so every screen loads same fonts. Never state a contrast ratio without computing it: run a script, record the number (no estimates).
- Screens step gets only: tokens, spec, approved pilot, screen brief (+ `--skill` files); build 1 screen at a time until user checks first against pilot.
- Screen drift: fix what user names; if still failing, escalate per §6 #11 (ask only if UX choice/no allowed model left; never rebuild yourself).
- No model critique for UI (`critique` forbidden); user reviews and does Design QA (talking through ≠ review step, never logged).

### Dev → code + review.md
Small new features: `glm-flash` builds + Step 2 fix loop (fallback `agy → agy-sonnet → claude`) → user approves. Existing-code bugs/tweaks never route here (§8 `Bug triage`).
| # | Role | Case | Primary | Fallback list |
|---|---|---|---|---|
| 1 | Swarm ∥: code / tests, per feature | Medium | ds-flash (code) + glm-flash (tests) | agy → agy-sonnet → claude |
| 2 | Build/test fix loop, max 3 rounds (build failures only; bugs → §8) | Medium | glm-flash | agy → agy-sonnet → claude |
| 3 | Review: security + PRD acceptance criteria | High | agy-neon (split with codex when reset) | agy-sonnet → claude |
| 4 | Hard bugs / still failing after 3 rounds ★ | Critical | agy-opus | claude-opus → ask user |
| 5 | Approve | | user | |

#### Dev rules
- New builds: build → review → build and tests until green → polish → tests again. Bug fixes/tweaks: §8 `Bug triage` only (no polish unless Critical ★).
- Review: `critique <changed file or diff> --task <task-id>` w/ §3 Dev reviewer. Any read-only review via `delegate` gets the changed files plus a diff (`git diff > .pipeline/pending/<task-id>.diff`) as `--in` and reviews only the change; never "find what you need" (slow; `delegate` warns).
- Failing tests: delegate to §3 fix-loop model (`--edit --fallback "<§3 fallback list>"`; UI fixes → §8 UI bug triage; `claude` is the last fallback, 1-line switch; template: `references/invoking-workers.md`).
- Polish / hard bugs (★): delegate per §3 Dev (`--out docs/dev/<task-id>-polish.md --task <task-id> --edit --star`), rerun build/tests, log commands/results.

Bots: CLI workers (`codex`, `claude`, `agy`, `agy-neon`, `agy-sonnet`, `agy-opus`) via `delegate` pass §3 fallback list verbatim as `--fallback "<space-separated aliases>"` (no `→`/notes/flags; never reordered/invented), + `--star` on ★. `delegate --web` works with `claude`/`claude-opus` and agy models (agy search with their own tools; `--web` turns on Claude web tools for any `claude` fallback and the `--redacted` guard); fallbacks may mix both.

**Worker results (PIPE-067; summary-only reads and `review-round` are an Orca trial: Hermes keeps reading full files and running round 2 by hand until Ivan enables them):** every `delegate` run prints a `SUMMARY` (status, gist, needs Ivan, open) and `READ FULL: yes|no`; `critique` prints `READ FULL` per critic. `READ FULL: no` → move to the next sub-step inside the same step (e.g. draft → critique → revise) on the summary alone. `READ FULL: yes` → read the full file before deciding. At the §8 stop after each step, read the full output before writing Ivan's summary. Always read the full file when you show Ivan content, or when he asks about, discusses or challenges a step's results; never answer him from the summary. Fixed steps run as one call: swarm steps (Product #1, UX #2) via `swarm "<instr>" --aliases "<§3 swarm aliases>" --out <merged.md> --task <id> --role <r> --in ...`; a round-1 critique fail on a single-file draft via `review-round <draft> --critique <failed critique> --fixer <§3 author alias> --task <id> --role <r> --fallback "<§3 list>"` (Dev diffs stay manual); Notion MCP results are read with `notion-md <tool-output file> [--out f]`, never hand-written parsing. `critique` puts the reviewed file (and `--prev`) in the critics' prompt when under 60 KB, so they skip file reads (PIPE-068); pipeline `delegate` steps never pass `--inline` (War Room only). Instructions longer than one line, or with quotes or backticks: write them to `/tmp/pipeline-instr/<task>.md` with your file tool (outside the repo, so nothing to commit) and pass `@/tmp/pipeline-instr/<task>.md` as the instructions to `delegate` or `swarm` (PIPE-069); never build them with shell quoting or heredocs.

## 4. Fallbacks

**Default after "go" (§6 #11):** pick recommended model (first in step's fallback list not failed and not author), report switch in 1 line.

**With `--fallback`:**
- Quota/limit: save per-pool "blocked until" note (parsed reset time, cap 30m), use next model; retry original & clear note once time passes. Pools: `agy-gemini` (`agy`, `agy-med`, `agy-neon`), `agy-claude` (`agy-sonnet`, `agy-opus`).
- `gem-app` (PIPE-074) is added by `delegate` itself right after the last agy model on read-only, non-★ steps that have `--in` files, or that search the web (then it runs one `gemini-app search`: 16 KB in all incl. the prompt, no images, Product/UX need `--redacted`); folder or link inputs skip it. Never list it by hand; `critique` refuses it. One call at a time, no gap or daily cap (PIPE-079); never retried; a quota error blocks it until Google's reset; blocked 7 days on any sign-in/terms/"unusual activity" error (tell Ivan). Kill switch: `GEM_APP_OFF=1`.
- Temporary error (overload/5xx): retry once, then next model for that call. Timeout: no retry, next model. While a next model is left, each model keeps back half the remaining `--timeout` (max 300s) for it; a step that needs one model for longer passes a bigger `--timeout`.
- Read-only steps run workers in plan mode (no commands). A step that must run commands or tests (build, e2e, smoke test) uses `--edit`.
- Guards: ★ never drops below Opus (`agy-opus`, `claude-opus`); ask if none left. Log and report every switch (either direction); never ask.
- `--fallback` validation: `agy-neon` is **read-only** (rejected on `--edit`); never put `agy-neon` in fix/build `--fallback` (use `agy → agy-sonnet`, or `agy-sonnet`). Piped via `tail`, rejected-fallback exits 0: check task log, never exit code alone.

**Group, critic, Claude limits:**
- Parallel-group failures: take recommended group option in 1 line (phases run sequentially; never collect decisions across pipeline).
- Swarm worker fails: continue with fewer workers in 1 line while at least 2 succeeded; with only 1 left, rerun the failed one with its §3 fallback (`swarm` stops below 2); ask only per §6 #11.
- 1 critic of pair fails: rerun once with next reviewer in 1 line; ask only if none left; never silently keep 1 critic.
- Claude limit: non-★ `claude` → next allowed model in 1 line; ★ (`claude-opus`) → `agy-opus` or wait for reset; ask if none left.

Ask-exception prompt format (only when §6 #11 asks — Critical ★ or no allowed model left; never on normal post-"go" fallbacks):

```
[Parked · <Phase> · <Feature/Task> · Step <#>: <role> · <round if loop>]
<model> failed (<reason>, resets ~<time if known>) · inputs <unchanged | CHANGED>
Options: <available allowed model(s), if any> · wait for <model> reset (<time or time unknown>) · skip · type a model
```

- If inputs changed, offer "rerun from start" instead of reusing prior choices.
- Show reset time when known (`wait for reset (time unknown)` if not); when an ask exception still has an allowed fallback (e.g., `★` `claude-opus` → `agy-opus`) and reset is >30 min away, recommend the fallback over waiting.
- "Skip" on a worker: the swarm continues with fewer workers (at least 2; `swarm --min 1` if Ivan skips down to 1). On a solo step: the step waits.

## 5. Parking and resume

Parked step saves: original inputs + file hashes, partial outputs (finished workers), Dev branch + commit + fix-loop round count, triggering prompt, run decisions (models run). Only parked step waits; independent work continues. Resume uses the §4 ask-exception prompt format when asking (no separate interactive mode); compare input hashes on resume, warn and offer rerun if changed; never rerun silently from scratch.

## 6. Standing rules

1. Fallback order: the step's §3 or `Bug triage` list sets the order; only where no list is given: agy Claude (`agy-sonnet`/`agy-opus`) → agy Gemini → `claude`/`claude-opus`. Gemini = `agy-neon` on read-only steps, `agy` on `--edit` steps (`agy-neon` is read-only). ★ never drops below Opus. Otherwise fallbacks never go down unless user chooses.
2. Critics/fallbacks never check own work; author check compares model families (`agy-sonnet`, `agy-opus`, `claude`, `claude-opus` = Claude family; `agy`, `agy-med`, `agy-neon`, `gem-app` = Gemini family; skip a family if it wrote the work).
3. Model after swarm checks original evidence, not just swarm output.
4. Opus (`agy-opus`, `claude-opus`) runs only on ★ steps and Big UX #1 research; `agy-opus` `--edit` only on ★; `agy-sonnet` may `--edit`. Before asking or escalating to Opus (`★`), finish non-Opus checks/rounds and batch all unresolved questions and evidence into one Opus pass.
5. Raw interviews go to paid models only (`Data rule`; all §1 models are paid).
6. Tests change only with reviewer approval (`codex` or `agy-neon`) in Dev #3.
7. Claude runs at normal effort, never max; log model that actually ran.
8. UI Design QA: remind user to check first 2–3 screens closely against pilot.
9. Code changes made only by step's assigned model; non-assigned bot never edits source files.
10. Repo binding (`repo-guard`):
    - Run `repo-guard check` before git actions (commit/branch/push/PR); `delegate --edit` enforces it (exit codes/`--no-guard`: `references/invoking-workers.md`).
    - Never edit/commit/push on non-zero exit. Unbound → ask once (`"Paste the repo link, or say 'no repo'."`); bots never create repos; on link + yes, clone `~/code/<repo>` if missing + `repo-guard bind --set-active` (`references/invoking-workers.md`); non-repo work continues.
    - Orca terminal (`ORCA_AGENT_SESSION_ID` set): Orca project/worktree is binding; `repo-guard` skips with 1-line `delegate` note.
11. Orchestrator scope (Orca/Hermes orchestrators & delegating bots; canonical `"Orchestrator scope:"` line in `global/standards/app-AGENTS.md`):
    - Pre-flight (≤8 lines): 1-line restatement + 1 triage line/item; post worker note to user only for builds/Medium+ (goal, diffs from user msg, done-when; Minor workers still get full note); never repeat user msg; no extra sections (gates/plans/risks); blocker = 1 line.
    - Wait for "go" after pre-flight on builds/fixes/changes (lookups start same turn; `"go"`/`"just do it"` = approval), and before deleting data, uninstalling, restarting gateway, or pushing/merging (`main` merges always need approval). Unclear → 1-line ask, fold answer in.
    - After "go", never ask pipeline questions; take recommended option in 1 line (unrun review → rerun once with next reviewer; round limit → +1 tier). Ask only for Critical ★, deleting data, merges, UX choices, or no allowed model left.
    - Explicit "go"/push/merge/delegate approves it; verify real capability before saying impossible (`"never push unless asked"` approves when asked; report guard msg if blocked). Framing: ≤1 search to locate file.
    - Worker note: goal, symptom, expected, file/line, exact change, check cmd (only if user/worker report gives each), constraints, done-when (research: question + scope, never expected answer). Add: `"Reproduce first. After the fix, rerun the same repro and paste its output. With no repro command, write not verified: <why>."` New/changed code also runs repo-root tests + 1 bad-input case, pasting both.
    - Fixes chain fix, diff, review in 1 shell call (§8 Review).
    - Product/UX doc typos: orchestrator may fix small factual typos (date/name/number/link/spelling; app-repo Product/UX sync to Notion on "push" per `app-AGENTS.md`), never substance/decisions/scope/code; log in task log.
    - Report: `Step · Model` + ≤5 lines (ran, model, files, repro, verdict); fail → #12; stop.
12. Review rounds (Product, UX, UI fixes, Dev; via `critique` + `delegate`):
    - Critiques label `[BLOCKING]` / `[FOLLOW-UP]` and end `VERDICT: pass|fail`; only `[BLOCKING]` fails. Follow-ups never start a round; record them in the critique/task log instead of adding to `todo.py`.
    - Round 1 fail → round 2 runs on same model WITHOUT asking ("wait for go" exception), fixing `[BLOCKING]` only, via `critique <round diff or new draft> --prev <round-1 critique>`.
    - 2 consecutive fails on 1 model → `delegate` refuses 3rd (exit 10, `ROUND LIMIT`); auto-escalate 1 tier in 1 line (§4/#11); ask only for Critical ★. Escalating/passing resets count. `--force-round` only when user says so.
    - User alone decides merges, Notion/publication, scope cuts; escalation follows #11.

## Data rule

Raw research (interviews, participant details) goes only to paid models: `claude`, `claude-opus`, `codex`, `luna-oc`, `ds-flash`, `hy4-flash`, `glm-flash`, `agy*`, `gem-app` (Gemini Apps Activity off on its account). All §1 paid; never add free models without updating this rule.

## Across roles

- Same feature: Product → UX → UI → Dev sequentially (each needs prior approval).
- Parallel: independent work (Dev setup during Product, design system during UX research, different features/projects).
- Skills (PIPE-075): worker skills live in `global/skills-vendor/` (linked into every worker by `skills-link`, Mac and VPS); the orchestrator names them per step with `delegate --skill <name>` (repeatable; adds the SKILL.md as an input, so `gem-app` gets it too; spec, `tokens.json` and approved pilot win over any skill). Defaults: Product #2/#4 `create-prd`; UX #2/#3/#5/#5b `user-research research-synthesis`; UI #2/#3 `impeccable antislop-ui`; UI #5/#6 `impeccable antislop-ui mobile-native` (`critique` gives both critics the same defaults: Product `create-prd`, UX `user-research research-synthesis`; `critique --skill <name>` replaces them; Dev reviewers use their own installed skills). OpenCode (Mac) only lists 5 skills to its bots and workers (`multi-model-pipeline graphify ponytail orca-cli orchestration`, PIPE-077), so pass any other skill with `--skill`. `gem-app` on UI/Dev also gets ponytail and `graphify-out/GRAPH_REPORT.md` (may be stale). graphify is not vendored (its skill differs per platform: `graphify install --platform <p>`); workers only query `graphify-out/`, never rebuild it (Ivan's call).
- FigCraft (`.figcraft` files): only when a step needs one, read `references/figcraft.md` first; never probe aliases for FigCraft (PIPE-073).

## 7. Run log

`.pipeline/` is sole truth for status/back/staleness/resume; every in-scope step uses `pipeline-log.py` (`append-run`/`set-state`/`park`/`resume`/`status`; never hand-edit `state.json`/`runs.jsonl`; formats/staleness: `references/run-log.md`).
- **Scope:** tracks full phase runs (§3) and fixes changing approved shared artifacts (`tokens.json`, `PRD.md`, `ux-synthesis.md`); other fixes, `fix <file>`, routine edits log only to `docs/logs/<task-id>.md` (`delegate`).
- Worker `--edit` updates working tree directly and saves `.pipeline/pending/<run_id>.diff` (tracked or not) pre-approval for `critique` only (never applied, not sha256-checked on ship).
- On "ship": deploy if applicable, commit on fix branch, update state; no `git apply`, re-verify, or re-reading (§6 #11).
- Never auto-apply `VERDICT: fail` findings: fixes are a NEW worker run (§6 #12).
- Dry runs: observation-only (`## Dry runs`/`references/dry-run-procedure.md`); never log unproduced outputs (`outputs []`, `output_hash null`).

## 8. Control mode: manual, non-linear

§3 tables are NEW-work defaults only; pipeline never self-advances; user can run/rerun/go back anytime.

### Behaviour
- Stop after EVERY step, show short summary + output file, suggest next step, wait (`Bug triage` batch = 1 step: tiers run sequentially, stops once verified; ★ and Full Dev stop at own gates). Never run next step uncommanded.
- Every step reads inputs from files, writes output to file; record input hashes and refs (§7).

### Run types
- Full: steps 1→N (new work); Touch-up: owning step only, PROPOSE downstream steps that use its output (wait for user); Rework: on rejection, re-enter owning step + propose downstream steps. Each touch-up/rework is a logged run.

### Commands
Syntax (`status`, `run`, `back`, `fix`, `next`) and `[Re-entry]` format: `references/commands.md`.
- `fix` routing: existing UI/code bugs → `Bug triage`; brand-new feature/screen only → `ds-flash`; PRD/UX docs (an edit to an existing Product/UX doc: reword, add a column or descriptions, restructure, nothing new to find; a UX revision with new findings or research goes to UX #1 → #3 → #4 instead, §3 UX) → `codex`, one pass (§3 override; app-repo Product/UX sync to Notion on "push" per `app-AGENTS.md`); `tokens.json` values → `agy-sonnet` (fallback `agy → claude`). Change only what asked, show diff, user approves/rejects.
- Uncommanded problem report: propose entry via `references/re-entry-maps.md`.

**Bug routing — one rule.** `state.json` phase sets only WHO owns a defect (`ui.*` → UI bot, `dev.*` → Dev bot; no phase → UI visual, Dev behaviour). `Bug triage` ALWAYS picks the model for any existing UI/code defect/tweak in any phase (changes to existing Product/UX docs follow `fix` routing above); §3 tables (Dev #2, UI #6, "Small tasks") and user/profile preferences never pick a bug's model/tier.

**product-workspace routing:** follow `references/bug-fix-pipeline.md` (triage → 1 edit+verify run incl. broken tests → 1 read-only review → report; every tier reviewed, incl. new scripts/tools; never §3 Dev build swarm or spec file):
- Start from a product-workspace tab in a worktree off `main`, never from an app workspace tab; `delegate --edit` refuses the main checkout on `main` and fails a step that changes it from another repo.
- `Minor (glm-flash, fallback agy)`: 1–2 isolated wording/config spots, no behavior change.
- `High (agy, fallback agy-sonnet)`: everything else on existing files: multi-file rule/doc edits, any `global/bots/`, `global/bin/`, `global/scripts/` change, cross-file behavior changes (review per `Dev Major` / `bug-fix-pipeline.md` Stage 5, park & ask only if none left; never `Dev Step 1`/`ds-flash`). New scripts/tools → `Dev Step 1→3` (review `agy-neon`). No Medium tier here.
- `Critical ★ (agy-opus)`: structural/safety rules or hard failures after `High`.

### Bug triage: Minor vs. Medium vs. High vs. Critical ★
§6 #9 applies to every bug (all fixes via `delegate`). **`ds-flash` is ONLY for brand-new features/screens (Step 1 / initial Step 6): never delegate existing-file fixes/tweaks to `ds-flash`, and never route UI fixes through §3 Step 6.**

- Triage **per item** (never bundle into `>3`-component High or blanket-promote Minor). Mixed tiers split **automatically** (never ask): **Minor** first (`glm-flash`), then **Medium** (`agy-med --fallback "agy-sonnet"`), sequentially on same file (never 2 parallel writers). Same-tier items on 1 file = **1** `delegate` call; different tiers stay separate.
- Choice between two valid behaviors: escalate to UX/user first instead of guessing.

| Tier | Objective Scope & Examples | Model & Escalation |
|---|---|---|
| **Minor** | **All true:** 1–2 isolated static CSS/markup/copy spots (`color`, `background`, `padding`, `width/height`, `crop`, `z-index`, static text) or 1-spot plain JS bug; exact line/cause known; repro `<1 min`; existing tokens/pattern; no animations/audio/3D/auth/data/UX choice & safe 1-line revert | **`glm-flash` only** (max 2 passes; no `ds-flash`). 2 fails/quota → `agy` (Dev, product-workspace) or `agy-med` (UI) in 1 line (§6 #11). |
| **Medium** (UI only; Dev and product-workspace skip it: non-Minor → High `agy`) | **Any (no High/★):** UI animations/transitions/timing curves; visual handoff states (`hover`, `pressed`, `disabled`, `loading`, `empty`, `dark mode`, `375px` mobile); 2–3 UI components/files or 1 shared component; deterministic repro matching pilot | **`agy-med`** `--fallback "agy-sonnet"` (`tokens.json` values: `agy-sonnet --fallback "agy claude"` directly). Misses → **UI High** row (`agy` → `agy-sonnet` → `claude`) in 1 line. |
| **High** | **UI High:** `>3` UI components/files (single item), pilot/visual direction flaw, or still broken after Medium (`agy-med`)<br>**Dev Major:** cross-layer, 3D, audio, auth, user data, API, intermittent, device-only (e.g. iOS Safari) | **UI High:** **`agy`** (fallback **`agy-sonnet`**, then **`claude`** Sonnet in 1 line).<br>**Dev Major:** new scripts/tools → **Full Dev** (`Step 1→3`, review `agy-neon`); existing files → **`agy`** (fallback **`agy-sonnet`**, then **`claude`** Sonnet in 1 line; review **`agy-sonnet`**, else `claude`, or `agy-neon` if Claude authored; ask only if none left; never `Dev Step 1`/`ds-flash`). *(UX choice → UX #5b; `tokens.json` values → `agy-sonnet` → `claude`.)* |
| **Critical ★** | `tokens.json` structure (`UI #4 ★`) or hard bugs failing after High / 3 Dev rounds (`Dev #4 ★`) | **`agy-opus` ★** (fallback **`claude-opus`**); always ask first, never auto-triggered or dropped < Opus. |

UI fixes use this table's fallbacks, **never** UI #6's `agy → claude`. Fix stages: `references/bug-fix-pipeline.md`.

**Verification (worker only, §6 #11):** repro before fix, rerun same repro after, paste output (`not verified: <why>` only if no repro cmd; never bare pass; browser/screenshots only on user visual QA request or unexplained scripted failure):
- Minor: read code path (no browser/screenshots); Medium/High: project E2E/probe (High/3D +1 build).
- Doc/rule-only: `git diff --stat` (targets only) + `grep`/quoted lines showing new rule, no duplicates.
- `global/bin/`: `global/bin/tests/` (`test-*.sh`/`pytest`); `global/scripts/`: `test_*.py`; `global/bots/`: `soulgen.py --out-dir /tmp/soulgen-check` + `test_soulgen.py` (never overwrite `~/.orca/bots` or `~/.hermes` from worktree).

**Review (separate read-only worker on every fix, Minor included):** Minor = `ds-flash`; Medium+ = `references/bug-fix-pipeline.md` Stage 5. Chain fix, `.pipeline/pending/<run>.diff`, and `critique` in 1 shell call (§6 #11; example: `references/invoking-workers.md`). Reviewer fails passes lacking pasted verification output. Never auto-apply; rounds follow §6 #12.

Triage (§6 #11): unsure Minor/Medium → Medium (Dev/product-workspace: → High); escalate only if 1 item exceeds tier; fill `cause:` only if given (else `"worker finds"`):
- `[<Role> / minor (glm-flash)] — <1–2 spots in file>, cause: <line/value or "worker finds">, revert: 1 line`
- `[<Role> / medium (agy-med)] — <animation/state or 2–3 components>, cause: <module/state or "worker finds">`
- `[<Role> / high | critical ★] — <reason>, route: <agy | Dev Step 1→3 | agy-opus ★>`

### Re-entry maps

Moved verbatim to `references/re-entry-maps.md` (Product, UX, UI, Dev tables).

### Scoping rule
- Stale only what uses changed part (§7): token → screens using it (code search, never guess); PRD wording → nothing downstream; 1 UX finding → flows/screens citing ID; 1 feature → its tests/review.
- Upstream steps reopen only when user sends work back. Log every re-entry: entry step, reason, steps run/skipped, newly stale items.

### Approval of touch-ups
- User approves DIFF only (artifact stays approved), unless patch changes critical artifact in substance (PRD decisions/scope, token structure): ask user to re-approve whole artifact.
- `claude-opus` never runs on touch-ups unless ★ or user asks. §4–§5 apply to every command and re-entry.

## Path B: contributor branches (muse/*, claude/*)

Moved verbatim to `references/path-b.md`. Read only when integrating a contributor branch.

## Dry runs (observation-only)

- Observation-only: record every mismatch as one line in `.pipeline/observations.jsonl` (`{expected, happened, classification}`); never patch code/`SKILL.md` mid-run, even when bugs are obvious.
- Change no file until the run is finished and summarized; if something blocks the run, stop and ask.
- Post-run (`references/dry-run-procedure.md`): get approval, fix code via Dev pipeline (in place, no `'UPDATE:'` notes), propose `SKILL.md` wording (never edit unapproved), rerun from scratch.

## Maintenance

Read `references/maintenance.md` before editing `SKILL.md` or any file in this skill.
