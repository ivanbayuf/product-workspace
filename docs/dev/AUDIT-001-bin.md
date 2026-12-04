# Rules & Docs Audit (AUDIT-001C)

Scope: `AGENTS.md`, `README.md`, `global/standards/*`, `global/process/*`, `global/skills/multi-model-pipeline/SKILL.md`, `global/skills/multi-model-pipeline/references/*`, `docs/dev/hermes-only.md`.

---

## High Severity

### 1. §3 & Path B fallback lists violate Standing Rule #1 ("Never down")
- **Locations:**
  - `global/skills/multi-model-pipeline/SKILL.md:76-78` (Product #1–#3)
  - `global/skills/multi-model-pipeline/SKILL.md:128-129` (Dev #1–#2)
  - `global/skills/multi-model-pipeline/SKILL.md:140` (verbatim `--fallback` rule)
  - `global/skills/multi-model-pipeline/SKILL.md:194` (Standing Rule #1)
  - `global/skills/multi-model-pipeline/references/path-b.md:11,23,34`
- **Contradiction:** `SKILL.md:38,40` defines `agy-sonnet` as Tier `High` and `agy` as Tier `Medium`. `SKILL.md:194` requires: `Fallbacks go to the same tier first, then up. Never down, unless the user chooses it.` Yet eight §3 / Path B rows specify `agy-sonnet → agy` (or `agy-sonnet → agy → claude`), and `SKILL.md:140` orders bots to pass the §3 fallback list verbatim (`never reordered or invented`). An agent cannot obey both §3 line 140 and Standing Rule #1.
- **Evidence:**
  ```text
  $ rtk grep -rn "agy-sonnet → agy" global/skills/multi-model-pipeline/
  global/skills/multi-model-pipeline/references/path-b.md:11:| 1 | Pin commit, create integration branch                    | Medium   | glm-flash            | agy-sonnet → agy       |
  global/skills/multi-model-pipeline/references/path-b.md:23:| 3 | When user says ready: git fetch, record both commit hashes in log, create ux/<task>-integration | Medium | glm-flash | agy-sonnet → agy |
  global/skills/multi-model-pipeline/references/path-b.md:34:| 1 | Pin commit, create integration branch                          | Medium   | glm-flash                     | agy-sonnet → agy |
  global/skills/multi-model-pipeline/SKILL.md:76:| 1 | Swarm ∥: problem hypotheses, users, risks      | ds-flash + luna-oc, third glm-flash        | agy-sonnet → agy            |
  global/skills/multi-model-pipeline/SKILL.md:77:| 2 | Draft framing from swarm output                | ds-flash (or codex when reset)             | agy-sonnet → agy → claude   |
  global/skills/multi-model-pipeline/SKILL.md:78:| 3 | Critique ∥                                     | ds-flash + glm-flash                       | agy-sonnet → agy            |
  global/skills/multi-model-pipeline/SKILL.md:128:| 1 | Swarm ∥: code / tests, per feature           | Medium   | ds-flash (code) + glm-flash (tests)        | agy-sonnet → agy → claude     |
  global/skills/multi-model-pipeline/SKILL.md:129:| 2 | Build/test fix loop, max 3 rounds (failures during a build only; bugs → §8) | Medium   | glm-flash                                  | agy-sonnet → agy → claude     |
  ```
- **Smallest fix:** Put `agy` (or `agy-med` for `--edit` fix loops) before `agy-sonnet` in those fallback lists (e.g., `agy → agy-sonnet` / `agy → agy-sonnet → claude`, or `agy-med → agy-sonnet` on Dev #2).

### 2. Medium bug-fix review rule breaks when `agy-med` falls back to `agy-sonnet`, and omits single-file Medium fixes
- **Locations:**
  - `global/skills/multi-model-pipeline/SKILL.md:299` (Medium fix: `agy-med` with `--fallback "agy-sonnet"`)
  - `global/skills/multi-model-pipeline/SKILL.md:317` (`Review — a separate read-only worker on every fix, Minor included.`)
  - `global/skills/multi-model-pipeline/references/bug-fix-pipeline.md:43,48`
- **Contradiction:**
  1. `bug-fix-pipeline.md:48` assigns `agy-sonnet` as the Medium reviewer `when the fix touched more than one file or any shared component`. If `agy-med` hits quota and falls back to `agy-sonnet`, `agy-sonnet` becomes both author and reviewer, violating `bug-fix-pipeline.md:43` (`The author never checks its own work`) and `SKILL.md:195` (Standing Rule #2).
  2. If a Medium fix touches only 1 non-shared file, `bug-fix-pipeline.md:48` specifies no reviewer, contradicting `SKILL.md:317` and `bug-fix-pipeline.md:41` (`every fix, Minor included`).
- **Evidence:**
  ```text
  $ rtk grep -rn "Medium" global/skills/multi-model-pipeline/references/bug-fix-pipeline.md
  global/skills/multi-model-pipeline/references/bug-fix-pipeline.md:22:- Medium and above: the worker runs the project's E2E or probe command, or the narrowest script that shows the failure, and records the failing output.
  global/skills/multi-model-pipeline/references/bug-fix-pipeline.md:33:Multi-tier batches: per `SKILL.md §8 'Bug triage'` (same tier on one file = one call; Minor first, then Medium, sequentially).
  global/skills/multi-model-pipeline/references/bug-fix-pipeline.md:39:If verification fails, escalate per the `SKILL.md §8` table (Minor: max 2 `glm-flash` passes, then park and ask; Medium: ask to escalate to High; High still failing: Dev Step 4 ★, always asking first).
  global/skills/multi-model-pipeline/references/bug-fix-pipeline.md:48:| Medium | `agy-sonnet`, on the diff only, when the fix touched more than one file or any shared component |
  global/skills/multi-model-pipeline/references/bug-fix-pipeline.md:95:Stage 4: each worker reruns its repro and pastes the output. Stage 5: `ds-flash` reviews the Minor diff; `agy-sonnet` reviews the Medium diff because it touched a shared submit hook.
  ```
- **Smallest fix:** In `bug-fix-pipeline.md:48`, require review on every Medium fix (or explicitly exempt single-file Medium if intended, matching `SKILL.md:317`) and specify the alternate reviewer when `agy-sonnet` authored the fix (e.g., `agy-neon`, or `agy` when not the author).

### 3. Broken `pipeline-log.py` path in `SKILL.md` §7
- **Locations:** `global/skills/multi-model-pipeline/SKILL.md:228,248`
- **Issue:** Both lines point to `skills/multi-model-pipeline/pipeline-log.py`, which does not exist at repo root. The actual path is `global/skills/multi-model-pipeline/pipeline-log.py`.
- **Evidence:**
  ```text
  $ rtk ls -la global/bin/tests global/tests ~/.claude/skills skills/multi-model-pipeline/pipeline-log.py 2>&1 || true
  ...
  ls: skills/multi-model-pipeline/pipeline-log.py: No such file or directory
  ```
  ```text
  $ rtk grep -rn "skills/multi-model-pipeline/pipeline-log.py" .
  ./global/skills/multi-model-pipeline/SKILL.md:228:Implementation: `skills/multi-model-pipeline/pipeline-log.py` (see `references/invoking-workers.md` for how to call worker CLIs and pass JSON args to it).
  ./global/skills/multi-model-pipeline/SKILL.md:248:- Every in-scope step (see Scope above) uses skills/multi-model-pipeline/pipeline-log.py (subcommands: append-run, set-state, park, resume, status). Never write state.json or runs.jsonl by hand.
  ```
- **Smallest fix:** Update `SKILL.md:228` and `SKILL.md:248` to `global/skills/multi-model-pipeline/pipeline-log.py` (or `~/code/product-workspace/global/skills/multi-model-pipeline/pipeline-log.py` when run from an app repo).

---

## Medium Severity

### 4. `SKILL.md` §3 UX Step 1 vs UX rules: who runs desk research (`delegate` / Orca vs user)?
- **Locations:**
  - `global/skills/multi-model-pipeline/SKILL.md:92,140` (`Small: agy-med / agy (App/Orca) · Big: agy-neon (App/Orca) + claude --web ∥`)
  - `global/skills/multi-model-pipeline/SKILL.md:103` (`Desk research (the research step in §3 UX): ask the user to run it in the Antigravity app or Claude deep research, and wait for the file.`)
- **Contradiction:** Line 92 + 140 instruct the bot to run `claude --web` via `delegate` (and `agy` in Orca/App), while line 103 instructs the bot to ask the user to run desk research in the Antigravity app or Claude deep research and wait for the file.
- **Evidence:**
  ```text
  $ rtk grep -rn "Desk research" global/skills/multi-model-pipeline/SKILL.md
  global/skills/multi-model-pipeline/SKILL.md:103:- Desk research (the research step in §3 UX): ask the user to run it in the Antigravity app or Claude deep research, and wait for the file.
  ```
- **Smallest fix:** Clarify in `SKILL.md:103` which part the user runs manually vs what the bot delegates via `claude --web`.

### 5. `SKILL.md` §8 `fix <file>` and `re-entry-maps.md` still route `PRD / UX docs` to `codex` and conflict with Notion-first editing
- **Locations:**
  - `global/skills/multi-model-pipeline/SKILL.md:71` (`Path B / fix on unredacted PRD/UX docs use luna-oc`)
  - `global/skills/multi-model-pipeline/SKILL.md:272` (`PRD / UX docs → codex`)
  - `global/skills/multi-model-pipeline/references/re-entry-maps.md:12,20` (`fix PRD.md (codex)`, `fix (codex)`)
  - `global/standards/app-AGENTS.md:35` (`Product / UX content is edited in Notion first and mirrored to git docs/ on push (never hand-edit the git copy).`)
- **Issue:**
  1. `SKILL.md:272` and `re-entry-maps.md:12,20` name `codex` without noting the §3 standing override (`luna-oc` for unredacted / `agy-neon` for redacted).
  2. `app-AGENTS.md:35` forbids editing git `docs/` directly for Product/UX content (`Notion wins`), whereas `SKILL.md:272` (`fix <file>`) and `SKILL.md:86,104,214` (small factual typo exception) describe editing the doc file in git without mentioning Notion sync.
- **Evidence:**
  ```text
  $ rtk grep -rn "PRD / UX docs" global/skills/multi-model-pipeline/SKILL.md
  global/skills/multi-model-pipeline/SKILL.md:272:  Model: bugs and tweaks on existing UI or code → `Bug triage` below (the tier picks the model) · brand-new feature or new UI screen only → ds-flash · PRD / UX docs → codex · token values → agy-sonnet (fallback claude). Never use ds-flash for fixes on existing files.
  ```
  ```text
  $ rtk grep -rn "never hand-edit the git copy" global/standards/
  global/standards/app-AGENTS.md:35:   - **Precedence:** Git is the full project record. Product / UX content is edited in Notion first and mirrored to git `docs/` on push (never hand-edit the git copy). On conflict, live Notion wins for Product / UX content; git wins for everything else (process docs, `docs/logs/`, `docs/decisions/log.md`). Both beat bot memory.
  ```
- **Smallest fix:** Point `SKILL.md:272` and `re-entry-maps.md:12,20` to the §3 standing override (`luna-oc` while `codex` is out), and note in `SKILL.md:86,104,214,272` that Product/UX doc fixes in app repos still sync to Notion on `"push"` per `app-AGENTS.md`.

### 6. `references/path-b.md` still states all fallbacks require user approval
- **Locations:**
  - `global/skills/multi-model-pipeline/references/path-b.md:6` (`Same rules as Path A: fallbacks need user approval...`)
  - `global/skills/multi-model-pipeline/SKILL.md:19,146` (`automatic switches only with a --fallback list`)
- **Issue:** Stale copy from before `SKILL.md` §4 added automatic `--fallback` switching on quota/transient errors.
- **Evidence:**
  ```text
  $ rtk grep -rn "fallbacks need user approval" global/skills/multi-model-pipeline/
  global/skills/multi-model-pipeline/references/path-b.md:6:Same rules as Path A: fallbacks need user approval, critics never check their own work, claude-opus only on ★ steps, swarms are a base pair plus an optional third worker capped by the runtime setting, raw research goes to paid models only.
  ```
- **Smallest fix:** Update `path-b.md:6` to `fallbacks follow SKILL.md §4 (park and ask unless a --fallback list is passed)`.

### 7. `SKILL.md` §3 Dev intro (`agy-med` fix loop) vs Dev Step 2 table (`glm-flash`)
- **Locations:** `global/skills/multi-model-pipeline/SKILL.md:125,129`
- **Issue:** Line 125 states `Small new features: glm-flash → agy-med fix loop → user approves`, whereas line 129 (Dev Step 2) assigns `glm-flash` with fallback `agy-sonnet → agy → claude` (no `agy-med`).
- **Evidence:**
  ```text
  $ rtk grep -rn "Small new features" global/skills/multi-model-pipeline/SKILL.md
  global/skills/multi-model-pipeline/SKILL.md:125:Small new features: glm-flash → agy-med fix loop → user approves. Bugs and tweaks on existing code never route here: §8 Bug triage decides the model.
  ```
- **Smallest fix:** Align line 125 with Step 2 (`glm-flash` fix loop) or add `agy-med` to Step 2's fallback list.

### 8. `docs/dev/hermes-only.md` cites wrong `SKILL.md` section and an unlisted model alias
- **Location:** `docs/dev/hermes-only.md:3`
- **Issues:**
  1. States `codex quota override in SKILL.md §4`; the `codex` standing override is in `SKILL.md §3` (`SKILL.md:68-71`).
  2. References `orchestrator model hy4-flash`, which does not appear in `SKILL.md §1` or `global/config/models.env`. (Hermes VPS config itself: `not verified: VPS unreachable`.)
- **Evidence:**
  ```text
  $ rtk grep -rn "hy4-flash" AGENTS.md README.md global/standards global/process global/skills/multi-model-pipeline docs/dev/hermes-only.md
  docs/dev/hermes-only.md:3:Not part of Orca/Hermes parity: these live in Hermes's own config on the VPS, not in `product-workspace` rules. Shared rules (same `SKILL.md`, same orchestrator model hy4-flash, codex quota override in `SKILL.md` §4) are not listed here.
  ```
- **Smallest fix:** Change `SKILL.md §4` to `SKILL.md §3` in `docs/dev/hermes-only.md:3`.

---

## Low Severity

### 9. Minor numbering & unlinked reference
- `AGENTS.md:57-59`: Rule `11` (`Reply style`) appears before Rule `10` (`No direct source edits`).
  ```text
  $ rtk grep -rn "11. \*\*Reply style" AGENTS.md
  AGENTS.md:58:11. **Reply style (all bots):** every reply follows `global/standards/replies.md`: short, direct, plain words, no jargon, no filler; confirmations are one or two lines.
  ```
- `README.md:35`: `Full specification: see the architecture handoff document (23 Nov 2026).` — no file path or link is given.
  ```text
  $ rtk grep -rn "architecture handoff" AGENTS.md README.md global/standards global/process global/skills/multi-model-pipeline docs/dev/hermes-only.md
  README.md:35:Full specification: see the architecture handoff document (23 Nov 2026).
  ```

---

## Checked & Consistent

- **`AGENTS.md:40-44` Dev-triage tier mapping vs `SKILL.md:298-301`:** Consistent (`Minor: glm-flash`, `Medium: agy-med` fallback `agy-sonnet`, `High: Dev Step 1→3, review agy-neon`, `Critical ★: agy-opus`).
- **Approval gates & no-direct-edit consistency:** `AGENTS.md:50,59`, `global/standards/approvals.md`, `global/standards/commits.md`, `global/standards/app-AGENTS.md:46-49`, and `SKILL.md` Standing Rules #9 & #11 agree on user-only approvals, no direct source edits by orchestrators, and separate `main` / Notion `"push"` / portfolio release gates.
- **Referenced local paths verified present:** `global/bin/tests/` (`test-delegate-fallback.sh`, `test-delegate-newfile-guard.sh`, `test-notion-update-page.py`, `test-repo-guard.sh`) and `~/.claude/skills/` (`frontend-design`, `mobile-native`, `animate-expo`, `gestures`) exist.
- **VPS items in `docs/dev/hermes-only.md`:** `not verified: VPS unreachable`.
