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
3. **Judgment:** you choose size, steps and models, show them in the pre-flight, and Ivan's "go" approves them.

The **model menu**, **playbooks** and **lessons** below are information to decide with, not rules to obey. When they don't fit a case, use the principles and say why in the pre-flight.

## 1. Guardrails

| # | Guardrail | Enforced by |
|---|---|---|
| G1 | Ivan approves: "go" before any build, fix or change; "push" before any Notion write; "merge" before anything reaches `main` (the docs-only Notion mirror PR is pre-approved: `app-AGENTS.md`); also before deleting data, uninstalling or restarting a gateway. Any `delegate` step needs "go", read-only included; only chat answers with no file skip it. | you + `repo-guard`, `delegate` |
| G2 | Raw research (interviews, participant details) goes only to models in the menu (all paid). Never add a free model. `gem-app` may get raw research (Ivan accepted its history and training setting staying on, 2026-12-08). Keep raw research out of web research steps: run desk research and interview synthesis as separate steps. | `delegate` (menu only), you |
| G3 | ★ (critical) steps run Opus first (`agy-opus`, `claude-opus`), with `agy-neon` as the only fallback below Opus. If none is left, ask. | `delegate --star` |
| G4 | Orchestrators never do the work themselves (research, writing substance, design, code, diagnosis, review): they delegate. Workers never re-delegate. Exception: Ivan says "fix it yourself" for one task. | `app-AGENTS.md` scope line |
| G5 | All model calls go through `delegate`, `critique` or `swarm`. Fallbacks run inside `delegate` (the `--tier` chain), never by calling another model by hand. | `delegate` |
| G6 | A model never reviews work from its own family. Families are Claude, Gemini, GPT, GLM, DeepSeek and Hy4; aliases and available models depend on the selected profile. | `critique` (Product/UX critics use profile-configured critics); Dev reviews use an available cross-family reviewer. `gem-app` (Gemini) may critique Product, UX or Dev work with all inputs attached, only when the author is known and not Gemini. `delegate` reviews use `--review-of`. |
| G7 | No edits on `main`: changes go through a worktree or branch, and git actions pass `repo-guard check`. Bots never create repos. | `repo-guard`, `delegate --edit` |
| G8 | Every step is logged in `docs/logs/<task-id>.md` (a Product/UX "push" logs in the Notion page `## Log` until the mirror copies it); pipeline status lives in `.pipeline/` via `pipeline-log.py` (never hand-edit it). | `delegate`, `critique`, `pipeline-log.py` |
| G9 | When you show Ivan a substantive Product/UX draft in chat, add one line: "critique: <file>" or "no critique: <why>". "push" then writes straight away, with no checks. | you (pushes go through the Notion connector, so no code check) |
| G10 | "go" covers every step in the pre-flight. Stop when they are done, and earlier before a ★ step, when something needs Ivan, or when a critique fails its second round: short summary, output file, suggested next step. Never start work beyond the pre-flight without Ivan. | you |

## 2. Principles

1. **Cheapest tier that does the job well.** The Sizing framework picks it; go up a tier only when the job needs it, and say why.
2. **Substantive work gets checked.** Drafts, merges, code and research get a critique or review by another family. Every code fix gets a read-only review, however small. Small doc edits (typo, wording, one value) don't.
3. **Research means evidence.** Search the web; record link, author, year, peer-reviewed or not, and a key quote for every source.
4. **Size is scored, not guessed.** Score every step with the Sizing framework (Judgment) and let the score set the run. If you score lower than earlier for the same task, say so.
5. **Change only what was asked.** Show the diff; Ivan approves.
6. **Verify, don't claim.** Fixes reproduce before and after; reports quote files and logs. If you don't know, say "not found".
7. **Let the tools handle failures.** Give `delegate` the right `--tier` and a long enough `--timeout`; don't improvise model calls.
8. **Ask only when it's Ivan's call:** scope, UX choices, ★ work, deleting data, merges, or no model left. After "go", decide pipeline questions yourself and report them in one line.
9. **Finish the project before perfecting the pipeline.** Pipeline issues that don't block work go on a list.
10. **Plain, short replies** (`global/standards/replies.md`).

## 3. Judgment: pre-flight, run, report

**Sizing framework.** Score each step on three factors, 1–3 each:

| Factor | 1 | 2 | 3 |
|---|---|---|---|
| **Hard** (thinking needed) | copy, extract, typo, one value | check, extend, align, known fix | new evidence, synthesis, rewrite conclusions, unknown cause |
| **Critical** (cost if wrong) | scratch, internal draft | doc Ivan reviews, a screen, a normal bug or code change | changes approved decisions or Notion conclusions; crashes, data loss, security, payments |
| **Big** (volume in + out) | one section or small file | one page or a few files | several full pages, many files, or ready-to-apply edits across pages |

**Score = Hard × Critical × Big**, and the score sets the run:

| Score | Size | Tier | Check | Fallbacks | Timeout |
|---|---|---|---|---|---|
| 1–3 | Light | Cheap | none for docs; read-only review for code | tier chain | default (300) |
| 4–8 | Normal | Medium | critique or review by another family | tier chain | default (research 1200) |
| 9–17 | Heavy | High (never Cheap) | critique by another family | the tier chain (2) | 1200, in the background |
| 18–27 | Heavy ★ | High, then ★ polish (G3) | critique, then Ivan | the tier chain (2) | 1200, in the background |

Overrides:
- **Big = 3: split, then run the parts in parallel.** Split per page, file or item group so each part's inputs stay under 100 KB, and score each part again:
  - mechanical parts (Hard 1–2: extract, check quotes, apply a list) → Cheap whatever the part's score, up to 4 at once on Orca and 2 on Hermes (`delegate` calls in the background);
  - judgment parts (Hard 3, or needs all inputs at once) → Medium/High, in parallel with the rest;
  - join the results with one Medium merge step only when the parts must be combined.
  `delegate` refuses one call with 100 KB+ of inputs on a Cheap model or with `--timeout` under 900.
- Any factor at 3 never runs on Cheap (after a split, this applies per part).
- Failed before (timed out, cut off, or failed critique twice): the re-run goes one size up, or splits if Big = 3. Heavy stays Heavy: ★ comes only from the score.
- Unclear scope (you can't name the pages or files): ask one question before scoring (Principle 8).
- A step with raw interviews never uses `--web` (G2).

**Pre-flight** (before "go", at most 8 lines):
```
Task: <one-line restatement>
Size: <light | normal | heavy | heavy ★> (H<n>×C<n>×B<n>=<score>) — <why> [lower than earlier: <why>]
Steps: <e.g. research → draft → critique>
Tier: <step: tier, "∥ ×n" for parallel parts> — <why, one line>
Asks: <anything that needs Ivan, or "none">
```

**After "go":** run all the steps in the pre-flight, fall back without asking, one line per switch; a failed critique gets one revise + re-critique round without asking. A call that fails with its fallback list used up is re-run through `delegate` with the rest of the tier's default chain: switching models is never "work beyond the pre-flight". Park only when no allowed model is left. Stop per G10.

**Report:** `Step · Model` + up to 5 lines: what ran, which model actually ran, output file, verification, verdict.

**Parked** (only when nothing allowed is left, or on ★):
```
[Parked · <Phase> · <Task> · <step>] <model> failed (<reason>, resets ~<time>) · inputs <unchanged | CHANGED>
Options: <allowed models> · wait for reset · skip · type a model
```

## 4. Model menu (tiers)

**Pick a tier, never a model.** `delegate --tier <tier>` resolves that tier through `models.env` for the active profile, skips blocked models, and adds `gem-app` only in the permitted read-only cases below. `MODEL_PROFILE` in `models.env` selects `subscriptions` or `legacy`; `ORCA_KIT_PROFILE` overrides it for one invocation. Name a single model only for an allowed exception stated in the pre-flight.

For the `subscriptions` profile, default tiers use native Codex, Claude and agy models. `gem-app` is an additional explicit or fallback option for noncritical read-only synthesis and cross-family G6 critiques (Product, UX, or Dev) when all inputs are attached and its family (`gemini`) differs from the author. It cannot edit files or run ★ steps. No model selection changes the orchestrator or war-room debate defaults. The `legacy` profile retains specialist and OpenCode routing. ★ steps keep the Opus-first gate (G3) in every profile.

| Tier | Use for | Read-only chain | Edit chain |
|---|---|---|---|
| `cheap` | Light steps, mechanical parts | `models.env` profile chain | `models.env` profile chain |
| `cheap-extract` | extraction, raw-data parts, doc edits | `models.env` profile chain | `models.env` profile chain |
| `cheap-newcode` | brand-new code only | `models.env` profile chain | `models.env` profile chain |
| `medium` | Normal steps, merges | `models.env` profile chain | `models.env` profile chain |
| `high` | Heavy steps, judgment | `models.env` profile chain | `models.env` profile chain |
| `star` | ★ steps (G3) | Opus first; profile-configured fallback chain | Opus first; profile-configured fallback chain |

The active profile's chains are defined in `models.env`. Reviews through `delegate` add `--review-of <author model>` to drop the author's family from the chain (G6). Do not replace profile-aware tiers with hardcoded specialist aliases in worker instructions.

Model reference (for reading reports; specialists are reached through their tiers):

| Alias | Profile | Role / limits |
|---|---|---|
| Native Codex, Claude, agy aliases | `subscriptions` | Default tier members, as configured in `models.env`; use tiers rather than naming aliases. |
| Specialist aliases, including OpenCode models | `legacy` | Retained for legacy tier routing; use tiers rather than naming aliases. |
| `gem-app` | `subscriptions` | Attached-input read-only synthesis and cross-family G6 critiques (Product/UX/Dev); never `--edit` or ★. |
| `muse-app` | `subscriptions` | Personal/non-commercial delegated workloads via `global/bin/muse-app`; ineligible for G6 critiques or ★ until verified. |
| Opus aliases | Both | ★ steps only, Opus first (G3); fallback follows the active profile's star chain. |

Quota and blocked-model handling are managed by the routing configuration; check the active profile and model-block settings when a tier is exhausted.

## 5. Tools

- **Direct worker routes (Orca & Hermes):** Never search unrelated services or directories to locate workers. Reach `gem-app` directly via `delegate gem-app` or `critique` (backed by `gemini-app` CLI; read-only attached inputs and cross-family G6 reviews), and reach `muse-app` directly via `delegate muse-app` (backed by `global/bin/muse-app`; personal/non-commercial workloads, not G6 critiques until verified).
- `orca-kit-doctor --preflight [--alias a] [--role r] [--edit] [--figma] [--notion]`: fast (<1s), deterministic, zero-network task-scoped prerequisite check (CLI presence, shared quota-pool block status, git branch, Hermes Figma guard).
- `delegate --tier <tier> @<instr file> --out <file> --task <id> [--role r] [--in file]... [--edit] [--web] [--notion] [--figma] [--no-inline] [--review-of <author>] [--skill s] [--timeout s]` (or `delegate <alias> … [--fallback "a b"] [--star]` as the stated exception). One `--in` per file; read steps auto-inline `--in` text up to 90 KB (`--no-inline` opts out). Instructions longer than one line go in `/tmp/pipeline-instr/<task>.md`.
- `critique <file> --task <id> [--role r] [--count 1|2] [--two] [--criticality 1|2|3] [--in <source>]... [--review-of <author>] [--only alias] [--prev <critique>]`: defaults to 1 qualified independent cross-family critic with availability-aware fallbacks; pass `--count 2` or `--two` when risk warrants a second critic (`--only`: single chosen critic, no fallback). Pass cited sources via `--in` so critics don't re-search the repo. Verdicts: `[BLOCKING]` / `[FOLLOW-UP]`, `VERDICT: pass|fail`; only BLOCKING fails. Round 2 runs without asking; after 2 fails on one model, `delegate` refuses a third: go up a tier.
- `swarm "<instr>" --aliases "a b" --out <merged> --task <id> --in ...`: parallel workers; continues while at least 2 succeed.
- `review-round`, `notion-md`, `pipeline-log.py`: see `references/invoking-workers.md` and `references/run-log.md`.
- **Timeouts:** `--timeout` covers the whole fallback chain, and each model keeps back half the rest for the next one. If `--timeout` + 60 s is longer than your shell tool allows, run in the background and wait for the ✓/✗ line. If a call is cut off, re-run the same command.
- **Results:** read the printed `SUMMARY`; `READ FULL: yes`, a step's stop, or Ivan asking means read the whole file.

## 6. Playbooks (usual shapes, not requirements)

- **Product → `PRD.md`:** swarm (hypotheses, users, risks) → framing draft → critique → merge into the PRD → review by the other family → ★ polish for Heavy ★ → Ivan approves. Decisions go to "Open decisions" with options.
- **UX → `ux-synthesis.md` / Notion:** research (web, sources) → extract insights per source → draft (Discover/Define) → critique → merge → Develop/Deliver → ★ polish for Heavy ★ → Ivan approves. Ivan runs real-user tests. Edits to existing docs (nothing new to find) are one pass; revisions with new findings go through research → draft → critique.
- **UI → `tokens.json` + screens:** directions (Ivan picks) → design system draft → ★ polish (Heavy ★) + lint → pilot screen (Ivan approves) → remaining screens one at a time → Ivan's Design QA. No model critique on UI: Ivan reviews.
- **Dev → code + `review.md`:** code + tests in parallel → build/test fix loop (up to 3 rounds) → review (security + PRD acceptance) → ★ for hard bugs → Ivan approves.
- **Bug fixes and tweaks:** size each item; light fixes on `--tier cheap`, bigger ones on `medium`/`high`; one writer per file at a time; every fix reproduces before and after and gets a read-only review.
- **Changing product-workspace:** worktree off `main` → edit + verify (tests in `global/bin/tests/`, `test_*.py`, soulgen check for `global/bots/`) → read-only review → PR → Ivan merges.
- **Skills:** name worker skills with `--skill` (defaults: Product `create-prd`; UX `user-research research-synthesis`; UI `impeccable antislop-ui`, + `mobile-native` for screens).

## 7. Lessons (max 20; adding one means merging or removing one)

1. Pass every cited source with `--in` on `critique` and review steps (read inputs auto-inline up to 90 KB; omitting `--in` forces slow repo searches).
2. `ds-flash` only for brand-new code, never fixes to existing files.
3. `gem-app` can only perform the permitted read-only attached-input work; it cannot edit files or read Notion. Steps whose worker reads Notion pass `--notion`.
4. A web research chain needs `--web` even when agy leads, or a Claude fallback can't search. Steps that read raw interviews never use `--web`.
5. Research needs `--timeout 1200`; 540 s split over three models kills all of them.
6. One `critique` call per draft runs its critics (1 by default, 2 with `--count 2`/`--two`); a second call on the same unchanged draft is refused (round 2 critiques the revised draft).
7. UI contrast ratios are computed by a script, never estimated; `tokens.json` records the font source.
8. Tests change only with reviewer approval.
9. Read Notion tool output with `notion-md`, never by hand.
10. Never auto-apply a failed critique's findings: fixes are a new worker run.
11. Dry runs are observation-only: log mismatches, change nothing until the run ends.
12. Same-file items run one after another, never two writers at once.
13. Claude runs at normal effort, never max.
14. Figma reads need Figma desktop open with the Desktop Bridge plugin, so Figma steps run on Orca only (`--figma`; unavailable and refused on Hermes). Never read whole files over the Figma API: the Starter plan allowance runs out after a few reads (429 for about a day).

## 8. References and maintenance

Read `references/maintenance.md` before editing this skill. Read the others only when needed: `references/bug-fix-pipeline.md`, `invoking-workers.md`, `run-log.md`, `commands.md`, `re-entry-maps.md`, `path-b.md`, `dry-run-procedure.md`, `maintenance.md`.
