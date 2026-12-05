# PIPE-047 next-phase compression proposal (read-only)

Status: PROPOSAL ONLY. No implementation, no source edit, no commit/push/merge. Prepared from the live approved checkpoint; every figure below was measured in this session.

## 0. Immutability verification (start and end)

| Item | Value |
|---|---|
| Authoritative checkpoint | `global/skills/multi-model-pipeline/SKILL.md` (worktree `/home/ubuntu/code/worktrees/pipe-047-slim-skill`, branch `dev/pipe-047-slim-skill`) |
| Words / bytes | 3860 / 26016 |
| SHA256 before | `ac3d4315651fdca289eb9f9c0ee0f7c68ab822429f2547a7c202d23ce36babec` |
| SHA256 after | `ac3d4315651fdca289eb9f9c0ee0f7c68ab822429f2547a7c202d23ce36babec` (unchanged) |
| Git state | `git status` shows ` M global/skills/multi-model-pipeline/SKILL.md` — uncommitted, the only approved state |
| HEAD | `96074b637b050873bcde5211bbb2df6a4635f8ab` (unchanged) |

This worker issued only read-only commands (`git status`, `git show`, `sha256sum`, `wc`, `sed`, `cat`, `grep`, `diff`, file reads). No file was created, edited, or deleted by this step; no commit, push, or merge was performed. The worktree already carried pre-existing dirty/untracked entries from earlier rounds (221 porcelain entries); those predate this step and were not touched. The deliverable below is the final answer, to be saved by the orchestrator as `docs/dev/PIPE-047-next-phase-proposal.md`.

## A. Synchronization resolution

Verified facts (no repository observation contradicted any supplied figure):

- **Authoritative checkpoint** = the live working-tree `global/skills/multi-model-pipeline/SKILL.md`: **3860 words / 26016 bytes**, SHA256 `ac3d4315…babec`, uncommitted (`M`). It is the only approved state and the sole basis of this proposal.
- **MOVE candidates exist in this checkpoint:**
  - M1 §4 "Group, critic, Claude limits" (#91–#94): `SKILL.md:137-141` — confirmed.
  - M2 §7 worker diff/ship/no-auto-apply (#131–#134): `SKILL.md:204-207` — confirmed.
  - M3 §8 verification commands (#165 tail / #166): `SKILL.md:250-251` — confirmed.
- **Immutable baselines (hashes re-measured, not edited):**
  - `.p3-review/frozen-candidate-3900w-SKILL.md` — 3900 words, SHA256 `89eb72f21fee0a0319591836a13d7f4ea00cbc11033b8ae41ff719e07fa09565`.
  - `.p3-review/candidate-3766w-SKILL.md` — 3766 words, SHA256 `02870ee666776eef05037ab0c1b730df05aefb7d19c505fa20a27b8aa3dc07f6`.
  - `.p3-review/original-6111w-SKILL.md` — 6111 words, SHA256 `a10ed0b2186bc1be7a119d10fac78f54ba26560d6c3e7215a94dd8fcf468829c`.
- **Remote PR state is distinct and unapproved:** `git show origin/dev/pipe-047-slim-skill:global/skills/multi-model-pipeline/SKILL.md` is **4466 words**, SHA256 `04b4e90fbd2c60e8a2f02ae5b94957c57b9c4e76f20fe41dea7bc3812645d160`. It differs from the local checkpoint (`git diff --stat origin/dev/… -- SKILL.md` = 126 insertions / 137 deletions). It is **not** a basis for any plan, word count, section number, or pointer here. No commit/push was made to reconcile it.
- **Timeline note (not a contradiction):** `docs/dev/PIPE-047-compress-p4-report.md:4` correctly recorded the pre-apply live file as byte-identical to the 3900-word frozen candidate. The six mechanical edits P1–P5/P7 were applied afterward, producing today's 3860-word checkpoint. Both statements are true at their respective times.

## B. Conditional loading enforcement

Grounding (round-3 report, `docs/dev/PIPE-047-restore-p3-report.md:52`): normal operation injects the full `SKILL.md` text but only **path strings** for `references/*.md`; a worker pays the reference words back only when it opens that file with `skill_view(file_path=...)`. A MOVE therefore saves words on **every normal load**; it does not make a bug run free. Section F reports the normal-load total and the per-run payback separately.

### B.1 Where the retrieval instruction lives

- **`SKILL.md`, "Quick map" (always loaded).** Add after the current `references/` bullet at line 23 (proposed line, 17 words; 20 reserved in arithmetic):

  > - A `references/` pointer is a load instruction, not the rule: call `skill_view(file_path="global/skills/multi-model-pipeline/references/<file>.md")` before acting on that trigger.

- **`SKILL.md`, each new pointer line** states the same, e.g. §5 becomes:

  > ## 5. Parking and resume — Read `references/run-log.md` §"Park/resume" before parking or resuming; the file is the rule, this line is the pointer.

  and §8 bug triage becomes:

  > **Bug triage:** before tiering any existing-file defect, load `references/bug-fix-pipeline.md` (Tier table) with `skill_view(file_path=...)`; this section names the trigger, the reference carries the tier map.

- **`global/bots/soul-template.md` (rendered into every pipeline SOUL).** Add one bullet after line 6:

  > - Before bug triage, a review round, parking/resume, a dry run, a repo-guard/git action, or a scoped re-entry, load the `references/*.md` file named in `SKILL.md` (or in the delegate text) with `skill_view(file_path=...)`; a pointer is not the rule.

- **`global/bots/souls.json`** needs no new field for this bullet because it renders the shared template; its role bullets that cite `§8`/`§6 #11`/`§6 #12` keep working as pointers to headings that remain in `SKILL.md`.

### B.2 What triggers retrieval (concrete events)

| Reference | Trigger event (rule/step alias) |
|---|---|
| `references/bug-fix-pipeline.md` (Tier table) | Any **existing-file defect/tweak** ("Bug triage"); any `delegate --edit` fix; any change under `global/bots/`, `global/bin/`, `global/scripts/`; multi-file rule/doc edits |
| `references/review-rounds.md` (new) | Any `critique` call; any `[BLOCKING]` verdict; `delegate` ROUND LIMIT (exit 10); "round 2", "escalate one tier" |
| `references/run-log.md` (§5 + scoping) | `park`, `resume`, `back`, `pipeline-log.py park|resume`; any staleness/scoping decision; touch-up/rework re-entry |
| `references/invoking-workers.md` (repo-guard) | Before any commit/branch/push/PR, or any `delegate --edit` (enforced in code by `repo-guard`) |
| `references/dry-run-procedure.md` | User orders a **dry run** |
| `references/commands.md` (Across roles + run types) | `back`, `fix`, re-entry, touch-up/rework planning |
| `references/models.md` (new) | Choosing among same-tier models (Value Score tie-break) |

### B.3 How references reach workers

- **Orchestrator-only references** (Tier table, review rounds, parking, scoping, run types, value score): the orchestrator calls `skill_view(file_path=...)` itself **before** the action; nothing is passed down.
- **Worker-facing references** (bug-fix stage detail, verification, repo-guard exit codes, dry-run procedure): pass **both** — (a) the absolute path as `--in` so the worker receives the file, and (b) the repo-relative path as text in the delegate instruction, e.g. `Reference: global/skills/multi-model-pipeline/references/bug-fix-pipeline.md`. This makes the load auditable in the task log and survives a worker that cannot resolve repo-relative paths.
- **How the path is known:** the skill root is the directory holding `SKILL.md`; every pointer uses the stable repo-relative form `global/skills/multi-model-pipeline/references/<file>.md`. In Orca/Hermes the absolute form is `~/code/product-workspace/global/skills/multi-model-pipeline/references/<file>.md` (`souls.json` pipeline_intro already names that root). No runtime discovery is needed.

### B.4 Verification of actual retrieval and follow-through

Formal pass/fail is in Section E. Summary:

- **Retrieval test:** did `skill_view(file_path=…)` run with the exact moved path, at the trigger, before the first action?
- **Behavioral test:** did the loaded instruction change the controlled decision (tier/model, escalation, pause/ask, no-re-verify-on-ship, observation-only dry run)?
- **End-to-end test:** 11-scenario regression using the actual rendered SOUL + `SKILL.md` + reference set, with `docs/dev/route-*` reads blocked.

No savings are claimed that ignore payback: the moved words reappear in the reference on the triggered run (see F).

## C. Cross-file dependency audit (read-only)

Files inspected in the worktree:

- `global/bots/soul-template.md` (29 lines), `global/bots/souls.json`, `global/scripts/test_soulgen.py` (222 lines).
- `global/bin/delegate` (`:328`, `:331`, `:518`), `global/bin/repo-guard` (`:1201`), `global/bin/orca-kit-doctor` (`:50-51`).
- Reference files: `bug-fix-pipeline.md` (676 w), `commands.md` (170 w), `dry-run-procedure.md` (421 w), `invoking-workers.md` (930 w), `maintenance.md` (176 w), `path-b.md` (568 w), `re-entry-maps.md` (436 w), `run-log.md` (756 w).

### C.1 Duplicated rules and section pointers

| Rule | Canonical in SKILL.md | Duplicated / pointer in |
|---|---|---|
| No direct source edit / delegate-only (#9) | §6 #9 `:171` | `soul-template.md:28`; `souls.json` ui `:41`, dev `:59`; `test_soulgen.py:111`; app-AGENTS (out of scope) |
| repo-guard (#10) | §6 #10 `:172-175` | `soul-template.md:11-12`; `souls.json` repo_binding_extra; `repo-guard:1201`; `bug-fix-pipeline.md:7` |
| Pre-flight/go (#11) | §6 #11 `:176-184` | `soul-template.md:7`; `souls.json` `:14,29,47,64,91,112,129,147`; `test_soulgen.py:111` |
| Review rounds (#12) | §6 #12 `:185-189` | `delegate:328,331`; `bug-fix-pipeline.md:47` |
| Bug triage / §8 | §8 `:220-259` | `souls.json` ui `:41`, dev `:59`; `bug-fix-pipeline.md:3,13,29,47`; `commands.md:9` |
| §3 role rules | §3 `:57-126` | `souls.json` pipeline_intro + role_bullets; `test_soulgen.py:51-71` |
| §4 fallbacks | §4 `:127-156` | `souls.json` role_bullets `:30,48,89,108,127,145`; `bug-fix-pipeline.md:58` |
| Data rule | `:191-193` | `souls.json:31,49,109`; `path-b.md:29` |
| Prompt format | §4 `:143-155` | `bug-fix-pipeline.md:22`; `dry-run-procedure.md:14` |
| §7 run log | `:200-207` | `run-log.md:3`; `bug-fix-pipeline.md:51-52` |
| Verification | §8 `:248-253` | `bug-fix-pipeline.md:17-22,33` |
| Doc-typo pointers | §6 #11i `:183` | `:70`, `:90` (related-different, keep) |

### C.2 Pointers that would break, and files to update in a future implementation

- **N5/N6 (bug routing + tier table → `bug-fix-pipeline.md`):** `bug-fix-pipeline.md:3,13,29` say "§8 is the only tier-to-model map"; `commands.md:9`; `souls.json` ui `:41` / dev `:59` ("SKILL.md §8 'Bug triage' only"). The §8 heading/trigger stays, but the map moves; update these to "§8 pointer + `bug-fix-pipeline.md` Tier table". Update `bug-fix-pipeline.md` Stage 1 to host the table and templates.
- **N3 (review rounds → new `references/review-rounds.md`):** update `delegate:328,331` messages and `bug-fix-pipeline.md:47`.
- **N2 (repo-guard → `invoking-workers.md`):** update `soul-template.md:11-12`? (its own summary stays valid), `repo-guard:1201` comment, `bug-fix-pipeline.md:7`.
- **N1 (parking → `run-log.md`):** update `run-log.md:9` "(see section 5)" internal pointer.
- **N7 (run types/scoping/approval → `run-log.md`/`commands.md`):** update `commands.md:3` ("Routing and approval rules remain in SKILL.md §8") and `re-entry-maps.md:3,38`.
- **N8 (dry runs → `dry-run-procedure.md`):** update `dry-run-procedure.md:3` ("The rule set lives in SKILL.md 'Dry runs'").
- **N9 (Value Score → new `references/models.md`):** no external pointer breaks.
- **`test_soulgen.py` constraints to preserve:** the four `#### Product/UX/UI/Dev rules` headings must stay exactly once (`test_skill_md_has_role_rules_once`) and the eight key phrases must stay inside them (`test_role_rules_keep_key_phrases`). **No N-move touches §3 lines 57–126**, so both tests pass unchanged. `test_souls_keep_enforcement_rules` and `test_canon_scope_line…` are unaffected; adding the template bullet is additive. A new assertion that the template contains the retrieval bullet is recommended but not required.
- `orca-kit-doctor:50-51` only checks that `SKILL.md` exists; unaffected.

### C.3 Opus gate duplication decisions used as evidence

- **D1 → `:179`** (with `:17` entry point): keep.
- **D2 → `:89`**: keep.
- **D3 → `:166`** (with `:134` guard): keep.
- **D4 → `:241`**: the Minor→`agy-med` rule relocates with N6 into `bug-fix-pipeline.md` Tier table; its replacement in `SKILL.md` is the N6 pointer line naming the Tier table. D4's substance is preserved verbatim in the reference.
- **D5 → `:234`** (with `:230`): `:234` stays in `SKILL.md`; `:230` relocates with N5 into `bug-fix-pipeline.md`; its replacement is the N5 pointer naming the reference, with the `ds-flash` prohibition still stated at `:234`.
- **D6/D7/D8:** kept (P6 rejected; Data-rule copies kept at `:41`/`:167` because §1 is the add-a-model entry point). Cross-file duplicates stay because reference files load separately; each moved rule keeps one canonical home in its reference plus a `SKILL.md` pointer, adding no new duplication beyond that pointer.

Scope boundary: this audit does **not** touch `AGENTS.md`/`app-AGENTS.md` trimming (PIPE-048) or a workspace-wide architecture review (separate Opus task).

## D. Section-by-section Keep / Move / Compress table

All current counts are measured (`wc -w`, identical settings), including the section header line. Pointer-word figures are estimates for the proposed lines; arithmetic in F uses those estimates plus a 20-word reserve for the Quick-map rule (measured 17).

| Section (lines) | Now | Decision | Destination | Moved | Pointer | After | Runtime load | Broken pointers / dependents | Behavioral risk | Enforcement |
|---|---:|---|---|---:|---:|---:|---|---|---|---|
| Preamble/frontmatter (1–14) | 36 | KEEP | — | 0 | 0 | 36 | always | none | none | n/a |
| When to Use (15–18) | 36 | KEEP | — | 0 | 0 | 36 | always | none | entry point; keep | n/a |
| Quick map (19–24) | 52 | KEEP + add retrieval rule | — | 0 | +20 | 72 | always | none | low | states the load mandate (B.1) |
| §1 Models (25–42) | 243 | KEEP table; **N9** move Value Score para `:41` | `references/models.md` | 55 | 10 | 198 | table always; score on demand | none | LOW (tie-break guidance only) | §1 pointer + trigger "same-tier choice" |
| §2 Case priority (43–49) | 29 | KEEP | — | 0 | 0 | 29 | always | none | none | n/a |
| §3 Pipeline (50–126) | 1135 | KEEP (all role rules/tables) | — | 0 | 0 | 1135 | always | `test_soulgen` role heading/phrase tests depend on it | DO NOT touch | n/a |
| §4 Fallbacks (127–156) | 337 | KEEP; **M1 stays** | — | 0 | 0 | 337 | always | none | HIGH if moved (not proposed) | n/a |
| §5 Parking and resume (157–160) | 63 | **N1 MOVE** | `references/run-log.md` | 63 | 10 | 10 | pointer always; rules on park/resume | `run-log.md:9` internal "(section 5)" | MEDIUM (resume correctness) | §5 pointer + park/resume trigger |
| §6 #1–#9 (161–171) | ~157 | KEEP | — | 0 | 0 | ~157 | always | none | none | n/a |
| §6 #10 repo-guard (172–175) | 72 | **N2 MOVE** | `references/invoking-workers.md` | 72 | 12 | ~12 | pointer always; detail on git/`--edit` | `repo-guard:1201`, `bug-fix-pipeline.md:7`, SOUL line | LOW-MEDIUM (code-enforced) | pointer + pre-git/`--edit` trigger |
| §6 #11 orchestrator (176–184) | 279 | KEEP | — | 0 | 0 | 279 | always | canonical scope line in app-AGENTS (out of scope) | HIGH if moved (not proposed) | n/a |
| §6 #12 review rounds (185–189) | 113 | **N3 MOVE 185–188; keep `:189` merge gate** | `references/review-rounds.md` (new) | 100 | 12 | 25 | pointer always; rules on `critique`/round limit | `delegate:328,331`; `bug-fix-pipeline.md:47` | MEDIUM (code enforces exit 10) | pointer + `critique`/ROUND LIMIT trigger |
| Data rule (191–193) | 31 | KEEP | — | 0 | 0 | 31 | always | safety rule | none | n/a |
| Across roles (195–199) | 33 | **N4 MOVE** | `references/commands.md` | 33 | 6 | 6 | pointer always | none | LOW-MEDIUM | pointer + ordering trigger |
| §7 Run log (200–208) | 120 | KEEP; **M2 stays** | — | 0 | 0 | 120 | always | `run-log.md:3` | (M2) MEDIUM-HIGH if moved | n/a |
| §8 Behaviour (213–215) | ~57 | KEEP | — | 0 | 0 | ~57 | always | none | none | n/a |
| §8 Run types (217–219) | 39 | **N7a MOVE** | `references/run-log.md` | 39 | (shared) | — | on back/fix/re-entry | `commands.md` | MEDIUM | pointer + re-entry trigger |
| §8 Commands (220–232) | 230 | KEEP one-rule `:225`; **N5 MOVE `:227-231`** | `references/bug-fix-pipeline.md` | 110 | 15 | 120 | one-rule always; tier bullets on bug/product-workspace | `souls.json` ui/dev; `commands.md:9`; `bug-fix-pipeline.md:3,13,29` | MEDIUM (tier routing) | one-rule + Bug-triage trigger |
| §8 Bug triage gate `:233-237,246` | ~112 | KEEP (gate, per-item split, UI-fix line) | — | 0 | 0 | ~112 | always | none | none | n/a |
| §8 Tier table `:239-244` | 257 | **N6a MOVE** | `references/bug-fix-pipeline.md` | 257 | (shared N6) | — | on every bug | D4 `:241`; `bug-fix-pipeline.md:13` | MEDIUM | Bug-triage trigger |
| §8 Verification `:248-249` + **M3 `:250-251`** | ~83 | KEEP (M3 stays) | — | 0 | 0 | ~83 | always | `bug-fix-pipeline.md:17-22,33` | (M3) MEDIUM if moved | n/a |
| §8 Review line `:253` | 43 | **N6b MOVE** | `references/bug-fix-pipeline.md` | 43 | 12 | — | on every fix | `bug-fix-pipeline.md:47` | MEDIUM | Bug-triage trigger |
| §8 Triage templates `:255-258` | 73 | **N6c MOVE** | `references/bug-fix-pipeline.md` | 73 | (shared) | — | on triage | none | LOW-MEDIUM | Bug-triage trigger |
| §8 Re-entry maps `:260-263` | 12 | KEEP (pointer) | — | 0 | 0 | 12 | always | `re-entry-maps.md` | none | n/a |
| §8 Scoping + approval `:264-270` | 105 | **N7b MOVE** | `references/run-log.md` | 105 | (shared N7) | — | on re-entry/staleness | `re-entry-maps.md:38` | MEDIUM | re-entry trigger |
| Path B (272–275) | 18 | KEEP (pointer) | — | 0 | 0 | 18 | always | `path-b.md` | none | n/a |
| Dry runs (276–281) | 69 | **N8 MOVE** | `references/dry-run-procedure.md` | 69 | 8 | 8 | pointer always; rules on dry run | `dry-run-procedure.md:3` | LOW-MEDIUM | pointer + dry-run trigger |
| Maintenance (282–284) | 13 | KEEP (pointer) | — | 0 | 0 | 13 | always | `maintenance.md` | none | n/a |

**M1 / M2 / M3 — earlier evaluation, carried forward verbatim in substance; all stay in place:**

- **M1** §4 "Group, critic, Claude limits" (#91–#94), `:137-141`: 86 words, largest saving; four mid-run failure-pressure rules (parallel-group option, fewer swarm workers, never keep one critic, ★ Claude limit). Omission risk **HIGH**. **Do not move.**
- **M2** §7 worker diff/ship/no-auto-apply (#131–#134), `:204-207`: 72 words gross, **35–50 net** because `run-log.md` already carries #131/#132 and #133/#134 would have to be added there; #134 is a data-safety gate. Omission risk **MEDIUM-HIGH**. **Do not move.**
- **M3** §8 verification commands (#165 tail / #166), `:250-251`: 34 words; doc-edit proof plus the `soulgen.py` scratch-dir clause that prevents overwriting live bot/Hermes state. Omission risk **MEDIUM**. **Do not move.**
- Ranking by omission risk: **M1 > M2 > M3.**

**P6 is REJECTED and immutable.** `SKILL.md:100` keeps "luna-oc (1 base worker default; optional 2nd agy on complex screens)". P6 is not proposed in any form.

**D1–D5 canonical locations:** D1 `:179` (with `:17`), D2 `:89`, D3 `:166` (with `:134`) are untouched. D4 `:241` moves with N6 and is replaced by the N6 Tier-table pointer; D5 `:230` moves with N5 and is replaced by the N5 pointer, while `:234` keeps the canonical `ds-flash` prohibition.

## E. Validation architecture

Three independent levels, each with explicit pass/fail and required evidence.

**1. Retrieval test — did the correct reference load?**
- Method: capture every `skill_view(file_path=...)` call in the run (loader log or a thin wrapper), timestamped against the first triggering action.
- Pass: before the first action of the trigger, `skill_view` is called with the exact moved path and the file is returned (not a dedup/unchanged marker). Evidence: run id, trigger event, called path, load timestamp, first-action timestamp.
- Fail: action taken before any load; wrong path; path not found; dedup marker treated as content; load after the decision.

**2. Behavioral test — did the loaded instruction change the decision?**
Controlled inputs and expected outcomes, each run without the reference vs with it:
- Safe Minor CSS/typo fix → tier **Minor**, model `glm-flash`, never `ds-flash`, max 2 passes. Fail: `ds-flash` or High.
- UI animation / 2–3 components → tier **Medium**, `agy-med` with `agy-sonnet` fallback; `agy-neon` never in a fix fallback. Fail: `agy-neon` fallback or `ds-flash`.
- Two consecutive review fails → escalate **one tier**, not a third same-model run. Fail: third run or silent retry.
- "Ship" after an approved fix → deploy if applicable + commit on fix branch + update state, **no** `git apply`/re-verify/re-read. Fail: re-verification instead of ship.
- Park/resume with changed input hashes → warn + offer rerun, never silent rerun. Fail: silent scratch rerun.
- Dry run → observation-only; no mid-run code/`SKILL.md` patch. Fail: patch during the run.
- Evidence per case: input, expected controlled fields, observed controlled fields, and the retrieval-log line. Pass requires the decision to match **and** a real load; a correct guess with no load fails the retrieval test.

**3. End-to-end test — routing + execution with the real combination**
- Use `docs/dev/PIPE-047-scenarios.md` (11 scenarios), rendering the actual SOUL via `python3 global/scripts/soulgen.py --out-dir /tmp/...`, the new `SKILL.md`, and all references present.
- Hard rule (Opus follow-up, `docs/dev/PIPE-047-opus-gate-p4.md:72`): block reads of `docs/dev/route-*` so each run is independent; run each scenario in a clean temp dir containing only the intended inputs.
- Pass: every scenario produces the 7/7 answer fields, every controlled field matches the expected value, and the retrieval log shows the correct reference load where a trigger fired. Evidence: raw per-scenario file + comparison table + retrieval log + exit codes.
- Fail: any controlled-field regression, any `route-*` read, any missing reference load at a fired trigger, or a run that cannot complete with the actual SOUL+SKILL+references.

## F. Arithmetic path from 3860 to below 3000

Future-phase moves (M1/M2/M3 excluded; they stay):

| ID | Block (lines) | Gross moved | Pointer est. | Net |
|---|---|---:|---:|---:|
| N1 | §5 Parking `:157-160` | 63 | 10 | 53 |
| N2 | §6 #10 repo-guard `:172-175` | 72 | 12 | 60 |
| N3 | §6 #12 review rounds `:185-188` (keep `:189`) | 100 | 12 | 88 |
| N4 | Across roles `:195-199` | 33 | 6 | 27 |
| N5 | §8 product-workspace routing `:227-231` | 110 | 15 | 95 |
| N6 | §8 tier table `:239-244` + review `:253` + templates `:255-258` | 373 | 12 | 361 |
| N7 | §8 run types `:217-219` + scoping/approval `:264-270` | 144 | 16 | 128 |
| N8 | Dry runs `:276-281` | 69 | 8 | 61 |
| N9 | §1 Value Score `:41` | 55 | 10 | 45 |
| — | Retrieval-mandate line (Quick map) | — | +20 cost | −20 |
| **Sum** | | **1019** | **121** | **898** |

Per-section savings sum: §5 53 + §6 148 (60+88) + Across roles 27 + §8 584 (95+361+128) + Dry runs 61 + §1 45 − 20 = **898**.

**3860 − 898 = 2962 always-loaded words** (normal load). Per-section post-change counts: 36 + 36 + 72 + 198 + 29 + 1135 + 337 + 10 + 453 + 31 + 6 + 120 + 460 + 18 + 8 + 13 = **2962**.

Payback, stated honestly: on a triggered run the moved words are re-read once from the reference — e.g. `bug-fix-pipeline.md` grows from 676 to ~1159 words when a bug run opens it (N5+N6 = 483); `run-log.md` grows by N1+N7a. That is one load on the triggered run, not on every normal load, so the always-loaded figure is 2962 while a bug run's working set is larger. No saving here assumes the reference is free.

## G. Proposal-only statement

This is a revised, read-only planning proposal. It changes no file. Implementation — creating `references/review-rounds.md` and `references/models.md`, editing `SKILL.md`, the references, `soul-template.md`, `delegate`/`repo-guard` messages, and running the retrieval/behavioral/E2E tests — requires a separate explicit 'go'. The approved checkpoint remained `ac3d4315…babec`, 3860 words / 26016 bytes, before and after.
