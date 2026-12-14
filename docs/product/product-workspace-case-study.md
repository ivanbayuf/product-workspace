---
title: "Product Workspace — Case Study: Worklist, Pipeline & System Definitions"
source_page_id: "427d35644db78151ae73e51468fd0ce2"
source_url: "https://app.notion.com/p/Product-Workspace-Case-Study-Worklist-Pipeline-System-Definitions-427d35644db78151ae73e51468fd0ce2"
last_edited_time: "2026-12-05T09:18:00.000Z"
target_repo_path: "docs/product/product-workspace-case-study.md"
---

Product Design Case Study • Internal Operating System • `multi-model-pipeline` v1.4.0

How a solo multi-product workflow across laptop (Orca bots) and mobile (Hermes / Telegram) was structured into one Git-canonical worklist, multi-model orchestration pipeline, and human-gated operating system.

> The system in one line
>
> `product-workspace` is the shared Git brain that turns Product → UX → UI → Dev work across multiple product repos into a single cross-device worklist (`todo.py`), append-only task memory (`docs/logs/`), tiered multi-model execution (`SKILL.md` v1.4.0), and explicit human approval gates.
>
> Repository: `~/code/product-workspace` • Canonical branch: `main` (HEAD `100cd8d`) • Surfaces: Orca (`~/.orca/bots`) + Hermes (VPS / Telegram) + GitHub (`gh`) + Notion (published KB)

> Read this first — what this case study is, and is not.
>
> This is an **internal operating system** designed and built for **one primary operator (Ivan)** working alongside AI role bots and contributor branches (`Muse`, `Claude Code`). There are **no external team surveys, adoption telemetry, or outside usability tests** behind it.
>
> Every claim in this document is labelled honestly for what it is:
>
> - **Observed** — Hit directly in real runs, task logs (`PIPE-001`–`PIPE-017`, `UX-004`), or workspace state.
> - **Decision** — Explicitly approved by Ivan in `AGENTS.md`, standards, or task logs.
> - **Assumption** — A design choice not yet stress-tested outside Ivan's own workflow.
> - **Shipped** — Verifiable in `product-workspace` files, Git commits, and test runs as of 2026-11-29.
>
> The product-design structure is real — **Overview → Discover → Define → Develop → Deliver → Evaluate** (aligned with `global/process/ux.md` and `global/templates/case-study.md`). Nothing here invents metrics or external research.

## Overview

I built `product-workspace` for myself for two reasons: first, so I can work freely across **laptop (Orca)** and **mobile (Hermes / Telegram)** without tasks or context drifting apart; and second, because **one AI coder or designer working alone is not viable** — I wanted separate AI models to **critique each other** independently before anything reaches human review.

Without one shared operating system, parallel repos broke down: tasks were scattered across local folders, model configs diverged, quota limits stalled handoffs mid-step, and agents risked leaking raw research or overwriting approved artifacts. `product-workspace` solves this by making Git the single canonical source of truth, unifying all cross-repo work into one synced worklist (`todo.py`), and encoding the **Product → UX → UI → Dev** workflow into `SKILL.md` v1.4.0 with independent peer critique (critics never review work they wrote), tiered fallback recovery, computed staleness, non-linear re-entry, and mandatory user approval gates.

---

## 01 — Discover: Why a multi-repo, multi-model workflow broke down in practice

**Observed** — Across `PIPE-001` through `PIPE-017` and active product work (`UX-001`, `UX-004`), four concrete failure patterns emerged when running AI-assisted product design and engineering without a shared operating system:

| Friction Observed | Where it showed up | Impact on work |
| --- | --- | --- |
| **1. Split pipeline definitions caused silent drift** | `pipelines.md` vs `SKILL.md` (`PIPE-001`); `CRITICS_*` vs `bot.json` (`PIPE-002`); `fallback` chains (`PIPE-017`); `smoke-test/AGENTS.md` (`PIPE-017`) | Different tools and bots followed outdated model chains or incompatible rules |
| **2. Quota & timeout failures stalled handoffs** | `UX-004` (`codex` limit stalled bot turn in-place); `PIPE-008` (ordinal reset string fell back to 6h); `PIPE-007` (partial output without finish marker) | Work halted silently, lost context, or looped without returning to the primary model after reset |
| **3. Worklist fragmented across laptop, mobile & GitHub** | Personal reminders, `tasks.json`, `docs/logs/*.md`, `backlog.md`, Orca bot items, and GitHub PRs lived separately (`PIPE-012`–`PIPE-017`) | Checking "what's on my to-do list?" gave different answers on laptop (Orca) vs mobile (Hermes) |
| **4. Privacy & approval boundaries were informal** | Raw interview transcripts vs free/redacted models; direct edits vs approved `main` / Notion (`AGENTS.md`, `approvals.md`) | Risk of sending raw participant data to free models or letting agents self-approve / overwrite approved work |

> Discover insight — **Observed**
>
> The bottleneck was not single-model speed — it was **device parity, independent AI critique, and human governance**: working smoothly across laptop and phone, having separate models critique each other instead of trusting one solo coder, recovering cleanly when a model hits a limit, and keeping human approval separate from agent execution.

### What Discover deliberately did not do

- No interviews with outside product teams or external developer surveys.
- No benchmark claims comparing agent productivity or time-saved percentages.
- All findings come from **Observed** operational friction documented in `docs/logs/` and `.pipeline/plans/backlog.md`.

---

## 02 — Define: One operator, four roles, and strict human gates

### Users & Roles (by motivation, constraints, and boundary)

| Actor | Motivation & Context | Boundary / Constraint |
| --- | --- | --- |
| **Ivan (Operator & Sole Approver)** | Runs multiple apps part-time across Mac (Orca) and mobile (Hermes / Telegram); needs instant status and high-leverage review | Sole authority for stage gates, `main` merges, Notion publication, and public portfolio releases |
| **Role Bots (**`Product`**, **`UX`**, **`UI`**, **`Dev`**, **`To Do`**)** | Execute phase work inside each app repo (`~/code/*`) and delegate specialized steps | Never self-approve, never commit to `main` (except `todo.py --sync` for `indexes/todos.md`), never write Notion unasked |
| **Independent Contributors (**`Muse`**, **`Claude Code`**)** | Explore or build on dedicated branches (`muse/*`, `claude/*`) on Ivan's Mac | Reviewed at pinned commits and combined on integration branches; never overwrite `hermes/work` or `main` |

### Operator Journey — Before vs. With `product-workspace`

| Moment | Before | With `product-workspace` (Current) |
| --- | --- | --- |
| **Check what needs attention** | Open multiple repos, GitHub PRs, Orca tabs, and notes manually | Run `python3 global/scripts/todo.py digest --sync` (identical verbatim output on Orca and Hermes) |
| **Run a Product / UX / UI / Dev step** | Pick models ad hoc; repeat context across sessions | Follow `SKILL.md` v1.3.0 tables via `delegate` / `critique`; read latest entry in `docs/logs/<TASK-ID>.md` |
| **Model hits quota or times out** | Step stalls or gets retried blindly on an arbitrary model | `delegate --fallback` parses reset time (else 6h), switches per §3 order with hard guards, and auto-returns after reset |
| **Fix one detail after approval** | Risk rerunning an entire phase or guessing what changed | Use §8 Re-entry maps + `pipeline-log.py` computed ref-staleness; approve **diff-only** touch-ups |
| **Publish to Notion or Portfolio** | Blurred line between draft, merged, and published docs | Separate explicit gates: Git PR merge ≠ Notion publication ≠ public portfolio release |

### Problem Statement

> Working alone across parallel product repositories on both laptop and phone, a single-model AI workflow is not viable: specs drift across devices, blind spots go unchallenged without independent AI peer critique, and quota or session interruptions break continuity without strict human gates.

### How Might We… (Ranked)

1. **HMW 1 (Lead — Worklist Parity):** unify personal to-dos, repo task registries, task logs, parked backlogs, Orca bot items, and GitHub PRs/issues into one deterministic digest synced between laptop (Orca) and mobile (Hermes)?
2. **HMW 2 (Resilient Orchestration):** route every Product → UX → UI → Dev step to the best value-tier model while automatically recovering from quota/temporary failures *without* violating raw-research privacy or quality gates?
3. **HMW 3 (Non-Linear Human Control):** let the operator inspect, pause, re-enter, or patch a single token, finding, or feature without silently invalidating approved work or requiring a full rerun?

### Prioritisation & Explicit Non-Goals

- **Decision — Git canonical, Notion published:** Editable specs and history stay in Git; Notion receives approved snapshots only (never a branch/merge workspace).
- **Decision — Manual-first control:** The pipeline never chains phases automatically; it stops after every step, summarizes the output file, and waits.
- **Explicitly excluded:** Autonomous agent merges to `main`, silent auto-publication to Notion, whole-file `git HEAD` staleness baselines (which break once files are committed), and raw interview data on free models.

---

## 03 — Develop: Designing the System Mechanics & Iterating Through Failures

### Core Design Principles

1. **Single canonical spec, runtime-scoped config (**`PIPE-001`**, **`PIPE-017`**):** `SKILL.md` is the one pipeline spec; `pipelines.md` is an 11-line pointer; `models.env` holds runtime model IDs, `SWARM_MAX_WORKERS="3"`, and `ROLE_*`/`CRITICS_*` bindings.
2. **Privacy & quality hard guards (**`SKILL.md`** §6, Data rule):** Paid models only (`claude`, `claude-opus`, `codex`, `luna-oc`, `ds-flash`, `glm-flash`) for raw interviews; `--redacted` required for `agy*` / `nemotron` / `agnes` on Product/UX; `claude-opus` reserved for `★` steps and never auto-dropped; critics never review work they wrote.
3. **Computed, ref-scoped staleness (**`SKILL.md`** §7):** `state.json` never stores `stale`; staleness is computed at runtime by comparing current input hashes and exact stored `refs` values (token values or UX finding section hashes) recorded when the step ran.
4. **Scoped re-entry (**`SKILL.md`** §8):** Touch-ups fix only what was asked, store a pending diff in `.pipeline/pending/<run_id>.diff`, verify and apply it on approval, and mark only downstream items referencing the changed ref as stale.
5. **Single-file To-Do exception (**`PIPE-012`**):** `indexes/todos.md` is the *only* file allowed to auto-commit and push directly to `main` via `todo.py --sync` so Orca and Hermes never drift.

### Key Build Iterations (Friction → First Attempt → Current Design)

| Friction Hit (**Observed**) | First Attempt | What It Became (**Shipped**) |
| --- | --- | --- |
| Two competing pipeline docs (`pipelines.md` vs `SKILL.md`) drifted apart | Maintained both manually | **PIPE-001:** Reconciled into `SKILL.md` v1.1.0+; `pipelines.md` reduced to an 11-line pointer checked by `orca-kit-doctor` |
| `delegate` failures either stalled or had no automatic return after quota reset | Manual `fallback` menu (`PIPE-005`) + hardcoded chains | **PIPE-007 / PIPE-017:** `delegate --fallback` auto-switches by failure class (`model-blocks.env` with parsed reset epoch else 6h) + auto-returns; `fallback` aligned to §3 chains |
| Real Codex error (`Dec 15th, 2026 3:24 PM`) bypassed reset parsing | UTC/ISO-only date parser fell back to 6h | **PIPE-008:** Added local-TZ ordinal month/day/12h parser to `parse_reset_epoch` |
| `kimi-code` & ad-hoc model routing lacked balanced quality tiers | Early model list with `kimi-code` | **PIPE-011:** Replaced with `agy-med` / `agy` / `agy-neon` / `agy-carbon` tiers (`SKILL.md` v1.3.0), `--edit` restricted to `agy` only among Antigravity aliases |
| Worklist needed parity between Orca (Mac) and Hermes (VPS) without duplicating sibling GitHub clones | `todo.py` read local `product-workspace` only (`PIPE-012`) | **PIPE-017:** Discovers Orca repos, Orca bot items, sibling clones deduped by `github_slug`, and non-cloned GitHub repos via `gh api graphql`; verbatim output rule in `AGENTS.md` |

---

## 04 — Deliver: What Shipped (Reference Specification)

All definitions below reflect the shipped state on `main` (`100cd8d`) as of 2026-11-29.

### A. Unified Project Worklist (`todo.py`, `tasklock.py`, `docs/logs/`, `backlog.md`)

Work is aggregated across five sources by `python3 global/scripts/todo.py digest --sync`:

- **Personal To-Dos (**`indexes/todos.md`**):** Open/done ledger (`#id`); auto-closes items referencing a `done` `TASK-ID` or `CLOSED` `Backlog #N`.
- **Task Registry & File Locks (**`indexes/tasks.json`** via **`tasklock.py`**):** Statuses (`open`, `in_progress`, `blocked`, `in_review`, `done`, `paused`) and 24h single-editor file locks (`claim` / `release` / `status` / `set-status`).
- **Task Logs (**`docs/logs/<TASK-ID>.md`**):** Append-only start/end entries in each repo; `todo.py` reads the latest `Next:` and `Status:` lines.
- **Parked Backlog (**`.pipeline/plans/backlog.md`**):** Unscheduled items awaiting Ivan's pull.
- **Orca & GitHub Discovery:** `orca repo list --json`, `orca bot item list` (`needs_you`, `waiting`, `in_progress`, `planned`), sibling repos in `~/code/`, and `gh api graphql` for open PRs/issues and remote repo logs/tasks. *(Hermes VPS skips **`orca`** CLI cleanly and runs daily cron digests at 09:00 and 20:00 WIB.)*

#### Current Project & Worklist Snapshot

| Project / Repo | Local Path | Notion Link | Current State (**Observed**) |
| --- | --- | --- | --- |
| `product-workspace` | `~/code/product-workspace` | This page | `PIPE-001`–`PIPE-017` `done` in `indexes/tasks.json` (`DEV-001`, `DEV-002` also logged); **PR #7 (draft)**: `[UX] Define 2.1–2.4 — review + intensity delivery layer`; **1 open backlog item** (`#10`); unpushed task/log changes flagged |
| `heartbreak-recovery` | `~/code/heartbreak-recovery` | [Heartbreak Recovery App](https://app.notion.com/p/3fad35644db781efa462d844aab00fc8) | **Active:** `UX-001` (*in progress* — awaiting user review/approval of framing + product boundary/data-handling) and `UX-004` (*in progress* — awaiting worker report + Ivan's review of 2a/2b pipeline fixes) |
| `meeting-transcriber` | `~/code/meeting-transcriber` | [Meeting Transcription](https://app.notion.com/p/41cd35644db7803da85fc1288e467cd7) | Registered in Orca (`docs/logs/` present, empty) |
| `opencode-memory` | `~/code/opencode-memory` | — | Registered in Orca (`github.com/ivanbayuf/markdown-memory-orca`) |
| `portfolio-rebuild` | `~/orca/portfolio-rebuild` | [Portfolio 2026](https://app.notion.com/p/143d35644db7809a9491ff8eea976c3b) | Registered in Orca |
| `smoke-test` | `~/code/smoke-test` | — | Pipeline smoke-test repo (`SMOKE-PRODUCT`, `SMOKE-UX`, `SMOKE-UI`, `SMOKE-DEV` logs) |

- **Open Backlog (**`Backlog #10`**):** Revert `~/.orca/bots/ux/bot.json` and `~/.orca/bots/product/bot.json` from `"opencode"` (`luna-oc`) back to `"codex"` after Codex quota resets (\~2026-12-15), commit, and send both bots a test turn. *(Items **`#1`**–**`#9`** are CLOSED.)*
- **Open Personal To-Dos (**`indexes/todos.md`**):** None open (`#1` completed on 2026-11-29).

### B. Multi-Model Pipeline Specification (`SKILL.md` v1.3.0 & `models.env`)

### Model Aliases, Tiers & Runtime Config (`global/config/models.env`)

| Alias | Model | Plan / Provider | Tier | Primary Use |
| --- | --- | --- | --- | --- |
| `ds-flash` | `opencode-go/deepseek-v4.1-flash` | OpenCode Go | Cheap | Dev drafts, framing, swarms, critiques, UI screens |
| `glm-flash` | `opencode-go/glm-5.3-flash` | OpenCode Go | Cheap | Bug fixing, tests, critiques, UI screens |
| `luna-oc` | `opencode-go/gpt-6-luna` | OpenCode Go | Cheap / Raw | Fast extraction, raw-data swarms/merges |
| `agnes` | `agnes/agnes-3.0-flash` | Free (OpenCode) | Cheap (backup) | Manual last-resort backup only (requires runtime call path) |
| `nemotron` | `nvidia/nvidia/nemotron-3-ultra-550b-a55b` | Free (OpenCode) | Cheap (backup) | Manual last-resort backup only (requires runtime call path) |
| `agy-med` | `gemini-4-hydrogen-medium` | Google AI Pro | Light research | Quick public URL sweeps (Small UX #1) |
| `agy` | `gemini-4-hydrogen-high` | Google AI Pro | Medium | Non-PII execution, coding fallback, complex UI screens, UX #1/#5 (`--redacted`) |
| `agy-neon` | `gemini-4-neon-high` | Google AI Pro | Medium+ | PRD merge, Dev #3 review, Big UX (`--redacted`), `CODEX_FALLBACK` |
| `agy-carbon` | `gemini-4-carbon-high` | Google AI Pro | High (escalation) | Deep reasoning escalation only |
| `codex` | GPT-6 Luna via Codex | ChatGPT Go | Medium | UX #5 merge, Dev #3 review (when in quota) |
| `claude` | `sonnet` | Claude Pro | High | UX drafting, UI visual directions/design system/pilot, Product review |
| `claude-opus` | `opus` | Claude Pro | Highest | **★ Critical polish / hard-bug steps only** |

- **Runtime settings (**`models.env`**):** `SWARM_MAX_WORKERS="3"`, `ROLE_PRODUCT="ds-flash"`, `ROLE_UX="claude"`, `ROLE_UI="claude"`, `ROLE_DEV="ds-flash"`, `CODEX_FALLBACK="agy-neon"`, `CRITICS_PRODUCT="ds-flash glm-flash"`, `CRITICS_UX="ds-flash glm-flash"`, `CRITICS_DEV="agy-neon"`.
- **Case priorities:** Medium stops at `ds-flash` / `glm-flash`; High stops at `agy`, `luna` / `codex`, or `claude`; Critical (`★`) ends with `claude-opus`.

### Path A Phase Tables (Product → UX → UI → Dev)

#### 1. Product (Critical) → `PRD.md`

| # | Role | Primary | Fallback List |
| --- | --- | --- | --- |
| 1 | Swarm ∥: problem hypotheses, users, risks | `ds-flash`  • `luna-oc`, third `glm-flash` | `agy` (`--redacted`) → `agy-neon` |
| 2 | Draft framing from swarm output | `ds-flash` (or `codex` when reset) | `agy` (`--redacted`) → `agy-neon` → `claude` |
| 3 | Critique ∥ | `ds-flash`  • `glm-flash` | `agy` (`--redacted`) → `agy-neon` |
| 4 | Merge: brief, scope, PRD, acceptance criteria | `agy-neon` (`--redacted`; or `codex` when reset) | `agy-carbon` → `claude` |
| 5 | Review | `claude` | `claude-opus` |
| 6 | Polish ★ | `claude-opus` | Ask user |
| 7 | Approve | **User** | — |

#### 2. UX (High; Big tasks = Critical) → `ux-synthesis.md`

*(Small tasks: **`claude`** does it in one pass → user approves.)*

| # | Role | Primary | Fallback List |
| --- | --- | --- | --- |
| 1 | Research (public sources, URLs required, only if gaps) | Small: `agy-med` / `agy` · Big: `agy-neon`  • `claude --web --redacted` ∥ | `agy-neon` → `claude --web --redacted` |
| 2 | Swarm ∥: extract candidate insights, split by source | `ds-flash`  • `luna-oc`, third `glm-flash` | `claude` (if `--redacted`: `agy` → `agy-neon`) |
| 3 | Draft findings, personas, journeys (with IDs; read originals) | `claude` | `claude-opus` |
| 4 | Critique ∥ | `ds-flash`  • `glm-flash` | `luna-oc` (if `--redacted`: `agy` → `agy-neon`) |
| 5 | Merge: problems, IA, flows (cite finding IDs) | `codex` (out: `luna-oc` raw; `agy` std `--redacted`; `agy-neon` Big `--redacted`) | Raw: `claude` · Std `--redacted`: `agy-neon` → `claude` · Big `--redacted`: `agy-carbon` → `claude` |
| 6 | Polish ★ (Big only) | `claude-opus` | Ask user |
| 7 | Approve | **User** | — |

#### 3. UI → `tokens.json` + screens

| # | Role | Case | Primary | Fallback List |
| --- | --- | --- | --- | --- |
| 1 | Moodboards (optional helper: `agy` / `agy-neon`  • `image-generator`) | — | **User** | — |
| 2 | 2–3 visual directions → user picks | High | `claude` | `claude-opus` |
| 3 | Design system draft | Critical | `claude` | `claude-opus` |
| 4 | Design system polish ★ + lint script | Critical | `claude-opus` | Ask user |
| 5 | Pilot screen → user approves | High | `claude` | `claude-opus` |
| 6 | Swarm ∥: remaining screens, by screen | Medium | `ds-flash`  • `glm-flash`, third `luna-oc` (or `agy` on complex screens) | `agy` → `claude` |
| 7 | Design QA | — | **User** | — |

- **UI rules:** `tokens.json` must include font provider + link; contrast ratios must be script-computed (never estimated); screens use token names only; no model `critique` command for UI.

#### 4. Dev → `code` + `review.md`

*(Small tasks: **`ds-flash`** → **`glm-flash`** fix loop → user approves.)*

| # | Role | Case | Primary | Fallback List |
| --- | --- | --- | --- | --- |
| 1 | Swarm ∥: code / tests, per feature | Medium | `ds-flash` (code) + `glm-flash` (tests) | `agy` → `claude` |
| 2 | Build/test fix loop (max 3 rounds) | Medium | `glm-flash` | `ds-flash` → `agy` → `claude` |
| 3 | Review: security + PRD acceptance criteria | High | `agy-neon` (split with `codex` when reset) | `agy-carbon` → `claude` |
| 4 | Hard bugs / still failing after 3 rounds ★ | Critical | `claude-opus` | Ask user |
| 5 | Approve | — | **User** | — |

### Path B (Contributor Branches), Parking, State & Re-entry Rules

- **Path B (**`muse/*`**, **`claude/*`**):** Contributors work on dedicated branches reviewed at pinned commits and integrated on separate integration branches (`Product`, `UX`, and `UI` Path B tables in `SKILL.md`).
- **Parking & Resume (**`SKILL.md`** §4–5):** Fixed 5-option prompt (`1) recommended`, `2) next`, `3) wait for reset`, `4) skip`, `5) type a model`; `"!"` sticks for the run). Parked runs save input hashes, partial outputs, Dev branch/commit/round count, and decisions in `.pipeline/parked/<run_id>.json`.
- **Run Log & Staleness (**`pipeline-log.py`**, **`SKILL.md`** §7):** `.pipeline/runs.jsonl` (append-only) + `.pipeline/state.json` (derived cache) + `.pipeline/pending/<run_id>.diff` (applied & hashed before logging).
- **Non-Linear Commands (**`SKILL.md`** §8):** `status`, `run <phase> <step>`, `run <phase> from <step>`, `back <phase> <step> "note"`, `fix <file> "change"`, `next`. Diff-only approval for touch-ups unless substance changes.

### C. Orca Bots & CLI Toolkit

| Surface / Tool | Current Configuration / Purpose |
| --- | --- |
| `Product` bot | `opencode2` *(temp from **`codex`**)* — owns Product phase, runs `critique`, stops at gates |
| `UX` bot | `opencode2` *(temp from **`codex`**)* — owns UX phase, proposes sizing, runs parallel `delegate` critics |
| `UI` bot | `claude` — owns UI phase, builds one screen at a time vs pilot, no model `critique` |
| `Dev` bot | `opencode` — owns Dev phase (`build → review → fix loop → polish ★ → tests`) |
| `To Do` bot | `antigravity` — runs `todo.py` and returns `todo.py digest --sync` verbatim |
| `global/bin/*` (`~/.local/bin/`) | `delegate`, `critique`, `agent`, `fallback`, `hermes-delegate`, `orca-kit-doctor [--live]`, `orca-kit-clean` |

---

## 05 — Evaluate: Verification, Honest Scorecard, Open Gaps & Lessons

### Verified Checks & Artifacts (**Shipped** — no invented metrics)

| Check / Artifact | Verified Result | Source |
| --- | --- | --- |
| `global/bin/tests/test-delegate-fallback.sh` | **77/77 checks across 20 cases passed** (0 failed) | `docs/logs/PIPE-017.md` |
| `global/skills/multi-model-pipeline/test_pipeline_log.py` | **11/11 tests passed** | `docs/logs/PIPE-001.md`, `PIPE-011.md` |
| `global/scripts/test_todo.py` | **3/3 tests passed** (CRUD, digest aggregation, bare-remote sync) | `docs/logs/PIPE-012.md` |
| `todo.py digest --sync` | Verified live on 2026-11-29 across `product-workspace`, `heartbreak-recovery`, and GitHub PRs | Live run (2026-11-29) |
| `PIPE-002` parked backlog burndown | **9 of 10** parked items closed (`#1`–`#9`); `#10` intentionally waiting on Codex reset | `.pipeline/plans/backlog.md` |
| Team / external user analytics | **None** — internal `n = 1` operator system only | Honest scope boundary |

### Honest Scorecard

| Question | Verdict | Basis |
| --- | --- | --- |
| Is there one canonical source for pipeline rules and worklists across laptop and mobile? | **Yes** | **Shipped** — `SKILL.md` v1.3.0 + `todo.py digest --sync`  • `AGENTS.md` |
| Do `delegate` fallbacks and quota-reset returns behave deterministically under test? | **Yes** | **Shipped** — 77/77 fallback/doctor checks + `parse_reset_epoch` tests |
| Are human approval gates and raw-PII boundaries enforced in tooling? | **Mostly** — enforced in `delegate` and bot rules; `UX` bot in-place `codex` stall showed bot-level engine mismatch risk | **Observed** (`UX-004`, `PIPE-017`) |
| Would this system work smoothly for a multi-person external team? | **Unknown** | **Assumption** — built and evaluated for Ivan (`n = 1`) only |

### Known Open Gaps (**Observed**)

1. **`indexes/projects.yaml`** is still empty (**`projects: []`**)** even though 5+ project repos exist locally/in Orca (`heartbreak-recovery`, `meeting-transcriber`, `opencode-memory`, `portfolio-rebuild`, `smoke-test`).
2. **Bot engine drift & reliability:** `UX` and `Product` bots are temporarily on `opencode2` until Codex resets (\~2026-12-15, `Backlog #10`), and in this session a direct `bot:UX` question turn failed with an error (`orca_session_id:aa4d8443`), showing Orca bot availability still needs fallback resilience.
3. **Unpushed / pending project work:** `product-workspace` has unpushed task/log changes and **PR #7 (draft)**; `heartbreak-recovery` has `UX-001` and `UX-004` awaiting Ivan's review; CI checks on PRs remain unconfigured (`commits.md`).

### Lessons Learned

- **Two docs = guaranteed drift:** Keeping a separate `pipelines.md` and `SKILL.md` caused contradictions immediately; reducing `pipelines.md` to a pointer plus an automated `orca-kit-doctor` check eliminated the drift.
- **Process docs must match runtime reality:** A bot running on `codex` cannot execute a fallback when `codex` itself is out of quota—runner-level delegation (`delegate --fallback`) and `orca-kit-doctor` routing sync checks caught what prose rules could not.
- **Documenting an internal system as a case study forces honesty:** Separating **Observed** friction and **Shipped** checks from **Assumptions** keeps the workspace documentation trustworthy as the system evolves.

---

## Update — 2026-12-05 (v1.4.0)

All items below are **Shipped** on `main` since the 2026-11-29 snapshot (`100cd8d`) and keep the same `n = 1` boundary — no outside research and no invented metrics.

- **Evaluate — objective health loop (**`DEV-032`**):** A stdlib-only `pipeline_health.py` reads task logs across repos and reports go-to-PR time by tier, review blockers, extra rounds and failed tasks, worker runs per task, failures by model and cause, and the top three problems ranked by time lost. Hermes posts it to Telegram every three days as a no-agent cron; Ivan and Claude review it and pick fixes. A real run covered 52 tasks and 132 worker runs, and 5/5 script tests pass. This replaces "no telemetry" with a measured loop without claiming outside adoption.
- **Develop — the worklist stays live (**`DEV-029`**):** The digest pulls before reading, hides tasks with no log change in seven days (showing a stale count), and keeps the pull-by-default rule. 17/17 worklist tests pass. Pushing logs after each entry was deferred because logs live on worktree branches.
- **Develop — triage lives in one place (**`DEV-031`**):** The `product-workspace` tier list moved from `AGENTS.md` into `SKILL.md` §8 behind a single pointer. Worker notes now carry goal, symptom, file and line, the exact change and the check command when known; research notes carry the question and scope, never the expected answer.
- **Guardrail — the tool itself gets peer review (**`PIPE-043`**):** Changes to `product-workspace` tooling take one worker edit plus an independent read-only review, never the §3 Dev build swarm.
- **Guardrail — narrower agent reads (**`DEEPSEEK-002`**):** `--in` now refuses `/`, `$HOME`/ancestors and folders containing `.env`, and suggests a safe `.scratch/in/` copy instead; `DELEGATE_TIMEOUT` rose from 300s to 600s so slow critiques finish and write output. Shell checks 259/259, 28/28, 53/53 and 33/33, plus 22 pytest tests, passed.
- **Develop — UX phases follow the Notion tree (**`UXALIGN-001`**):** `ux.md` went from six phases to Discover / Define / Develop / Deliver; every output now maps to a §3 UX step. Step 5 split into 5 (Define merge) and 5b (Develop + Deliver, `agy-neon` primary); Codex was removed from UX steps.
- **Guardrail — bounded peer critique (**`ROUNDLIMIT-001`**):** Critiques label findings `[BLOCKING]` / `[FOLLOW-UP]` and carry a `VERDICT`; two failed rounds in a row on the same model end the loop (`delegate` exit 10), and `--prev` re-reviews only the changed slice. Applies to every role, not just Dev.
- **Decision — explicit **`go`** and a narrow orchestrator (**`PIPE-030`**, **`DEV-023`**, **`SCOPE-001`**):** Every build, fix or change task waits for Ivan's `go`; Minor fixes may start without it. Orchestrators only restate, triage, draft the worker note, wait, delegate and report — they never diagnose or edit source. Workers reproduce, fix and verify; a separate read-only worker reviews.
- **Decision — traceability and tool ownership (**`TRACE-002`**, **`NOTION-ALIGN-002`**):** Each Feature links Research → Problem → HMW → Solution → User Flow → Feature / PRD. Notion holds product thinking and UX logic, Figma visual design, Code implementation; new projects duplicate the Project Template page and phase pages carry short status summaries.

---

## Publication Status (`global/templates/case-study.md`)

| Channel | Approved by | Date | Commit | Result |
| --- | --- | --- | --- | --- |
| Notion (internal — `Projects & Work`) | User (requested in chat) | 2026-11-29 | `100cd8d` (snapshot basis) | Published & revised as case study |
| Portfolio (public) | — | — | — | Not released (separate approval gate) |

---

## Log

2026-12-05 · Added the v1.4.0 update section (objective health loop, live digest, single-place triage, worker-test rule, narrower `--in` grants); synced the public portfolio case study.

Related pages: [Portfolio 2026](https://app.notion.com/p/143d35644db7809a9491ff8eea976c3b) · [Heartbreak Recovery App](https://app.notion.com/p/3fad35644db781efa462d844aab00fc8) · [Meeting Transcription](https://app.notion.com/p/41cd35644db7803da85fc1288e467cd7)

2026-12-05 · Added four process-side decisions to the v1.4.0 update (UX phase alignment, bounded critique, explicit go gate, Notion traceability); portfolio page synced.
