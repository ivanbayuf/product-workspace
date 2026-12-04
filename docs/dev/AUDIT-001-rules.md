# Rules & Docs Audit (AUDIT-001C)

Scope: `AGENTS.md`, `README.md`, `global/standards/*`, `global/process/*`, `global/skills/multi-model-pipeline/SKILL.md`, `global/skills/multi-model-pipeline/references/*`, `docs/dev/hermes-only.md`.
VPS claims (`docs/dev/hermes-only.md:5-10`): `not verified: VPS unreachable in this read-only local audit`.

---

## High

### 1. Notion vs. Git conflict winner is contradicted between `app-AGENTS.md` and `documentation.md`
- **Locations:** `global/standards/app-AGENTS.md:35` vs `global/standards/documentation.md:25`
- **Evidence:**
  ```text
  $ rtk grep -rn "Notion.*wins\|Git wins" global/standards/app-AGENTS.md global/standards/documentation.md
  global/standards/app-AGENTS.md:35:   - **Precedence:** Git is the full project record. Product / UX content is edited in Notion first and mirrored to git `docs/` on push (never hand-edit the git copy). On conflict, live Notion wins for Product / UX content; git wins for everything else (process docs, `docs/logs/`, `docs/decisions/log.md`). Both beat bot memory.
  global/standards/documentation.md:25:3. Merging does not trigger portfolio release. If manual Notion edits conflict with Git, Git wins and the conflict is raised to the user (open item: exact conflict policy).
  ```
- **Impact:** Agents get opposite instructions on conflict resolution: `app-AGENTS.md` says live Notion wins for Product/UX content, while `documentation.md` says Git wins.
- **Smallest fix:** Update `global/standards/documentation.md:25` to point to `global/standards/app-AGENTS.md` precedence (live Notion wins for Product/UX content; Git wins for everything else, and raise unresolved conflicts to the user).

### 2. `AGENTS.md` Dev-triage `High` routes existing-file fixes to `Dev Step 1→3` (`ds-flash`), contradicting the no-`ds-flash`-on-existing-files and no-downgrade rules
- **Locations:** `AGENTS.md:42-43`, `AGENTS.md:59` vs `global/skills/multi-model-pipeline/SKILL.md:128`, `SKILL.md:194`, `SKILL.md:289`
- **Evidence:**
  ```text
  $ rtk grep -rn "Medium (agy-med\|High (Dev Step 1\|ds-flash.*existing\|Swarm.*code / tests" AGENTS.md global/skills/multi-model-pipeline/SKILL.md
  AGENTS.md:42:  - `Medium (agy-med, fallback agy-sonnet)`: multi-file rule/doc edits, or any change to `global/bots/`, `global/bin/`, or `global/scripts/`.
  AGENTS.md:43:  - `High (Dev Step 1→3, review agy-neon)`: new scripts/tools, cross-file behavior changes, or `Medium` still failing.
  AGENTS.md:59:10. **No direct source edits (Orca & Hermes):** Follow `global/skills/multi-model-pipeline/SKILL.md` Standing Rules #9 & #11 and §8 'Bug triage' only (no copy here, so it cannot drift). Never use `ds-flash` for fixes on existing files. The same no-direct-edit / Dev-triage rule applies to changes to `product-workspace` itself (see "Changing product-workspace" and "Checkout and worktrees" above).
  global/skills/multi-model-pipeline/SKILL.md:128:| 1 | Swarm ∥: code / tests, per feature           | Medium   | ds-flash (code) + glm-flash (tests)        | agy-sonnet → agy → claude     |
  global/skills/multi-model-pipeline/SKILL.md:272:  Model: bugs and tweaks on existing UI or code → `Bug triage` below (the tier picks the model) · brand-new feature or new UI screen only → ds-flash · PRD / UX docs → codex · token values → agy-sonnet (fallback claude). Never use ds-flash for fixes on existing files.
  global/skills/multi-model-pipeline/SKILL.md:289:Standing Rule #9 applies to every bug: the orchestrator never edits source files itself, even for a 1-line fix. Every fix routes through `delegate`. **`ds-flash` is ONLY for building brand-new features or screens (Step 1 / initial Step 6): never delegate fixes or tweaks on existing files to `ds-flash`, and never route UI fixes through §3 Step 6.**
  ```
- **Impact:** When a `Medium` (`agy-med`) fix on `global/scripts/` or `global/bin/` fails, `AGENTS.md:43` routes it to `Dev Step 1→3`, whose Step 1 primary is `ds-flash` (`SKILL.md:128`). That both downgrades from Medium (`agy-med`) to Cheap (`ds-flash`/`glm-flash`, violating `SKILL.md:194`) and sends an existing-file fix to `ds-flash` (violating `AGENTS.md:59` and `SKILL.md:289`).
- **Smallest fix:** In `AGENTS.md:43`, specify `agy-sonnet` (or `agy` → `agy-sonnet`) for cross-file/escalated fixes on existing files, reserving `Dev Step 1→3` (`ds-flash + glm-flash`) for new scripts/tools only.

### 3. `SKILL.md` §4 recommends `luna-oc` when `claude-opus` hits a limit, violating the ★ Opus floor
- **Locations:** `global/skills/multi-model-pipeline/SKILL.md:161` vs `SKILL.md:149`, `SKILL.md:194`
- **Evidence:**
  ```text
  $ rtk grep -rn "Claude's limit hit\|drop below Opus\|Fallbacks go to the same tier" global/skills/multi-model-pipeline/SKILL.md
  global/skills/multi-model-pipeline/SKILL.md:149:- Guards, never violated: ★ steps never drop below Opus (`agy-opus`, `claude-opus`); if no allowed model remains in the list, park and ask.
  global/skills/multi-model-pipeline/SKILL.md:161:- Claude's limit hit on a `claude` or `claude-opus` step: recommend Luna (`luna-oc` when `codex` is out), flag it in the log; the user decides.
  global/skills/multi-model-pipeline/SKILL.md:194:1. Fallbacks go to the same tier first, then up. Never down, unless the user chooses it.
  ```
- **Impact:** Recommending `luna-oc` (`Cheap / Raw` in §1) on a `claude-opus` ★ step directly violates the hard guard in `SKILL.md:149` ("★ steps never drop below Opus") and Standing Rule #1 (`SKILL.md:194`).
- **Smallest fix:** In `SKILL.md:161`, restrict the `luna-oc` recommendation to `claude` (non-★) steps only, and state that `claude-opus` ★ steps recommend `agy-opus` or waiting for reset.

---

## Medium

### 4. `SKILL.md` §7 references `skills/multi-model-pipeline/pipeline-log.py` without `global/`, which does not exist at repo root
- **Locations:** `global/skills/multi-model-pipeline/SKILL.md:228`, `SKILL.md:248`
- **Evidence:**
  ```text
  $ rtk grep -rn "skills/multi-model-pipeline/pipeline-log\.py" global/skills/multi-model-pipeline/SKILL.md
  global/skills/multi-model-pipeline/SKILL.md:228:Implementation: `skills/multi-model-pipeline/pipeline-log.py` (see `references/invoking-workers.md` for how to call worker CLIs and pass JSON args to it).
  global/skills/multi-model-pipeline/SKILL.md:248:- Every in-scope step (see Scope above) uses skills/multi-model-pipeline/pipeline-log.py (subcommands: append-run, set-state, park, resume, status). Never write state.json or runs.jsonl by hand.

  $ rtk ls -la skills/multi-model-pipeline/pipeline-log.py 2>&1 || true
  ls: skills/multi-model-pipeline/pipeline-log.py: No such file or directory
  ```
- **Impact:** Running `python3 skills/multi-model-pipeline/pipeline-log.py` from `product-workspace` fails with `No such file or directory` (the file is at `global/skills/multi-model-pipeline/pipeline-log.py`, or `~/.claude/skills/multi-model-pipeline/pipeline-log.py` when symlinked).
- **Smallest fix:** Update `SKILL.md:228` and `SKILL.md:248` to `global/skills/multi-model-pipeline/pipeline-log.py` (or `~/.claude/skills/multi-model-pipeline/pipeline-log.py` from app repos).

### 5. `README.md` approval gates and `commits.md` `main`-commit exception are stale vs. `AGENTS.md` and `app-AGENTS.md`
- **Locations:** `README.md:31-35` vs `global/standards/app-AGENTS.md:48`, `global/standards/approvals.md:12`; `global/standards/commits.md:13` vs `AGENTS.md:24`
- **Evidence:**
  ```text
  $ rtk grep -rn "architecture handoff\|separate approval gates\|approves stages, merges, Notion" README.md
  README.md:31:2. Workers own execution and quality; Orca / Hermes coordinates; the user alone approves stages, merges, Notion publication, and public releases.
  README.md:33:4. Internal Notion publication and public portfolio deployment are separate pipelines with separate approval gates.
  README.md:35:Full specification: see the architecture handoff document (23 Nov 2026).

  $ rtk grep -rn "only exception.*main\|To-Do Bot exception" AGENTS.md global/standards/commits.md
  AGENTS.md:24:  - **To-Do Bot exception:** `indexes/todos.md` may be committed and pushed directly to `main` via `python3 global/scripts/todo.py ... --sync` so Orca (laptop) and Hermes (mobile) stay in sync without approval prompts.
  global/standards/commits.md:13:- **`main` (or the repo's default/canonical branch, e.g. `heartbreak-recovery`):** no agent commits directly to it. The only exception is Claude Code's user-authorized direct-`main` mode, which requires explicit user authorization for that specific change and cannot be triggered by a worker or an implicit instruction.
  ```
- **Impact:**
  - `README.md:31,33` still claims Notion publication has its own separate approval gate, whereas `app-AGENTS.md:48` and `approvals.md:12` sync Notion on the user's `"push"` after review; `README.md:35` points to an unnamed/missing "architecture handoff document (23 Nov 2026)".
  - `commits.md:13` states Claude Code direct-`main` is "The only exception" to never committing directly to `main`, contradicting `AGENTS.md:24` (`todo.py --sync` commits and pushes `indexes/todos.md` directly to `main`).
- **Smallest fix:** Update `README.md:31-35` to match `approvals.md:12` and point to `AGENTS.md` / `global/standards/`; add the `AGENTS.md:24` `todo.py --sync` exception to `commits.md:13`.

### 6. `SKILL.md` §2 Case priority and §3 UI Step 6 contradict §1 Models and §3 swarm rules
- **Locations:** `global/skills/multi-model-pipeline/SKILL.md:58-59` vs `SKILL.md:34-43`; `SKILL.md:114` vs `SKILL.md:64`
- **Evidence:**
  ```text
  $ rtk grep -rn "Medium case:\|High case:\|Every swarm is a base pair\|remaining screens, by screen" global/skills/multi-model-pipeline/SKILL.md
  global/skills/multi-model-pipeline/SKILL.md:58:- Medium case: stops at ds-flash / glm-flash
  global/skills/multi-model-pipeline/SKILL.md:59:- High case: stops at agy, Luna or claude
  global/skills/multi-model-pipeline/SKILL.md:64:∥ = parallel. Every swarm is a base pair plus an optional third worker. The runtime's max-workers setting (runtime config, e.g. models.env for Orca) decides how many workers run; default is 2 when unset. Dev step 1 is a pair with fixed roles (code vs tests), not a base-plus-third swarm.
  global/skills/multi-model-pipeline/SKILL.md:114:| 6 | Swarm ∥: remaining screens, by screen                          | Medium   | luna-oc, third agy (gemini-4-hydrogen-high) on complex screens | agy-sonnet → claude |
  ```
- **Impact:**
  - `SKILL.md:58-59` maps `Medium case` to `ds-flash / glm-flash` (listed as `Cheap` in §1) and `High case` to `agy, Luna or claude` (where `agy` is `Medium` and `luna-oc` is `Cheap / Raw` in §1, and `agy-sonnet` is omitted).
  - `SKILL.md:114` (UI #6) defines a swarm with only one base worker (`luna-oc`) plus `third agy`, contradicting `SKILL.md:64` ("Every swarm is a base pair plus an optional third worker... default is 2 when unset").
- **Smallest fix:** Align `SKILL.md:58-59` tier labels with §1 (`Cheap` vs `Medium` vs `High`), and list a 2-worker base pair in `SKILL.md:114` (or mark it as a single-worker default).

### 7. `path-b.md` unconditionally requires user approval for fallbacks, contradicting `SKILL.md` §4 `--fallback` exception
- **Locations:** `global/skills/multi-model-pipeline/references/path-b.md:6` vs `global/skills/multi-model-pipeline/SKILL.md:146`
- **Evidence:**
  ```text
  $ rtk grep -rn "fallbacks need user approval" global/skills/multi-model-pipeline/references/path-b.md
  global/skills/multi-model-pipeline/references/path-b.md:6:Same rules as Path A: fallbacks need user approval, critics never check their own work, claude-opus only on ★ steps, swarms are a base pair plus an optional third worker capped by the runtime setting, raw research goes to paid models only.
  ```
- **Impact:** An agent reading `path-b.md:6` will park and ask even when `--fallback` from the Path B table was passed per `SKILL.md:146`.
- **Smallest fix:** Change `path-b.md:6` from `fallbacks need user approval` to `fallbacks follow SKILL.md §4 (park and ask unless using the table's --fallback list)`.

---

## Low

### 8. `docs/dev/hermes-only.md` cites `SKILL.md §4` for the codex quota override, which lives in `SKILL.md §3`
- **Locations:** `docs/dev/hermes-only.md:3` vs `global/skills/multi-model-pipeline/SKILL.md:68-71`
- **Evidence:**
  ```text
  $ rtk grep -rn "hy4-flash\|codex quota override" docs/dev/hermes-only.md
  docs/dev/hermes-only.md:3:Not part of Orca/Hermes parity: these live in Hermes's own config on the VPS, not in `product-workspace` rules. Shared rules (same `SKILL.md`, same orchestrator model hy4-flash, codex quota override in `SKILL.md` §4) are not listed here.
  ```
- **Impact:** Minor mispointer when an agent looks up the standing codex override.
- **Smallest fix:** Change `SKILL.md §4` to `SKILL.md §3` in `docs/dev/hermes-only.md:3`.

### 9. `global/process/dev.md` bug-fix summary order (`fix → review → tests`) disagrees with `bug-fix-pipeline.md` (`reproduce → fix → verify → review`)
- **Locations:** `global/process/dev.md:18` vs `global/process/dev.md:100` and `global/skills/multi-model-pipeline/references/bug-fix-pipeline.md:17-53`
- **Evidence:**
  ```text
  $ rtk grep -rn "fix → review → tests" global/process/dev.md
  global/process/dev.md:18:- **Bug fix / small change:** phase 5 only (fix → review → tests). Record what you skipped and why.
  ```
- **Impact:** `dev.md:18` implies review happens before tests, whereas `SKILL.md:317-319` and `bug-fix-pipeline.md:35-53` require the worker to paste verification/test output *before* the reviewer runs (and the reviewer fails any pass without pasted verification output).
- **Smallest fix:** Update `global/process/dev.md:18` to `(follow SKILL.md §8 'Bug triage': reproduce → fix → verify → review)`.
