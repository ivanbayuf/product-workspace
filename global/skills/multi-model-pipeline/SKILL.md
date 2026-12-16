---
name: multi-model-pipeline
description: "Run the multi-model Product → UX → UI → Dev pipeline."
version: 2.0.0
author: Ivan Bayu
license: MIT
metadata:
  hermes:
    tags: [pipeline, orchestration, multi-model]
    category: pipeline-roles
---

# Multi-model pipeline (v2: guardrails, principles, judgment)

PIPE-082. The previous rule-based version is tagged `pipeline-v1-backup-2026-12-08`; `docs/dev/PIPE-082-removal-map.md` says where each old rule went.

## How this works

Three layers:
1. **Guardrails:** fixed. Never decided case by case. Most are enforced by code.
2. **Principles:** how you decide everything else.
3. **Judgment:** you choose size, steps and models, show them in the pre-flight, then start without waiting (feedback waits for "go", G1).

The **model menu**, **playbooks** and **lessons** below are information to decide with, not rules to obey. When they don't fit a case, use the principles and say why in the pre-flight.

## 1. Guardrails

| # | Guardrail | Enforced by |
|---|---|---|
| G1 | Ivan approves: "push" before any Notion write ("push" never means git); "merge" before anything reaches `main` (the docs-only Notion mirror PR is pre-approved: `app-AGENTS.md`); also before deleting data, uninstalling or restarting a gateway. Builds, fixes and changes start without "go", and saving them (commit, push the work branch, open the PR) needs no OK. Feedback needs "go": when Ivan gives design/product feedback or asks to revise completed work, discuss it with him first and apply no revisions until he says "go" (read-only investigation to understand the feedback may continue). Bug reports ("still broken / doesn't work") and explicit action commands ("fix", "fix merge deploy") are NOT feedback — investigate and execute immediately without pausing for "go". | you + `repo-guard`, `delegate` |
| G2 | Raw research (interviews, participant details) goes only to the paid models in the menu, never `muse-app` (not paid). Never add a free model. `gem-app` may get raw research (Ivan accepted its history and training setting staying on, 2026-12-08). When inputs include raw interviews or participant details, set `MUSE_SENSITIVE_DATA=1` for the entire request (including `delegate`, `critique`, `swarm`, and fallbacks) so Muse is skipped even in personal repos. Keep raw research out of web research steps: run desk research and interview synthesis as separate steps. | `delegate`/`critique` (`MUSE_SENSITIVE_DATA=1`), you |
| G3 | ★ (critical) steps run only G3-eligible models: `g3=1`, capability 3 and security `full` in the `models.env` metadata (`MODEL_META`), Opus first. Today that is `agy-opus → claude-opus → agy-neon`, so `agy-neon` is the only fallback below Opus. If none is left, ask. | `delegate --star` (reads the metadata) |
| G4 | Route by **effective Candidate #1** from `orca-kit-doctor --routes` (the first eligible, unblocked model in the step's live chain; single source of truth is `models.env`). Whenever another model is effective candidate #1, hand off through `delegate` — never do it in place. Run directly in place whenever the orchestrator's exact runtime model is effective candidate #1 (exact runtime match, e.g. `gemini-hydrogen` matches `gem-app-hydrogen`, not `gem-app` neon; `codex` on Luna matches step-tier `codex`, not Terra) — never delegate to yourself. On direct work: read, edit, and verify normally; if blocked or failing verification after one informed retry, stop cleanly and `delegate` to the next model in the chain (never back to yourself). Always log `- Round: edit <alias> -> <file>` in the task log and pass `--review-of <alias>` to `critique` so G6 skips your family. Direct work never waives G3 (`★`), G7 (no edits on `main`), tests, independent review, task logs, or approval. Workers never re-delegate. | Judgment |
| G5 | Calls that invoke a model other than the current orchestrator go through `delegate`, `critique` or `swarm`; the orchestrator's own reasoning and direct code edits under G4 are not separate model calls. Fallbacks run inside `delegate` (the `--tier` chain), never by calling another model by hand. | `delegate` |
| G6 | A model never reviews work from its own family. Families are Claude, Gemini, GPT and Muse (Muse is its own family, not Gemini; Ivan 2026-12-13). | `critique`, `delegate --review-of` and controlled edits all use the checker rule (section 4). Every Gem app model (Gemini) may critique Product, UX or Dev work with all inputs attached, only when the author is known and not Gemini. `delegate` reviews use `--review-of`. G6 is checked against the actual author after any fallback: the task log's `Round: edit <alias> -> <file>` mark for the file under review; if absent, pass a verified actual author with `--review-of`. |
| G7 | No edits on `main`: changes go through a worktree or branch, and git actions pass `repo-guard check` (skipped in Orca when `ORCA_AGENT_SESSION_ID` is set, where the Orca project and worktree are the binding). Bots never create repos. | `repo-guard`, `delegate --edit` |
| G8 | Every step is logged in `docs/logs/<task-id>.md` (a Product/UX "push" logs in the Notion page `## Log` until the mirror copies it); pipeline status lives in `.pipeline/` via `pipeline-log.py` (never hand-edit it). | `delegate`, `critique`, `pipeline-log.py` |
| G9 | When you show Ivan a substantive Product/UX draft in chat, add one line: "critique: <file>" or "no critique: <why>". "push" then writes straight away, with no checks. | you (pushes go through the Notion connector, so no code check) |
| G10 | The pre-flight covers its steps. Stop when they are done, and earlier before a ★ step, when something needs Ivan, or when a critique fails its second round: short summary, output file, suggested next step. | you |

## 2. Principles

1. **Right tier, no overkill.** Use one of the 5 tiers (`product|ux|ui|dev|star`) from `orca-kit-doctor --routes` (or the light 1-file bug fast lane); escalate only when the task genuinely needs it, and say why.
2. **Substantive work gets checked.** Drafts, merges, code and research get 1 independent cross-family review (`CHECK_ORDER`). Exceptions: UI design (Ivan reviews screens himself; UI code still gets a code review), small doc typos, and a 1-file Light fix with passing tests that touches no auth, user data, or payments (`references/bug-fix-pipeline.md`). **One check per change:** controlled edits run with `--edit-auto` already include an independent cross-family review and don't need a second review; native edits and tool-enabled `gem-app` / `gem-app-hydrogen` edits (`DELEGATE_GEM_TOOLS=1`, the default) do **not** run controlled-edit and always need a post-edit review before opening a PR (unless exempt as a 1-file Light fix).
3. **Research means evidence.** Search the web; record link, author, year, peer-reviewed or not, and a key quote for every source.
4. **Keep sizing simple.** Pick Light, Normal, or Heavy (or Heavy ★) by actual scope and risk — no numeric scoring ceremony.
5. **Change only what was asked.** Tell Ivan in plain words what changed (he doesn't read diffs); his "merge" is the approval.
6. **Verify, don't claim.** Fixes reproduce before and after; reports quote files and logs. If you don't know, say "not found".
7. **Let the tools handle failures.** Give `delegate` the right `--tier` and a long enough `--timeout`; don't improvise model calls.
8. **Ask only when it's Ivan's call:** scope, UX choices, ★ work, deleting data, merges, or no model left. Once work starts, decide pipeline questions yourself and report them in one line.
9. **Finish the project before perfecting the pipeline.** Pipeline issues that don't block work go on a list.
10. **Plain, detailed replies with context** (`global/standards/replies.md`).

## 3. Judgment: pre-flight, run, report

**Plain sizing (3 buckets):**
- **Light:** 1 small file, typo, or obvious localized tweak (no auth, user data, or payments) → light fast lane (`delegate gem-app-hydrogen --edit --in <file> --fallback "gem-app agy-neon claude codex"`), skip `.pipeline/` / `pipeline-log.py`, skip separate review if tests pass.
- **Normal:** standard feature, doc, or multi-file bug (2–5 files) → step tier (`product|ux|ui|dev`), 1 independent cross-family review (`CHECK_ORDER` minus the writer's family).
- **Heavy (and Heavy ★):** 6+ files, >100 KB combined `--in`, unknown root cause, or high risk (auth, payments, data loss, approved decisions) → `--timeout 1200` (in background), apply the parallel-split vs. `swarm` policy below, and add a second critic (`--count 2`) only when risk warrants it. Reserve **Heavy ★** (`--tier star`, G3) for high-risk synthesis or hard polish, and stop before `★` for Ivan's OK (G10).

**Parallel `delegate` vs. `swarm` (canonical policy, all projects):**
- **Single `delegate` or G4 direct:** default for routine extraction, summarization, checks, Light/Normal 1–5 file tasks with clear scope, and standard Product/UX/UI playbook discovery steps.
- **Parallel `delegate` (divisible work & 100 KB context threshold):** treat `>100 KB` combined `--in` as a context-management prompt, not a `swarm` trigger — select relevant context first, then split along coherent module/area boundaries while preserving tightly coupled context, shared definitions, and an evidence index.
- **`swarm` (targeted judgment insurance):** use `swarm` only when an important decision remains unsettled after evidence gathering and independent disagreement could change the choice (e.g., unresolved architecture/trade-off assessments, broad audits, competing root-cause hypotheses), or when Ivan explicitly asks for multiple perspectives. File count, input size, or playbook phase alone never triggers `swarm`.
- **Mid-task escalation (event-driven, no extra model call or approval gate):** escalate from a single `delegate` to `swarm` when evidence reveals competing explanations or recommendations that could materially change an important decision and a targeted lookup or test cannot resolve them. State the unresolved question and what evidence would change the choice. Reuse gathered evidence (never restart); missing facts → investigate first; user preferences → ask Ivan.
- **Workers, structured output & synthesis:** default to `SWARM_WORKERS="2"` (pass `--workers 3` up to `SWARM_MAX_WORKERS="3"` only when a distinct third eligible perspective or method is warranted). Role defaults: `--role ui` → `gem-app-hydrogen codex`, `--role product` → `gem-app codex`, other roles → `SWARM_PREFERENCE`. Role suitability exclusions (`muse-app` on `ui` and `product`) apply to automatic selection and replacements; explicit `--aliases` may override suitability, never G2 privacy restrictions. `swarm` appends a 5-part response contract (`Recommendation`, `Evidence`, `Assumptions`, `Confidence`, `Strongest counterargument`) so workers answer independently in a reconcilable format. Because `swarm` only concatenates answers, the coordinator must synthesize the merged file before drafting or replying — stating the recommendation, supporting evidence, strongest objection, and unresolved dissent (never forcing consensus or treating agreement alone as proof). If the swarm remains inconclusive, stop and report the unresolved choice and the next discriminating check (do not run another swarm round). Record the coordinator as the synthesis author while retaining worker provenance; never treat a contributing swarm worker as an independent G6 reviewer of its own claims.
- **Unchanged routes (never `swarm`):** `--edit` steps (`delegate --edit`, separate worktrees for parallel writers) and formal post-edit reviews (`critique --review-of <author>` for G6 verdicts).

**Escalation & parallel caps:**
- G4 direct work: if blocked or failing verification after one informed retry, stop cleanly and `delegate` to the next model in the chain (show a new pre-flight and start; stop for Ivan only on a scope decision).
- **Review failure vs. infra failure:** after two failed review/critique rounds (`ROUND_LIMIT=2`), stop and report to Ivan (G10 — do not auto-escalate). For infrastructure or execution failures (timeout, cutoff, quota, tool error), fall back automatically inside `delegate`, escalate to `--tier star` only for Heavy ★, or split if >100 KB; park only when no allowed model remains.
- Parallelism: up to 4 independent steps at once on Orca (subject to per-provider slot caps in `models.env`: `GEM_APP_MAX` and `MUSE_MAX_CONCURRENT`) and `HERMES_MAX_PARALLEL` total on Hermes. Always use separate worktrees for parallel `--edit` workers (never two writers on one file). `delegate` refuses a single call with >=102,400 bytes of combined `--in` inputs and `--timeout` under 900.
- Unclear scope: if the goal, boundaries, or expected output are unclear, ask one focused question before pre-flight (Principle 8). Unknown filenames alone do not block scoped discovery.
- A step with raw interviews never uses `--web` (G2).

**Pre-flight** (show it, then start; Ivan 2026-12-13). Three lines, nothing else:
```
<emoji> <Role>
Size: <light | normal | heavy> [, uses Opus] — <short plain reason> [lower than earlier: <why>]
Steps: <step> (<model> > <model>) → <step> (<model> > <model>) → …
```
- Role emoji: 🎯 Product, 🔍 UX, 🎨 UI, 🛠️ Dev, 🩹 Bug fix. 🚨 is only for failures (a park or a stop), never a start.
- Size is in plain words: `light`, `normal`, `heavy` (add `, uses Opus` for Heavy ★).
- Steps name the active route from `orca-kit-doctor --routes`; parallel work uses `∥`, and Heavy multi-part tasks split into `∥` worker steps (or `swarm`) in the pre-flight.
- Show in-place execution with its runtime as `<step> (direct: <alias> on <runtime>)` whenever G4 allows it (your exact runtime model is effective candidate #1, e.g. `draft (direct: gem-app-hydrogen on gemini-hydrogen)` or `edit (direct: codex on Luna)`); show a model chain when handing off through `delegate`. Never relaunch your own exact runtime model through `delegate`; if blocked or failing verification after a retry, escalate to the next model in the chain (`muse-app` / `codex` / `agy` / `claude`).
- For a direct step, put its fallback in brackets, e.g. `draft (direct: gem-app-hydrogen on gemini-hydrogen; if blocked: hand off to muse-app)`. Default to hand off to the next model (or report); a fallback that delivers a different result needs Ivan to name it.
- No Tier or Asks line. Anything that needs Ivan is asked as its own question.

**Run:** run all the steps in the pre-flight, fall back without asking, one line per switch (`muse-app` is never retried: `delegate` moves a failed Muse call straight to the next model, blocks Muse on account problems, and stops only when Muse is the last model left); a failed critique gets one revise + re-critique round without asking. A call that fails with its fallback list used up is re-run through `delegate` with the rest of the tier's default chain. Park only when no allowed model is left. Stop per G10.

**Report:** `Step · Model` + up to 5 lines: what ran, which model actually ran, output file, verification, verdict.

**Parked** (only when nothing allowed is left, or on ★):
```
🚨 [Parked · <Phase> · <Task> · <step>] <model> failed (<reason>, resets ~<time>) · inputs <unchanged | CHANGED>
Options: <allowed models> · wait for reset · skip · type a model
```

## 4. Model menu (tiers)

**Pick a tier, never a model.** `delegate --tier <tier>` runs one availability-aware resolver (`resolve_chain` in `orca-kit-lib.sh`): the tier's preference order from `models.env` (`TIER_*`), then one qualified model for each shared quota pool the order does not cover (capability, effort, security and edit rights from `MODEL_META`). Blocked pools (`model-blocks.env`) are skipped, so an exhausted pool on one provider fails over to another. Name a single model only for an allowed exception stated in the pre-flight.

**Live chains:** run `orca-kit-doctor --routes` (authoritative output from `models.env` + `resolve_chain`). Never hardcode or duplicate tier chains in prose.
- **Pipeline steps (5 tiers):** use `--tier product|ux|ui|dev|star` (light 1-file bug fast lane skips `muse-app` and runs `delegate gem-app-hydrogen --edit --in <file> --fallback "gem-app agy-neon claude codex"`; normal/heavy bugs use `--tier dev --edit`; critical bugs use `--tier star --edit`). On step tiers, `codex` runs `gpt-6-luna` (`high` effort) and `resolve_chain` appends uncovered quota pools as cross-provider backups.
- **Edit paths & review gates:**
  - `gem-app` / `gem-app-hydrogen` run tool-enabled via `gem-app-worker` by default (`DELEGATE_GEM_TOOLS=1`) — fast direct repo read/edit, **not** controlled-edit, so their edits require a post-edit review before opening a PR (unless exempt as a 1-file Light fix). `--edit-pr` skips PR creation on native/tool-worker edits until reviewed.
  - `muse-app` has no direct file tools (pass `--in` files); on `--tier <step> --edit --in <files>` in a clean linked worktree (or explicit `--edit-files --edit-auto`), controlled-edit runs sandboxed tests + independent review internally and may open the PR.
- **Exceptions:** high-risk (auth/payments/data-loss) repo reads use `delegate agy ... --fallback "claude"`; `★` keeps `star` (G3); whiteboard practice app never uses `muse-app`.
- **Checker rule (`CHECK_ORDER`):** every critique, review, and code check uses `CHECK_ORDER` from `orca-kit-doctor --routes` minus the writer's family. Always pass `--review-of <writer>` (`critique` reads the task log's `Round: edit` mark when omitted and refuses unverified authors). `muse-app` runs only in personal/non-commercial repos (`MUSE_PERSONAL_REPOS`, never raw research G2) when inputs fit inline.
- **Concurrency:** Orca caps `gem-app` at `GEM_APP_MAX` and `muse-app` at `MUSE_MAX_CONCURRENT`; Hermes caps concurrent delegated workers (`delegate`, `critique`, `swarm`, `war-room`, `review-round`) at `HERMES_MAX_PARALLEL`, while HTTP bridges (`gem-app-bridge`, `muse/bridge.mjs`) use their own process-local limits (see `global/config/models.env`). A busy or failed `muse-app` call moves straight to the next model, never retrying Muse.

Model reference (for reading reports; specialists are reached through their tiers):

| Alias | Profile | Role / limits |
|---|---|---|
| Native Codex, Claude, agy aliases | `subscriptions` | Default tier members, as configured in `models.env`; use tiers rather than naming aliases. |
| `gem-app`, `gem-app-hydrogen` | `subscriptions` | 1-shot attached-input synthesis & cross-family G6 critiques (`critique`, `--in` read), plus tool-enabled repo-read and `--edit` via `gem-app-worker/run.mjs` (or controlled-edit when `DELEGATE_GEM_TOOLS=0`), and host-mediated GitHub writes (`--github-write`); never ★ or Notion/Figma MCP. |
| `muse-app` | `subscriptions` | Personal/non-commercial delegated workloads via `global/bin/muse-app`, controlled edits (`--edit-files` or `--tier dev|ux --edit --in ...`), host-mediated GitHub writes (`--github-write --github-muse-safe`), and G6 checker for other families' work; never ★, never raw research (G2). |
| Opus aliases | `subscriptions` | ★ steps only, Opus first (G3); fallback follows the star chain. |

Quota and blocked-model handling are managed by the routing configuration; check the active profile and model-block settings when a tier is exhausted.

## 5. Tools

- **Direct worker routes (Orca & Hermes):** Never search unrelated services or directories to locate workers. Reach `gem-app` / `gem-app-hydrogen` directly via `delegate` or `critique` (backed by `gemini-app` CLI; 1-shot attached inputs, cross-family G6 reviews, and tool-enabled repo-read/`--edit` via `gem-app-worker` when `DELEGATE_GEM_TOOLS=1`, or controlled edits when `0`), and reach `muse-app` directly via `delegate muse-app` (backed by `global/bin/muse-app`; personal/non-commercial workloads, and a checker for other families' work).
- `orca-kit-doctor --routes`: prints the live effective tier chains, `CHECK_ORDER`, `SWARM_PREFERENCE`, and `WORKER_SKILLS_<ROLE>` directly from `models.env` and `resolve_chain`.
- `orca-kit-doctor --preflight [--alias a] [--role r] [--edit] [--figma] [--notion]`: fast (<1s), deterministic, zero-network task-scoped prerequisite check (CLI presence, shared quota-pool block status, git branch, Hermes Figma guard).
- `delegate --tier <tier> @<instr file> --out <file> --task <id> [--role r] [--in file]... [--edit] [--edit-files a,b] [--edit-test t] [--edit-auto] [--edit-commit|--edit-push|--edit-pr] [--edit-commit-msg msg] [--github-write] [--github-dry-run] [--github-muse-safe] [--web] [--notion] [--figma] [--no-inline] [--review-of <author>] [--skill s] [--timeout s]` (or `delegate <alias> … [--fallback "a b"] [--star]` as the stated exception). One `--in` per file; read steps auto-inline up to 90 KB of combined `--in` bytes generally and up to 400 KB for Muse (`muse-app`) both standalone and in tier/fallback chains (`--no-inline` opts out), while non-Muse models in the same chain keep the 90 KB inline limit and `gem-app` attaches up to 16 `--in` files (<= 512 KB each; >16 text inputs are auto-bundled by `delegate` into <= 450 KB packs). Combined `--in` inputs of 102,400 bytes or more need `--timeout 900` or higher.
- `critique <file> --task <id> [--role r] [--count 1|2] [--two] [--criticality 1|2|3] [--in <source>]... [--review-of <author>] [--only alias] [--prev <critique>]`: the single review route (`CHECK_ORDER` minus the writer's family; defaults to 1 qualified independent cross-family critic with availability-aware fallbacks; pass `--count 2` or `--two` when risk warrants a second critic; `--only`: single chosen critic, no fallback). Pass cited sources via `--in` so critics don't re-search the repo. `--role ui` is allowed for **code-only** reviews (never visual aesthetics). Verdicts: `[BLOCKING]` / `[FOLLOW-UP]`, `VERDICT: pass|fail`; only BLOCKING fails. Round 2 runs without asking: fix `[BLOCKING]` items only via `delegate --edit`, then run `critique <file> --task <id> --prev <first-critique>`; after 2 failed critique rounds, stop and report to Ivan (G10 — `delegate` refuses a third round on the same model with exit 10).
- `swarm "<instr>" --out <merged> --task <id> [--role r] --in ... [--workers 3]`: parallel read-only workers (default `SWARM_WORKERS="2"`, max `SWARM_MAX_WORKERS="3"`). Uses role defaults (`--role ui` → `SWARM_PREFERENCE_UI`, `--role product` → `SWARM_PREFERENCE_PRODUCT`, other roles → `SWARM_PREFERENCE`), then the resolver's cheap read chain (distinct families first, respecting role exclusions, privacy, availability, and capability checks). Rerunning the same command keeps finished slots and reruns only the missing ones (`--fresh` starts over). `muse-app` runs in the same parallel batch, within its `MUSE_MAX_CONCURRENT` slots. `--aliases "a b"` always overrides role defaults and makes the list exact (`--replace` allows replacements). Continues while at least 2 succeed; coordinator must synthesize the concatenated output (§3).
- `skill-install [--dry-run] <git-url> [skill-name ...]`: installs or updates vendor skills into `global/skills-vendor/` on a worktree/branch directly from a git or GitHub `/tree/...` link (strips `.git`/`node_modules`, blocks `manage-skills`/`graphify` and first-party clashes). When Ivan pastes a GitHub skill link in chat, open a worktree off `main`, run `skill-install <url>`, show what was added/updated, and wait for his `"merge"` (`orca-after-pull` and `hermes-refresh.sh` run `skills-link` automatically after merge).
- `review-round`, `notion-md`, `pipeline-log.py`: see `references/invoking-workers.md` and `references/run-log.md`.
- **Timeouts:** `--timeout` covers the whole fallback chain, and each model keeps back half the rest for the next one. If `--timeout` + 60 s is longer than your shell tool allows, run in the background and wait for the ✓/✗ line. If a call is cut off, re-run the same command.
- **Results:** read the printed `SUMMARY`; `READ FULL: yes`, a step's stop, or Ivan asking means read the whole file.

## 6. Playbooks (usual shapes, not requirements)

Live worker chains come from `orca-kit-doctor --routes`; "check" is `CHECK_ORDER minus the writer's family` (§4); stop before any `★` step (G10).
- **🎯 Product → `PRD.md`:** brainstorm (`--tier product`; optional `swarm --role product` when unsettled or requested) → framing draft (`--tier product`) → merge into PRD (`--tier product`) → `critique --role product --review-of <writer>` (one revise round) → `[stop before ★]` Heavy ★ polish (`--tier star`) → `critique` if major edit → Ivan approves. Decisions go to "Open decisions" with options.
- **🔍 UX → `ux-synthesis.md` / Notion:** research with sources (`--tier ux --web`; optional `swarm --web` when unsettled or requested) → deep research only when Ivan asks (`gem-app --web` ∥ `agy-opus --web --fallback claude-opus`, then `--tier product` merges) → extract insights (`--tier ux`, skipping Muse on Discover raw interviews per G2 and Define participant quotes; Muse stays eligible on Develop/Deliver when there is no raw data; optional `swarm` if competing interpretations remain unsettled) → draft Discover/Define (`--tier ux`) → check → merge Define → Develop/Deliver (`--tier ux`) → check → `[stop before ★]` Heavy ★ polish (`--tier star`) → Ivan approves. Edits to existing docs are one pass.
- **🎨 UI → `tokens.json` + screens (code-first default; Figma optional via `--figma` on Orca Mac):** gather real app references (`--tier ui --web` or FigCraft / `docs/ui/references/`; optional `swarm --role ui --web` when requested) → Ivan picks → pilot screen options in code (`--tier star --edit`, adding `--skill prototype` for 2–3 options; quick tweaks on `--tier ui --edit`) + code check → Ivan picks winner → extract design system + lint/contrast scripts (`--tier star --edit`) → remaining pages in separate worktrees if parallel (`--tier ui --edit --in <files> ... [--edit-push]`) + cross-family code review (`critique <file> --role ui --review-of <author>`) → final edge-case/contrast check (`--skill break-ui,accessibility-review`) and `[stop before ★]` Opus fixes only on flagged screens + code check → Ivan's Design QA. No model critique on UI design (Principle 2).
- **🛠️ Dev → code + `review.md`:** code ∥ tests (separate worktrees if running `--edit` in parallel): `delegate --tier dev --edit --in <files> ... [--edit-test ...] [--edit-push|--edit-pr]` (controlled-edit via `muse-app` checks internally; tool-enabled `gem-app*` and native fallbacks push and skip PR creation until reviewed) → fix loop (max 2 failed fix attempts) → cross-family review (`critique <file> --role dev --review-of <author>`) for any changes not already checked via `--edit-auto`, then open PR → `[stop before ★]` Heavy ★ polish (`--tier star`) → Ivan approves.
- **🩹 Bug fixes and tweaks:** light 1-file fast lane runs `delegate gem-app-hydrogen --edit --in <file> --fallback "gem-app agy-neon claude codex"`; normal/heavy bugs run `--tier dev --edit [--in <files>] [--edit-test ...] [--edit-push]`; critical/really hard bugs run `[stop before ★]` `--tier star --edit`. Reproduce before and after; one writer per file (separate worktrees for parallel `--edit`). **Light-fix fast lane** (`references/bug-fix-pipeline.md`): 1-file `Size: light` fix with visible cause and no auth/user-data/payments → branch/worktree → fix → verify once → PR (skip `.pipeline/`, `pipeline-log.py`, separate `critique` when tests pass, and `graphify update .`). All other fixes get a post-edit review before opening a PR unless run with `--edit-auto`.
- **Changing product-workspace:** worktree off `main` → edit + verify (`--tier dev --edit`, tests in `global/bin/tests/`, `test_*.py`, `soulgen.py --check` for `global/bots/`) → cross-family review (if not `--edit-auto`) → PR → merged on Ivan's "merge".
- **Skills:** role defaults come from `WORKER_SKILLS_<ROLE>` in `models.env` (`orca-kit-doctor --routes`). Add step-specific skills with `--skill` (`prototype`, `break-ui`, `mobile-native`, `emil-design-eng`, `animate-expo`) only when needed.

## 7. Lessons (max 20; adding one means merging or removing one)

1. Pass every cited source with `--in` on `critique` and review steps (read inputs auto-inline up to 90 KB generally and up to 400 KB for Muse both standalone and in chains, while `gem-app` attaches up to 16 `--in` files (<= 512 KB each) and auto-bundles >16 text inputs into <= 450 KB packs; omitting `--in` forces slow repo searches).
2. `gem-app` / `gem-app-hydrogen` run tool-enabled repo reads/edits via `gem-app-worker` by default (`DELEGATE_GEM_TOOLS=1`) or controlled edits when `DELEGATE_GEM_TOOLS=0` / explicit `--edit-files`; `muse-app` has no file tools and requires `--in` / controlled-edit (`controlled-edit/README.md`). Neither reads Notion or Figma — pass `--notion` or `--figma` when a step needs those MCP tools.
3. A web research chain needs `--web` even when agy leads, or a Claude fallback can't search. Steps that read raw interviews never use `--web`.
4. Research needs `--timeout 1200`; 540 s split over three models kills all of them.
5. One `critique` call per draft runs its critics (1 by default, 2 with `--count 2`/`--two`); a second call on the same unchanged draft is refused (round 2 critiques the revised draft).
6. UI contrast ratios are computed by a script, never estimated; `tokens.json` records the font source.
7. Tests change only with reviewer approval.
8. Read Notion tool output with `notion-md`, never by hand.
9. Never auto-apply a failed critique's findings: fixes are a new worker run.
10. Dry runs are observation-only: log mismatches, change nothing until the run ends.
11. Same-file items run one after another, never two writers at once; parallel `--edit` workers use separate worktrees.
12. Claude runs at normal effort, never max.
13. Figma reads need Figma desktop open with the Desktop Bridge plugin, so Figma steps run on Orca only (`--figma`; unavailable and refused on Hermes). Never read whole files over the Figma API: the Starter plan allowance runs out after a few reads (429 for about a day).
14. Before you delegate, read the files Ivan names and put the exact facts in the instructions (the exact typo, the next unchecked item, the lines to change): the worker can't see the chat. When Ivan names where a new document goes, use that path as `--out`; for an edit, `--out` is the report, never the file being edited (LUNAXGEM-007 benchmark).
15. `gpt-6-luna` at `high` effort performs worse than `gem-app` at `low` thinking by a wide margin (Ivan, 2026-12-14): keep `gem-app` primary wherever attached inputs are available, never downgrade `gpt-6-luna` effort below `high`, and treat `codex` Luna strictly as a repo-read or last-resort fallback.

## 8. References and maintenance

Read `references/maintenance.md` before editing this skill. Read the others only when needed: `references/bug-fix-pipeline.md`, `invoking-workers.md`, `run-log.md`, `commands.md`, `re-entry-maps.md`, `path-b.md`, `dry-run-procedure.md`, `maintenance.md`. Archive (reference only, not active rules): `archive/v1-pipeline-and-fallbacks.md`, V1's pipeline steps and fallbacks for the OpenCode / `legacy` profile.
