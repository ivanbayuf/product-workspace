# AUDIT-001: Rules and Docs Audit

Scope: `AGENTS.md`, `README.md`, `global/standards/*`, `global/process/*`, `global/skills/multi-model-pipeline/SKILL.md`, `global/skills/multi-model-pipeline/references/*`, `docs/dev/hermes-only.md`.
Task log read: `docs/logs/AUDIT-001C.md`.

## Summary

- **High:** 4 findings (contradictory conflict precedence, CLI-breaking `--fallback`/`--web` instruction, CLI-breaking `critique` folder instruction, contradictory diff-application rule)
- **Medium:** 4 findings (wrong `pipeline-log.py` path, `dev.md` Phase 5 vs §8 bug-triage contradiction, `SKILL.md` Dev intro vs §3 table mismatch, hardcoded `codex` in §8/references without §3 override pointer)
- **Low:** 1 finding (dangling architecture handoff reference in `README.md`)
- **VPS claims:** `not verified: VPS unreachable`

---

## High

### 1. Contradictory conflict precedence between `app-AGENTS.md` and `documentation.md`

- **Files:** `global/standards/app-AGENTS.md:35` vs `global/standards/documentation.md:25`
- **Issue:** `app-AGENTS.md:35` states that on conflict, **live Notion wins** for Product / UX content and Git wins for everything else. `documentation.md:25` states the opposite: **Git wins** if manual Notion edits conflict with Git.
- **Evidence:**
```text
$ rtk grep -rn "Notion wins\|Git wins" global/standards/
global/standards/app-AGENTS.md:35:   - **Precedence:** Git is the full project record. Product / UX content is edited in Notion first and mirrored to git `docs/` on push (never hand-edit the git copy). On conflict, live Notion wins for Product / UX content; git wins for everything else (process docs, `docs/logs/`, `docs/decisions/log.md`). Both beat bot memory.
global/standards/documentation.md:25:3. Merging does not trigger portfolio release. If manual Notion edits conflict with Git, Git wins and the conflict is raised to the user (open item: exact conflict policy).
```
- **Smallest fix:** Update `global/standards/documentation.md:25` to match `global/standards/app-AGENTS.md:35` (live Notion wins for Product/UX content; Git wins for everything else, and conflicts are raised to the user).

### 2. UX Step 1 fallback list (`agy-sonnet → claude --web`) breaks `delegate --fallback` and `--web`

- **Files:** `global/skills/multi-model-pipeline/SKILL.md:92,140` vs `global/bin/delegate:72,84`
- **Issue:** `SKILL.md:92` lists UX Step 1's fallback as `agy-sonnet → claude --web`, and `SKILL.md:140` instructs bots to pass the step's §3 fallback list verbatim as `--fallback "<aliases in table order>"`. `global/bin/delegate:72` rejects any non-alias token in `--fallback` (`--fallback contains unknown alias '--web'`), and `global/bin/delegate:84` rejects `--web` with `agy-sonnet` (`--web works with claude or claude-opus only`).
- **Evidence:**
```text
$ rtk grep -rn "agy-sonnet → claude --web\|--fallback \"<aliases" global/skills/multi-model-pipeline/
global/skills/multi-model-pipeline/SKILL.md:92:| 1 | Research, public sources, every claim has a URL (only if gaps)  | Small: agy-med / agy (App/Orca) · Big: agy-neon (App/Orca) + claude --web ∥ | agy-sonnet → claude --web                                  |
global/skills/multi-model-pipeline/SKILL.md:140:Bots: run CLI workers (`codex`, `claude`, `agy`, `agy-neon`, `agy-sonnet`, `agy-opus`) through `delegate`, passing this step's §3 fallback list verbatim as `--fallback "<aliases in table order>"` (never reordered or invented); `--star` for ★ steps. Note: `delegate --web` supports `claude` / `claude-opus` only, so UX Step 1 `agy` / `agy-neon` desk research runs in the Antigravity app / Orca chat.

$ rtk grep -n -- "--web\|--fallback" global/bin/delegate
72:for f in $fbl; do is_alias "$f" || die "--fallback contains unknown alias '$f'"; done
84:  case "$a" in claude|claude-opus) ;; *) die "--web works with claude or claude-opus only. For desk research use: delegate claude-opus ... --web --redacted, or run it in the Antigravity app." ;; esac
```
- **Smallest fix:** Remove `--web` from the §3 UX Step 1 fallback column in `SKILL.md:92` (e.g., `agy-sonnet → claude`, noting `--web` is for `claude` only) and clarify in `SKILL.md:140` that `--fallback` takes space-separated model aliases without `→`, notes, or flags.

### 3. `SKILL.md:136` tells Dev Review to pass a folder to `critique`, which only accepts a file

- **Files:** `global/skills/multi-model-pipeline/SKILL.md:136` vs `global/bin/critique:9`
- **Issue:** `SKILL.md:136` says `run critique <changed file or folder> --task <task-id>`, but `global/bin/critique:9` requires `[ -f "$target" ]` (a regular file) and exits with a usage error on directories.
- **Evidence:**
```text
$ rtk grep -rn "critique <changed file or folder>" global/skills/multi-model-pipeline/
global/skills/multi-model-pipeline/SKILL.md:136:- Review: run `critique <changed file or folder> --task <task-id>` with the reviewer §3 Dev assigns.

$ rtk grep -n "usage: critique" global/bin/critique
9:[ -n "$target" ] && [ -f "$target" ] || die "usage: critique <file> [--task id] [--role r] [--swap alias] [--only alias]"
```
- **Smallest fix:** Change `SKILL.md:136` from `<changed file or folder>` to `<changed file or diff>` (matching §8's `critique .pipeline/pending/<run>.diff`).

### 4. `references/run-log.md:61` contradicts `SKILL.md` §7 and `bug-fix-pipeline.md` on applying pending diffs

- **Files:** `global/skills/multi-model-pipeline/references/run-log.md:61` vs `global/skills/multi-model-pipeline/SKILL.md:237-241`, `global/skills/multi-model-pipeline/references/bug-fix-pipeline.md:57-58`
- **Issue:** `run-log.md:61` instructs `Apply the approved diff BEFORE logging the run`. `SKILL.md:237-241` and `bug-fix-pipeline.md:57-58` specify that workers edit the working tree directly (`--edit`), `.pipeline/pending/<run_id>.diff` is a review record `never applied`, and shipping runs `No git apply`.
- **Evidence:**
```text
$ rtk grep -rn "Apply the approved diff\|never applied\|No \`git apply\`" global/skills/multi-model-pipeline/
global/skills/multi-model-pipeline/references/run-log.md:61:- Apply the approved diff BEFORE logging the run — append-run records the output file's hash, so logging first stores the pre-change hash and runs.jsonl (append-only) keeps it wrong forever.
global/skills/multi-model-pipeline/references/bug-fix-pipeline.md:57:1. The fix is already in the working tree (worker `--edit`); `delegate` saves the prompt and logs to `docs/logs/<task-id>.md`. Keep `.pipeline/pending/<run_id>.diff`, the review record `critique` read (SKILL.md §7): never applied.
global/skills/multi-model-pipeline/references/bug-fix-pipeline.md:58:2. On the user's "ship": run `pipeline-log.py append-run` only when the fix changes an approved artifact others depend on (per SKILL.md §7 Scope), deploy if the project deploys. No `git apply`, no re-verify, no sha256 check (SKILL.md §7).
global/skills/multi-model-pipeline/SKILL.md:238:  change as .pipeline/pending/<run_id>.diff: a RECORD for review (critique's input), never applied
global/skills/multi-model-pipeline/SKILL.md:241:  deploys, commit on the fix branch, update state. No `git apply`, no re-verify, no re-reading:
```
- **Smallest fix:** Update `references/run-log.md:61` to state that `--edit` changes are already in the working tree before running `append-run` (and `.pipeline/pending/<run_id>.diff` is a review record, never applied).

---

## Medium

### 5. `SKILL.md:228,248` references nonexistent `skills/multi-model-pipeline/pipeline-log.py`

- **Files:** `global/skills/multi-model-pipeline/SKILL.md:228,248`
- **Issue:** Both lines omit the `global/` prefix, pointing to `skills/multi-model-pipeline/pipeline-log.py`, which does not exist from repo root.
- **Evidence:**
```text
$ rtk grep -rn "skills/multi-model-pipeline/pipeline-log.py" global/skills/multi-model-pipeline/
global/skills/multi-model-pipeline/SKILL.md:228:Implementation: `skills/multi-model-pipeline/pipeline-log.py` (see `references/invoking-workers.md` for how to call worker CLIs and pass JSON args to it).
global/skills/multi-model-pipeline/SKILL.md:248:- Every in-scope step (see Scope above) uses skills/multi-model-pipeline/pipeline-log.py (subcommands: append-run, set-state, park, resume, status). Never write state.json or runs.jsonl by hand.

$ rtk ls -d skills/multi-model-pipeline/pipeline-log.py global/skills/multi-model-pipeline/pipeline-log.py 2>&1
global/skills/multi-model-pipeline/pipeline-log.py
ls: skills/multi-model-pipeline/pipeline-log.py: No such file or directory
```
- **Smallest fix:** Update both occurrences in `SKILL.md` to `global/skills/multi-model-pipeline/pipeline-log.py`.

### 6. `global/process/dev.md:18` contradicts `dev.md:100` on bug-fix routing

- **Files:** `global/process/dev.md:18` vs `global/process/dev.md:100`
- **Issue:** `dev.md:18` (Sizing) routes `Bug fix / small change` to `phase 5 only`, while `dev.md:100` (Phase 5) states Phase 5 applies to new builds and contributor branches and that bug fixes and tweaks on existing files follow `SKILL.md §8 'Bug triage'` instead.
- **Evidence:**
```text
$ rtk grep -rn "Bug fix / small change\|Applies to new builds and contributor branches" global/process/dev.md
global/process/dev.md:18:- **Bug fix / small change:** phase 5 only (fix → review → tests). Record what you skipped and why.
global/process/dev.md:100:**Goal:** catch defects cheaply before expensive polish. Applies to new builds and contributor branches. Bug fixes and tweaks on existing files follow `SKILL.md §8 'Bug triage'` instead (no polish step unless the tier is Critical ★).
```
- **Smallest fix:** Update `global/process/dev.md:18` to route bug fixes / small changes on existing files to `SKILL.md §8 'Bug triage'`.

### 7. `SKILL.md:125` Dev intro cites `agy-med` for fix loop, while §3 Dev Step 2 table uses `glm-flash`

- **Files:** `global/skills/multi-model-pipeline/SKILL.md:125` vs `global/skills/multi-model-pipeline/SKILL.md:129`
- **Issue:** `SKILL.md:125` says `Small new features: glm-flash → agy-med fix loop → user approves`, but §3 Dev Step 2 (`SKILL.md:129`) assigns `glm-flash` (fallback `agy-sonnet → agy → claude`) and does not include `agy-med`.
- **Evidence:**
```text
$ rtk grep -rn "Small new features:" global/skills/multi-model-pipeline/
global/skills/multi-model-pipeline/SKILL.md:125:Small new features: glm-flash → agy-med fix loop → user approves. Bugs and tweaks on existing code never route here: §8 Bug triage decides the model.
```
- **Smallest fix:** Align `SKILL.md:125` with Dev Step 2 (`glm-flash` build/test fix loop) or remove the conflicting `agy-med` reference.

### 8. `SKILL.md:272`, `references/re-entry-maps.md:12,20`, and `references/path-b.md` hardcode `codex` without noting the §3 standing override

- **Files:** `global/skills/multi-model-pipeline/SKILL.md:272`, `global/skills/multi-model-pipeline/references/re-entry-maps.md:12,20`, `global/skills/multi-model-pipeline/references/path-b.md:12,14,21,25` vs `SKILL.md:68-71`
- **Issue:** `SKILL.md:68-71` sets a standing override until ~2026-12-15 (`luna-oc` for raw-PII `Path B` / `fix` on unredacted PRD/UX docs; `agy-neon` for non-PII/redacted `Product #4`, `Dev #3`, `UX #5` Big). `SKILL.md:272`, `re-entry-maps.md:12,20`, and `path-b.md` list `codex` without referencing the §3 override.
- **Evidence:**
```text
$ rtk grep -rn "PRD / UX docs → codex\|fix PRD.md (codex)\|fix (codex)" global/skills/multi-model-pipeline/
global/skills/multi-model-pipeline/references/re-entry-maps.md:12:| Wording / copy in PRD                    | fix PRD.md (codex)       | nothing |
global/skills/multi-model-pipeline/references/re-entry-maps.md:20:| Wording in ux-synthesis.md               | fix (codex)              | nothing |
global/skills/multi-model-pipeline/SKILL.md:272:  Model: bugs and tweaks on existing UI or code → `Bug triage` below (the tier picks the model) · brand-new feature or new UI screen only → ds-flash · PRD / UX docs → codex · token values → agy-sonnet (fallback claude). Never use ds-flash for fixes on existing files.
```
- **Smallest fix:** Add `(see §3 standing override while codex is out)` to `SKILL.md:272`, `references/re-entry-maps.md:12,20`, and the top of `references/path-b.md`.

---

## Low

### 9. `README.md:35` points to an unpathed `architecture handoff document (23 Nov 2026)`

- **Files:** `README.md:35`
- **Issue:** No file path is given and no matching document was found in `docs/` or `global/`.
- **Evidence:**
```text
$ rtk grep -rn "23 Nov 2026\|architecture handoff" README.md docs/ global/
README.md:35:Full specification: see the architecture handoff document (23 Nov 2026).
```
- **Smallest fix:** Replace with links to `AGENTS.md` and `global/skills/multi-model-pipeline/SKILL.md`, or add the exact path if the document exists.

---

## Unverified VPS Claims

- `docs/dev/hermes-only.md:2,7-10` (VPS config, OpenCode credits, `~/.hermes/cron/`, `/home/ubuntu/product-workspace` uncommitted files, VPS `~/code/<project>` layout): `not verified: VPS unreachable`.
- `global/standards/app-AGENTS.md:48` (`/etc/hermes/.env` on the VPS): `not verified: VPS unreachable`.
