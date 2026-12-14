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
| G1 | Ivan approves: "merge" before anything reaches the default branch (`main`, etc.); "push" / "push to Notion" before committing, merging Product/UX changes to the default branch, mirroring changed docs to Notion, and deleting the merged branch (`app-AGENTS.md`); also before deleting data, uninstalling or restarting a gateway. Builds, fixes and changes start without "go", and saving them (commit, push the work branch, open the PR) needs no OK. Feedback needs "go": when Ivan gives feedback on work, discuss it with him first and change nothing until he says "go". | you + `repo-guard`, `delegate` |
| G2 | Raw research (interviews, participant details) goes only to the paid models in the menu, never `muse-app` (not paid). Never add a free model. `gem-app` may get raw research (Ivan accepted its history and training setting staying on, 2026-12-08). Keep raw research out of web research steps: run desk research and interview synthesis as separate steps. | `delegate` (menu only), you |
| G3 | ★ (critical) steps run only G3-eligible models: `g3=1`, capability 3 and security `full` in the `models.env` metadata (`MODEL_META`), Opus first. Today that is `agy-opus → claude-opus → agy-neon`, so `agy-neon` is the only fallback below Opus. If none is left, ask. | `delegate --star` (reads the metadata) |
| G4 | Route by Candidate #1: whenever another model is the first candidate in a step's configured route (planning/research/drafting → `muse-app`/`gem-app`; eligible app code and light/normal bugs with known files → `muse-app`/`gem-app --edit-auto`; heavy/Critical-3/★ → `agy`/`claude`; all reviews → `CHECK_ORDER`), hand off through `delegate` — never do it in place, even when small or obvious. Run in place only when the orchestrator's exact runtime model is candidate #1 in that step's configured route (name the runtime, not just an alias or family, e.g. `codex` on Luna matches Luna, not Terra); do not delegate to yourself. In-place edits are one attempt: read only files being changed and run an existing test suite or pre-flight repro command once (a check is an existing test or pre-flight repro command; any new experiment to learn unknown behavior or limits is a probe and is worker work); never diagnose, choose between solutions, probe or retry. Stop, undo or keep the known-good state, and `delegate` to the next model in the chain (never back to your own runtime model) with what was found if a probe is needed, a check fails or a test fails unexpectedly, multiple plausible causes or solutions appear, or the change spreads to an unexpected file. Put the fallback in the step brackets, defaulting to undo and hand off to the next model (or report); an alternative result needs Ivan to name it. Ineligibility for in-place work does not force Hard 3: score Hard 1–3 by actual investigation scope and blast radius. For direct edits, log `Round: edit <alias> -> <file>` using the orchestrator's `MODEL_META` alias. Required G3 (★) and Critical-3 repo-read routes still apply. Direct work does not waive tests, independent review, task logs, or approval. Workers never re-delegate. See the canonical scope line in `app-AGENTS.md`. | Judgment |
| G5 | Calls that invoke a model other than the current orchestrator go through `delegate`, `critique` or `swarm`; the orchestrator's own reasoning and direct code edits under G4 are not separate model calls. Fallbacks run inside `delegate` (the `--tier` chain), never by calling another model by hand. | `delegate` |
| G6 | A model never reviews work from its own family. Families are Claude, Gemini, GPT and Muse (Muse is its own family, not Gemini; Ivan 2026-12-13). | `critique`, `delegate --review-of` and controlled edits all use the checker rule (section 4). Every Gem app model (Gemini) may critique Product, UX or Dev work with all inputs attached, only when the author is known and not Gemini. `delegate` reviews use `--review-of`. G6 is checked against the actual author after any fallback: the task log's `Round: edit <alias> -> <file>` mark for the file under review (else its latest mark), from any role. |
| G7 | No edits on `main`: changes go through a worktree or branch, and git actions pass `repo-guard check`. Bots never create repos. | `repo-guard`, `delegate --edit` |
| G8 | Every step is logged in `docs/logs/<task-id>.md`; pipeline status lives in `.pipeline/` via `pipeline-log.py` (never hand-edit it). | `delegate`, `critique`, `pipeline-log.py` |
| G9 | When you show Ivan a substantive Product/UX draft in chat, add one line: "critique: <file>" or "no critique: <why>". "push" / "push to Notion" then merges to the default branch and mirrors to Notion straight away (`app-AGENTS.md`). | you (`notion-update-page --from-main --file` or Notion connector) |
| G10 | The pre-flight covers its steps. Stop when they are done, and earlier before a ★ step, when something needs Ivan, or when a critique fails its second round: short summary, output file, suggested next step. | you |

## 2. Principles

1. **Cheapest capable model that does the job well.** Hard picks the tier (Sizing framework); go up one only when the job needs it, and say why.
2. **Substantive work gets checked.** Drafts, merges, code and research get a critique or review by another family. UI design is the exception: Ivan reviews screens himself, with no model critique. UI code still gets a read-only code check by the checker rule (section 4), never Opus. Every code fix gets a read-only review, except a light fix (Hard 1 and Big 1) whose test run passed with its output pasted in the log, and that touches no login, user data or payment code (Ivan, 2026-12-12; `references/bug-fix-pipeline.md` Stage 5). Small doc edits (typo, wording, one value) don't. **One check per change** (SPEED-001, Ivan 2026-12-13): a change written with `--edit-auto` was already checked inside that call by the checker rule (another family than the writer, task text and acceptance criteria included); that check counts as its review, so never review the same diff again. Only changes made after it, or written without `--edit-auto` (luna, Agy, Opus), get their own review.
3. **Research means evidence.** Search the web; record link, author, year, peer-reviewed or not, and a key quote for every source.
4. **Size is scored, not guessed.** Score every step with the Sizing framework (Judgment) and let the score set the run. If you score lower than earlier for the same task, say so.
5. **Change only what was asked.** Tell Ivan in plain words what changed (he doesn't read diffs); his "merge" is the approval.
6. **Verify, don't claim.** Fixes reproduce before and after; reports quote files and logs. If you don't know, say "not found".
7. **Let the tools handle failures.** Give `delegate` the right `--tier` and a long enough `--timeout`; don't improvise model calls.
8. **Ask only when it's Ivan's call:** scope, UX choices, ★ work, deleting data, merges, or no model left. Once work starts, decide pipeline questions yourself and report them in one line.
9. **Finish the project before perfecting the pipeline.** Pipeline issues that don't block work go on a list.
10. **Plain, detailed replies with context** (`global/standards/replies.md`).

## 3. Judgment: pre-flight, run, report

**Sizing framework (decoupled triage).** Score each step on three factors, 1–3 each. Each factor sets its own part of the run:

| Factor | 1 | 2 | 3 | Sets |
|---|---|---|---|---|
| **Hard** (thinking needed) | copy, extract, typo, one value | check, extend, align, known fix | new evidence, synthesis, rewrite conclusions, unknown cause | **Model capability and effort.** H1: `--tier cheap` (fast, low effort) or a deterministic tool; H2: `--tier medium`; H3: `--tier high` (high capability, more effort). |
| **Critical** (cost if wrong) | scratch, internal draft | doc Ivan reviews, a screen, a normal bug or code change, a pipeline rule or script change that goes through a PR | changes approved decisions or Notion conclusions; crashes, data loss, security, payments, sign-in | **Validation.** C1: deterministic checks (+ 1 read-only review for code, except a light fix under Principle 2); C2: 1 independent cross-family review (G6); C3: cross-family review + deterministic security checks, and a second critic (`--count 2`) only when the real risk calls for it. Ivan's "go" never replaces a missing check. |
| **Big** (volume in + out) | one section or one small file | one page, or 2–5 files | several full pages, 6 or more files, over 100 KB, or ready-to-apply edits across pages | **Context and parallelism.** B1: one pass, inputs inlined; B2: name each input with `--in`; B3: automatically split immediately without asking into parts under 100 KB, run independent parts in parallel across workers (`delegate` `∥`, or read-only `swarm` with `muse-app`, `gem-app`, `codex` Luna when multiple angles help and inputs are Muse-safe under G2), and score each part again. |

**Size = the highest of the three factors** (TRIAGE-002, Ivan 2026-12-13): all three 1 = Light, highest 2 = Normal, any 3 = Heavy. **Heavy ★** = Hard 3 and Critical 3. Scores are never multiplied, so a one-point disagreement moves the size at most one step, and a small change with a high cost if wrong is never Light. Size sets the timeout (Heavy: 1200, in the background) and when to stop for Ivan; ★ polish (G3) comes only from Heavy ★. It never picks the tier: Hard does (step tiers pick their own workers). When two scorers or two runs disagree on a factor, take the higher score; when you score the same task again, keep the earlier score unless the scope changed, and log why. G4 stop signals (a needed probe, failed check or unexpected test, multiple plausible causes or solutions, or an unexpected file) stop direct work and trigger handoff: show a new pre-flight for the handed-off step and start it (G1: fixes need no "go"); stop for Ivan only if the next move is a scope decision.

**Minimum viable pipeline.** Run only the steps the factors call for; use deterministic tools for mechanical checks; one fallback per failure class (`quota`, `environment`, `syntax`, `quality`, `compatibility`, `security`), never blind retries; at most `ROUND_LIMIT=2` revision rounds and one justified escalation; park cleanly when no qualified model is left.

Overrides:
- **Big = 3 or multi-part big tasks: automatically split immediately without asking, then run the parts in parallel**, per page, file or item group, each part under 100 KB, up to 4 at once on Orca and 2 on Hermes—instead of doing multi-turn discovery or serial work in the orchestrator. Join the results with one merge step only when the parts must be combined. `delegate` refuses one call with 102,400 bytes or more of inputs and `--timeout` under 900.
- Failed before (timed out, cut off, or failed critique twice): the re-run goes one tier up, or splits if Big = 3.
- Unclear scope (you can't name the pages or files): ask one question before scoring (Principle 8).
- A step with raw interviews never uses `--web` (G2).

**Pre-flight** (show it, then start; Ivan 2026-12-13). Three lines, nothing else:
```
<emoji> <Role>
Size: <light | normal | heavy> [, uses Opus] — <short plain reason> [lower than earlier: <why>]
Steps: <step> (<model> > <model>) → <step> (<model> > <model>) → …
```
- Role emoji: 🎯 Product, 🔍 UX, 🎨 UI, 🛠️ Dev, 🩹 Bug fix. 🚨 is only for failures (a park or a stop), never a start.
- Size is in plain words: no H/C/B scores and no ★. Score the factors yourself and log them in the task log, not the pre-flight. "uses Opus" replaces ★ for Heavy ★.
- Steps name the models in the order they will be tried, e.g. `draft (hydrogen > Muse > luna)`. Parallel work is `∥`, e.g. `code (Muse > neon > luna) ∥ tests (neon > luna)`; when **Big = 3**, split pages/files/subtasks into `∥` worker steps (or `swarm`: `muse-app` + `gem-app` + `codex` Luna) in the pre-flight instead of one serial pass.
- Show in-place execution with its runtime as `<step> (direct: <alias> on <runtime>)` only when G4 allows it (your exact runtime model is candidate #1, e.g. `edit (direct: codex on Luna)`); show a model chain when handing off through `delegate`. Do not relaunch your own exact runtime model through `delegate`; on a G4 stop signal, escalate to the next model in the chain (`agy` / `claude`).
- For a direct step, put its fallback in brackets, e.g. `edit (direct: codex on Luna; if check fails: undo, hand off to agy)`. Default to undo and hand off to the next model (or report); a fallback that delivers a different result needs Ivan to name it.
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

| Tier | Hard | Use for |
|---|---|---|
| `cheap`, `cheap-extract`, `cheap-newcode` | H1 | mechanical steps and parts; extraction; brand-new code |
| `medium` | H2 | standard steps, merges |
| `high` | H3 | judgment, synthesis, unknown causes |
| `star` | ★ (G3) | Heavy ★ polish: G3-eligible models only, Opus first |

**Pipeline steps use step tiers** (BENCH-001, WORKER-SPLIT-001; Ivan 2026-12-13: best quality, fastest, cheapest): `--tier product|ux|ui|dev|review` instead of a size tier. Order: Product `gem-app` (neon), `codex`, `agy`; UX `gem-app-hydrogen`, `muse-app`, `codex`, `agy`; UI `gem-app-hydrogen`, `codex`, `agy`; Dev planning (read) `muse-app`, `gem-app`, `codex`, `agy`; Edits: Product `gem-app`, `codex`, `agy`; UX `gem-app-hydrogen`, `muse-app`, `codex`, `agy`; UI `gem-app-hydrogen`, `codex`, `agy`; Dev `muse-app`, `gem-app`, `codex`, `agy` (`--tier <step> --edit --in <files>` in a clean linked worktree routes consumer editors through controlled-edit, falling back to `codex`, `agy` elsewhere, and `--edit-commit`/`--edit-push`/`--edit-pr` work uniformly across both consumer and native editors); Review follows the checker rule. On step tiers `codex` runs on the luna model (Ivan's large Codex Plus pool) and `resolve_chain` adds uncovered pools as last-resort cross-provider backups. `gem-app` and `muse-app` cannot open files: pass the step's material with `--in` (screens, a plan, a diff, the files you name) and they go first; with no `--in` they are left out with a note, never a stop, and luna reads the repo itself. Do not add a separate file-picking step. **Important work reads the repo on Agy, then Claude:** a step with Critical = 3 that must read the repo runs `delegate agy ... --fallback "claude"` instead of the step tier; ★ steps keep `star` (Agy opus, then Claude opus). **Writing code or docs with known files:** `delegate --tier dev --edit --in <files> ... [--edit-test ...] [--edit-commit|--edit-push|--edit-pr]` (or explicit `delegate muse-app|gem-app|gem-app-hydrogen ... --edit --edit-files ... --edit-auto`); when consumer editors fail or are ineligible, the tier falls back to `codex`, `agy` and still honors `--edit-commit`/`--edit-push`/`--edit-pr` on the worktree branch. In the whiteboard practice app Muse is never used: code starts with `gem-app` (neon > luna > agy) and tests with `--tier dev --edit` (luna). Stop debugging after `ROUND_LIMIT=2` rounds. `gem-app` streams its answer and ends it with a marker line; when Gemini never sends its done signal (NATIVE_TURN_TIMEOUT), a streamed answer that ends with the marker still counts. ★ keeps `star`; bug fixes use `bug-light`/`bug-normal`/`bug-heavy` (playbook); other jobs keep `cheap`/`medium`/`high`.

**Checker rule** (Ivan, 2026-12-13): every critique, review and code check tries `gem-app-hydrogen` > `muse-app` > `agy-sonnet` > `claude` (`CHECK_ORDER` in `models.env`) and skips the writer's family, so Gemini work starts with Muse and Muse's work starts with hydrogen. Always pass `--review-of <writer>` (`critique` reads the task log when you don't). `critique` uses it through `CRITICS_*`/`CRITIC_FALLBACK_*`, `delegate --tier review` through `TIER_REVIEW_READ`, controlled edits through `CONSUMER_EDIT_REVIEWERS` (minus the family of whoever really wrote the patch). Muse checks only when every file fits in the prompt and the repo is personal; otherwise the next checker takes it.

Every Gem app model (`gem-app` neon, `gem-app-hydrogen`; Gemini, a separate bot account) is added after the last Gemini `agy` model on read-only steps with attached inputs, may make edits only as controlled edits (on by default, `CONSUMER_EDIT_ENABLED=0` turns them off; add `--edit-auto` to apply without Ivan's approval, gated by sandboxed tests and an independent review; it may create new files listed in `--edit-files`; `global/ai-connect/controlled-edit/README.md`), and may be a formal G6 critic when the author is known and not Gemini. Gem app and Muse have no tools: the pipeline passes them files and runs tests and lint for them. `muse-app` runs only when opted in (personal, non-commercial): by default for eligible planning per `AGENTS.md` "Default Muse planning" (automatic in `MUSE_PERSONAL_REPOS` and War Room), when named, or as a default `swarm` worker; in a swarm it runs alongside the other workers (SPEED-001). Reviews through `delegate` add `--review-of <author model>` to drop the author's family (and the task log's post-fallback author family) from the chain (G6). No model selection changes the orchestrator or war-room debate defaults. `critique` refuses a draft whose author family is unverified (an author path that can't be resolved), because G6 cannot be shown. `muse-app` runs up to `MUSE_MAX_CONCURRENT` calls at once (2, `models.env`; `delegate` holds the slots), and a busy or failed Muse call moves the step to the next model in its list, never a second Muse call.

Model reference (for reading reports; specialists are reached through their tiers):

| Alias | Profile | Role / limits |
|---|---|---|
| Native Codex, Claude, agy aliases | `subscriptions` | Default tier members, as configured in `models.env`; use tiers rather than naming aliases. |
| `gem-app`, `gem-app-hydrogen` | `subscriptions` | Attached-input read-only synthesis, cross-family G6 critiques (Product/UX/Dev), controlled edits (`--edit --edit-files` or `--tier <step> --edit --in ...`, `--edit-test` optional, `--edit-commit`/`--edit-push`/`--edit-pr` supported), and host-mediated GitHub writes (`--github-write`); never a plain `--edit` worker or ★. |
| `muse-app` | `subscriptions` | Personal/non-commercial delegated workloads via `global/bin/muse-app`, controlled edits (`--edit-files` or `--tier dev|ux --edit --in ...`), host-mediated GitHub writes (`--github-write --github-muse-safe`), and G6 checker for other families' work; never ★, never raw research (G2). |
| Opus aliases | `subscriptions` | ★ steps only, Opus first (G3); fallback follows the star chain. |

Quota and blocked-model handling are managed by the routing configuration; check the active profile and model-block settings when a tier is exhausted.

## 5. Tools

- **Direct worker routes (Orca & Hermes):** Never search unrelated services or directories to locate workers. Reach `gem-app` directly via `delegate gem-app` or `critique` (backed by `gemini-app` CLI; read-only attached inputs, cross-family G6 reviews and controlled edit proposals), and reach `muse-app` directly via `delegate muse-app` (backed by `global/bin/muse-app`; personal/non-commercial workloads, and a checker for other families' work).
- `orca-kit-doctor --preflight [--alias a] [--role r] [--edit] [--figma] [--notion]`: fast (<1s), deterministic, zero-network task-scoped prerequisite check (CLI presence, shared quota-pool block status, git branch, Hermes Figma guard).
- `delegate --tier <tier> @<instr file> --out <file> --task <id> [--role r] [--in file]... [--edit] [--edit-files a,b] [--edit-test t] [--edit-auto] [--edit-commit|--edit-push|--edit-pr] [--edit-commit-msg msg] [--github-write] [--github-dry-run] [--github-muse-safe] [--web] [--notion] [--figma] [--no-inline] [--review-of <author>] [--skill s] [--timeout s]` (or `delegate <alias> … [--fallback "a b"] [--star]` as the stated exception). One `--in` per file; read steps auto-inline up to 90 KB generally and up to 400 KB for Muse (`muse-app`) both standalone and in tier/fallback chains (`--no-inline` opts out), while non-Muse models in the same chain keep the 90 KB inline limit and `gem-app` attaches `--in` files with no host-imposed byte cap. Inputs of 102,400 bytes or more need `--timeout 900` or higher.
- `critique <file> --task <id> [--role r] [--count 1|2] [--two] [--criticality 1|2|3] [--in <source>]... [--review-of <author>] [--only alias] [--prev <critique>]`: defaults to 1 qualified independent cross-family critic with availability-aware fallbacks; pass `--count 2` or `--two` when risk warrants a second critic (`--only`: single chosen critic, no fallback). Pass cited sources via `--in` so critics don't re-search the repo. Verdicts: `[BLOCKING]` / `[FOLLOW-UP]`, `VERDICT: pass|fail`; only BLOCKING fails. Round 2 runs without asking; after 2 fails on one model, `delegate` refuses a third: go up a tier.
- `swarm "<instr>" --out <merged> --task <id> --in ... [--workers 3]`: parallel read-only workers from the default 3-worker lineup (`SWARM_PREFERENCE`: `muse-app`, `gem-app`, `codex` on Luna), distinct families first; an unavailable or failed worker is replaced. Rerunning the same command keeps finished slots and reruns only the missing ones (`--fresh` starts over). `muse-app` runs in the same parallel batch, within its `MUSE_MAX_CONCURRENT` slots. `--aliases "a b"` makes the list exact (`--replace` to allow replacements). Continues while at least 2 succeed.
- `review-round`, `notion-md`, `pipeline-log.py`: see `references/invoking-workers.md` and `references/run-log.md`.
- **Timeouts:** `--timeout` covers the whole fallback chain, and each model keeps back half the rest for the next one. If `--timeout` + 60 s is longer than your shell tool allows, run in the background and wait for the ✓/✗ line. If a call is cut off, re-run the same command.
- **Results:** read the printed `SUMMARY`; `READ FULL: yes`, a step's stop, or Ivan asking means read the whole file.

## 6. Playbooks (usual shapes, not requirements)

Worker order per step (Ivan's map, 2026-12-13, `x > y` = y is the fallback). "Check" is the checker rule (section 4).
- **🎯 Product → `PRD.md`:** brainstorm (`swarm --aliases "gem-app-hydrogen codex"`, neon replaces a failed worker) → framing draft (`--tier product`: neon > luna > agy) → merge into the PRD (`--tier product`) → one check on the merged PRD (`critique --review-of <writer>`: Muse > Agy sonnet > Claude for neon's draft), one revise round → ★ polish for Heavy ★ (`--tier star`: Agy opus > Claude opus) → Ivan approves. Decisions go to "Open decisions" with options.
- **🔍 UX → `ux-synthesis.md` / Notion:** research with sources, hydrogen + luna side by side (`swarm --aliases "gem-app-hydrogen codex" --web`, Ivan 2026-12-13; a failed worker is skipped and the other's sources still count; if both fail, `--tier ux --web`) → deep research only when Ivan asks (`delegate gem-app --web` ∥ `delegate agy-opus --web --fallback claude-opus`, then neon merges and keeps every source) → extract insights per source (`swarm --aliases "gem-app muse-app" --replace`: neon ∥ Muse, luna as backup; Muse is skipped on other people's data) → draft Discover/Define (`--tier ux`: hydrogen > Muse > luna > agy) → check → merge Define (`--tier ux`) → Develop/Deliver (`--tier ux`), then one check → ★ polish for big work (`--tier star`) → Ivan approves. Ivan runs real-user tests. Edits to existing docs (nothing new to find) are one pass.
- **🎨 UI → `tokens.json` + screens:** moodboards (Ivan builds and picks; `swarm --aliases "gem-app-hydrogen codex"` suggests words and reference links, neon as backup) → visual directions (`--tier ui`: hydrogen > luna > agy; Ivan picks) → design system structure + lint script (`delegate agy-opus --star --edit --fallback claude-opus`) → pilot screen (`delegate agy-sonnet --edit --fallback claude`; Ivan approves; hydrogen checks its code) → remaining screens two at a time when they share no files, otherwise one at a time (`delegate --tier ui --edit --in <files> ... [--edit-push]` or `delegate gem-app --edit --edit-files … --edit-auto`; the check inside controlled-edit is its review, Principle 2) → final polish: run the lint script, then Agy opus > Claude opus fixes only the flagged screens and hydrogen checks those fixes → Ivan's Design QA. No model critique on UI design: Ivan reviews screens himself (Principle 2).
- **🛠️ Dev → code + `review.md`:** code ∥ tests (when targeting separate files): `delegate --tier dev --edit --in <files> ... [--edit-test ...] [--edit-push|--edit-pr]` (Muse > neon > luna > agy for code, or `--in <test-files>` for tests; put the PRD acceptance criteria in both task texts so controlled-edit's internal check reviews correctness, security, and acceptance, and `--edit-commit`/`--edit-push`/`--edit-pr` still runs if it falls back to `codex`/`agy`; Principle 2) → build/test fix loop, at most 2 rounds (`--tier dev --edit`: luna > agy, with optional `--edit-commit`/`--edit-push`) → only if the fix loop changed files without `--edit-auto`: one review of those changes with the code and tests attached (`delegate --tier review --review-of codex`, hydrogen first) → ★ for hard bugs (`--tier star`) → Ivan approves. In the whiteboard practice app: code neon > luna > agy, tests luna; neon's code is checked inside its call (Agy sonnet > Claude), luna's tests by hydrogen.
- **🩹 Bug fixes and tweaks** (Ivan, 2026-12-13): size each item by actual investigation scope and blast radius, then light: `--edit` starts with neon (`gem-app` > luna > Agy > Claude), while read/discovery starts with luna (`codex` > Agy > Claude) (`--tier bug-light`); normal: `--edit` starts with neon (`gem-app` > Agy > luna > Claude), while read/discovery starts with luna (`codex` > Agy > Claude) (`--tier bug-normal`); heavy (complex/multi-file unknown cause or risky): Agy > Agy sonnet > Claude (`--tier bug-heavy`); really hard: Agy opus > Claude opus (`--tier star`). When target files are known, run `delegate --tier bug-light|bug-normal --edit --in <files> [--edit-test …] [--edit-push|--edit-pr]`; neon runs via controlled-edit and falls back to luna/Agy/Claude while preserving `--edit-commit`/`--edit-push`/`--edit-pr`. When the bug's place is unknown, luna finds the files first (`--tier bug-light`, read; in place under G4 when the orchestrator is Luna). Every neon fix is checked inside its `--edit-auto` call by Muse, then Agy sonnet (checker rule), and that check is its review (Principle 2). One writer per file at a time; every fix reproduces before and after; a fix written without `--edit-auto` gets a read-only review, except a light fix that skips it under Principle 2.
- **Changing product-workspace:** worktree off `main` → edit + verify (`--tier dev --edit --in <files> ... --edit-pr`, plus tests in `global/bin/tests/`, `test_*.py`, soulgen check for `global/bots/`) → read-only review (if not already checked via `--edit-auto`) → PR (opened without asking) → merged on Ivan's "merge".
- **Skills:** name worker skills with `--skill` (defaults: Product `create-prd`; UX `user-research research-synthesis`; UI `impeccable antislop-ui`). Each skill adds its whole SKILL.md to the worker call, so add others (`mobile-native`, `emil-design-eng`, `ask-emil`) only on a step that needs them.

## 7. Lessons (max 20; adding one means merging or removing one)

1. Pass every cited source with `--in` on `critique` and review steps (read inputs auto-inline up to 90 KB generally and up to 400 KB for Muse both standalone and in chains, while `gem-app` attaches `--in` files with no byte cap; omitting `--in` forces slow repo searches).
2. `gem-app` and `muse-app` do read-only attached-input work, controlled edits (explicit `--edit --edit-files` or `--tier <step> --edit --in ...` in a clean linked worktree; `--edit-test` optional for docs/config/non-Node; `--edit-commit`/`--edit-push`/`--edit-pr` supported; `controlled-edit/README.md`), and host-mediated `--github-write`; they never take a plain `--edit` step without target files or read Notion. Steps whose worker reads Notion pass `--notion`.
3. A web research chain needs `--web` even when agy leads, or a Claude fallback can't search. Steps that read raw interviews never use `--web`.
4. Research needs `--timeout 1200`; 540 s split over three models kills all of them.
5. One `critique` call per draft runs its critics (1 by default, 2 with `--count 2`/`--two`); a second call on the same unchanged draft is refused (round 2 critiques the revised draft).
6. UI contrast ratios are computed by a script, never estimated; `tokens.json` records the font source.
7. Tests change only with reviewer approval.
8. Read Notion tool output with `notion-md`, never by hand.
9. Never auto-apply a failed critique's findings: fixes are a new worker run.
10. Dry runs are observation-only: log mismatches, change nothing until the run ends.
11. Same-file items run one after another, never two writers at once.
12. Claude runs at normal effort, never max.
13. Figma reads need Figma desktop open with the Desktop Bridge plugin, so Figma steps run on Orca only (`--figma`; unavailable and refused on Hermes). Never read whole files over the Figma API: the Starter plan allowance runs out after a few reads (429 for about a day).
14. Before you delegate, read the files Ivan names and put the exact facts in the instructions (the exact typo, the next unchecked item, the lines to change): the worker can't see the chat. When Ivan names where a new document goes, use that path as `--out`; for an edit, `--out` is the report, never the file being edited (LUNAXGEM-007 benchmark).

## 8. References and maintenance

Read `references/maintenance.md` before editing this skill. Read the others only when needed: `references/bug-fix-pipeline.md`, `invoking-workers.md`, `run-log.md`, `commands.md`, `re-entry-maps.md`, `path-b.md`, `dry-run-procedure.md`, `maintenance.md`. Archive (reference only, not active rules): `archive/v1-pipeline-and-fallbacks.md`, V1's pipeline steps and fallbacks for the OpenCode / `legacy` profile.
