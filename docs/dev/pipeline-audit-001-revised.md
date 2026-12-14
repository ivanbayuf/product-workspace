# Pipeline end-to-end audit (pipeline-audit-001, revised)

## 1. Scope and limitations

This audit merges three read-only reports (governance, enforcement tooling and worker flows). It also folds in the issues from the critique `docs/dev/critiques/2026-12-13-agy-neon-2.md`, which failed the first version. I did not re-open any source file or run any code for this revision. Claims that come only from the critique's reading of the code are marked "per critique". They have not been re-verified here.

**Evidence levels used below**
- **Code-cited:** a report read the source and gave `file:line` references. Nothing was executed, so the behaviour is read, not run.
- **Doc-based:** the governance and flows reports read documents that were pasted without line numbers. They are cited by file and section or guardrail.
- **Observed:** taken from the session-start git status snapshot.
- **Unknown:** not provided or not checked.

**Conflict between sources:** the enforcement report said the G6 post-fallback check "fails closed on unresolved paths". The critique's reading of `delegate` says it fails open (item 5). This revision follows the critique and lists the point in §4 for confirmation. The critique could not check `models.env`, `SKILL.md`, `process/*.md` or `global/ai-connect/*`, and it ran no tests.

**Not covered by any report (unknown)**
- `models.env`, so what each tier resolves to is unknown. Tier and repo lists may differ from the doc descriptions.
- `global/ai-connect/*` internals, including the controlled-edit sandbox and the Muse gateway.
- `global/process/task-logs.md`, `global/standards/app-AGENTS.md` and `references/bug-fix-pipeline.md`.
- The `delegate`, `critique` and `pipeline-log.py` sources as seen by the governance and flows reports. Only the enforcement report, and later the critique, read them.
- Whether any test currently passes.
- Whether `main` has GitHub branch protection or required checks.
- Whether CI is required before merge.

## 2. What works (code-cited, per the enforcement report and critique; nothing run)

- **G3:** ★ fallbacks are limited to G3-eligible models (`delegate:1102-1126`, `1275`, `1288`; eligibility at `orca-kit-lib.sh:341`). This covers fallbacks only. See item 1 for the primary.
- **G6 in `critique`:** `critique` refuses `unverified` post-fallback authors (`critique:288-290`). `unresolved-path` and `muse-app` map to family `unverified` (`orca-kit-lib.sh:1228-1231`, `421`, per critique). `critique` also refuses `muse-app` as the critic or as the `--review-of` author (`critique:38-40`).
- **G6 in `delegate`: not certified.** The first version of this audit called `delegate:235-255` fail-closed. Per critique, it is not. See item 5.
- **G7:** `--edit` is blocked in the product-workspace main checkout (`delegate:460-479`).
- **Repo guard:** `--edit` fails closed with exit 3 when `repo-guard` is missing (`delegate:684-691`).
- **Round limit:** ROUND_LIMIT is enforced, and `--force-round` is logged (`delegate:726-743`, `1134`; `orca-kit-lib.sh:1107`).
- **Input limits:** inputs of 100 KB or more are refused on `CHEAP_MODELS` or with `--timeout` under 900 (`delegate:277-280`). Per critique, the check applies only when total `--in` bytes are at or above 100 KB. It does not refuse all large inputs or all short timeouts.
- **Edit rights:** `edit_rights` fails closed (`orca-kit-lib.sh:1274`).
- **UI critique:** UI gets no model critique (`critique:69`).
- **Design:** the doc design (fixed guardrails, then principles, then judgment) is clear.
- **Approval boundaries:** "push" is never git, merge is not release, and contributor branches are never edited (flows report, doc-based).

## 3. Findings

Duplicates across reports are merged. Source tags: **G** governance, **E** enforcement, **F** flows, **C** the critique. All G, E and F tags use the numbers in their own reports.

### P1: actionable system risks

**1. ★/G3 is not triggered by criticality (G5, F P1-1, E P2-1).** *Doc-based, plus code notes.*
- `SKILL.md §3` says "★ polish (G3) comes only from a Heavy ★ score" (18–27). `§1 G3` says ★ steps run only G3-eligible models.
- Critical=3 covers security, payments and data loss. A small critical fix such as H2×C3×B1 = 6 scores "Normal", and H3×C3×B1 = 9 scores "Heavy". Neither reaches ★, so a non-G3 model can legitimately run it.
- The C3 row asks for cross-family review plus security checks but does not force Opus-class models.
- `SKILL.md §4` adds a third route for C3, "reads the repo on Agy, then Claude". The Dev playbook's "★ for hard bugs" also conflicts with the score rule.
- Code note (not run): ★ applies only if someone passes `--star` or `--tier star`. The tooling never detects Critical or Heavy ★. The G3 filter skips only fallbacks (`delegate:1125`). The enforcement report found no check on an explicit non-G3 primary with `--star`. The critique read `delegate:1057-1071` and `1125` and also found none. Neither reader ran it.
- **Fix:** C3, or a security category, triggers the G3 chain regardless of score. Reject `--star` with a non-G3 primary at parse time.

**2. Raw research can reach Muse; the only code guard is a manual env var (G3, F P1-5, C).** *Doc-based plus code-cited per critique.*
- G2 says raw research never goes to `muse-app`, "enforced by `delegate` (menu only), you".
- Muse is second in the UX step tier (`SKILL.md §4`) and a default `swarm` worker.
- The `§5` flag list has no raw-research marker. The documented convention is that raw interviews never use `--web`.
- Correction to the first version, which listed this as unknown. Per critique, `delegate` already honors `MUSE_SENSITIVE_DATA=1` to drop or block `muse-app` (`delegate:142-143`, `203`, `219`; `orca-kit-lib.sh:1142`).
  - It does no content or path detection, has no CLI flag, and does not block `--web`.
  - Who sets the variable, and whether the orchestrator is required to, is unknown.
- **Fix:** wire a `--raw-research` flag or a path marker into the existing `MUSE_SENSITIVE_DATA=1` path, and make it also refuse `--web`. Do not add a second, parallel mechanism.

**3. Muse edit and approval policy contradicts itself (G1).** *Doc-based.*
- `SKILL.md §4` says `delegate muse-app … --edit … --edit-auto`, and Lesson 3 says `--edit-auto` applies "without Ivan's approval".
- `AGENTS.md` "Default Muse planning" says Muse runs "read-only mode with executable tools disabled", and `gem-app` gets "controlled edit proposals Ivan approves".
- `AGENTS.md` Rule 6 says Muse is not a paid model, so the first auto-writer is the non-paid one.
- Related Dev-execution difference (see item 19): `AGENTS.md` sends eligible Dev work to Sol 6.2 High (a Codex model), while `SKILL.md §4` shows Muse writing code.
- **Fix:** pick one policy. Either Muse is read-only everywhere and `--edit-auto` is Gem-only, or `AGENTS.md` gets the same exception wording as `SKILL.md`.

**4. Muse is on by default in every repo except one (G2).** *Doc-based.*
- `AGENTS.md` makes the opt-in "automatic" in every repo except those matching `MUSE_NOT_PERSONAL`, which currently names only the whiteboard app.
- The personal/non-commercial eligibility test is a judgment call by the orchestrator, not code.
- Commercial, client or third-party repos not on the list can have text sent to Muse.
- **Fix:** default to off and list the personal repos, or have `delegate` require a per-repo attestation.

**5. G6 (family separation) is not mechanical in `delegate` (E P1-2, G9, C).** *Code-cited.*
- **Only enforced with `--review-of`.** A `delegate` read-mode review with no `--review-of` only prints a missing-`--in` warning (`delegate:455-458`). It does not refuse or infer the author. Dev reviews use `delegate`, per `SKILL.md` G6, so the main Dev path is unguarded.
- **Post-fallback check is narrow.** `critique` infers the author only in the subscriptions profile (`critique:233-257`). `delegate`'s post-fallback check needs both `--task` and `MODEL_PROFILE=subscriptions` (`delegate:237`).
- **Fails open on unverified authors (per critique; corrects the first version).**
  - In `delegate:242-254`, an `unverified` or `unresolved-path` author is only added to `fams`, a note is printed, and any non-`unverified` reviewer (`claude`, `codex`, `agy`, `gem-app`) still runs.
  - `critique` refuses the same case (`critique:288-290`). An unresolved symlink or a Muse-authored file can therefore be reviewed through `delegate` rather than refused.
  - This contradicts the enforcement report's "fails closed" reading. Confirm in the source (§4).
- Related (G9, doc-based): the G6 mark `Round: edit <alias> -> <file>` lives in an editable log. Merged swarm work from several families is checked only against the latest author.
- **Fix:**
  - When `--tier review` is used or the instruction says review, require `--review-of` or infer it from the log, and refuse if neither works.
  - Make `delegate` refuse, like `critique`, when the resolved author family is `unverified` or `unresolved-path`.

**6. `critique` without `--task` silently uses another task's log (E P1-3).** *Code-cited.*
- `task_log` with an empty id returns the most recently modified `docs/logs/*.md` (`orca-kit-lib.sh:1096-1099`).
- `critique:138-139` dies only if no log exists at all. Verdicts and round marks can land in, or be read from, the wrong task, so `round_fails` and `post_author` can return wrong answers.
- **Fix:** make `--task` mandatory. `SKILL.md` examples already always pass it.

**7. Guard coverage is strict only for product-workspace (E P1-4, P1-5).** *Code-cited, with one claim unverified.*
- The main-branch block is keyed to the checkout that holds `delegate` (`delegate:461-467`).
- For app repos, `repo-guard` checks binding and warns on detached HEAD or a branch named like another project (`repo-guard:634-650`). The only default-branch handling found is the `--default-branch` bind option (`repo-guard:41`, `1262`). The enforcement report did not find a refusal of `--edit` on an app repo's default branch. The critique's read of `repo-guard:713-880` agrees. Neither ran it.
- `ORCA_AGENT_SESSION_ID` skips the guard (`delegate:666-667`) and `--no-guard` skips it (`delegate:668-669`). Both only print a note and are not written to the task log.
- **Fix:** have `repo-guard check` fail when an edit step's branch equals the bound default branch, keep that check under the bypasses, and log every bypass.

**8. Escalation after a second failed critique is ambiguous (G6, F P1-2).** *Doc-based.*
- G10: stop for Ivan when a critique fails its second round.
- `SKILL.md §5`: after 2 fails on one model, `delegate` refuses a third, so "go up a tier".
- The "Failed before" override: re-run "one tier up, or splits" without asking.
- Principle 7 allows one justified escalation. `prd.md §22` says escalate to the decision owner. `dev.md Phase 6` allows usability rounds up to 3, separate from ROUND_LIMIT=2.
- The Run text says revise and re-critique without asking, while Lesson 10 says never auto-apply a failed critique's findings. A "revise" is presumably a new worker run, but this is not stated.
- **Fix:** write one ladder, for example fail, one revise, fail, one tier up (once), then stop and ask Ivan. Point G10, `prd.md §22` and `dev.md Phase 6` at it. State that a revise is a new worker run.

**9. Stage approvals have no mechanism (G13, F P1-4).** *Doc-based.*
- `AGENTS.md` Rule 2 says only the user approves stages. `prd.md §20–22` has gates and milestones (e.g. "M0: brief approved") and says to start a step only when the prior gate passed.
- G1 lists only "push", "merge" and deletion or gateway restarts as needing approval. Anything else starts without a "go".
- Nothing says how or by whom a milestone approval is recorded, or who updates the `prd.md §23` tracker. A worker could start step N+1 on its own gate check.
- **Fix:** add a one-line log entry "Approved: <stage> by Ivan <date>" and require it before the next gated step.

**10. Working-tree hygiene and log commit path (G7, F P3).** *Observed plus doc-based.*
- Observed on the main checkout at session start: modified logs, `docs/logs/TWO-AT-ONCE-001.md` deleted, about 30–35 untracked logs (`BENCH-*`, `LUNAXGEM-*`, `pipeline-audit-001`), untracked `docs/dev/*` outputs, and a `*.worker.*` temp file.
- The two reports counted the untracked logs and the leftover files slightly differently (G said about 30 logs and three `*.worker.*` files; F said about 35). The snapshot lists one `.worker.` file.
- The deletion conflicts with "append-only", and its cause is unknown.
- The `docs/logs` exemption allows log edits on main, but the only documented commit routes are a PR branch closing entry, `todo.py --sync` and the Notion mirror. Tasks without a PR leave logs uncommitted, so the other machine can't see them.
- Whether the Mac's 30-second pull copes with a dirty tree is unknown. Whether delegate output files landing in the main checkout count as "edits on main" is not addressed.
- **Fix:** define a commit route for log-only changes, explain or restore the deleted log, and clean up the leftover files.

### P2: weaker enforcement or drift

**11. G8 `.pipeline/` is not written by any tool (E P1-1).** *Code-cited via grep.*
- `SKILL.md` G8 names `delegate`, `critique` and `pipeline-log.py` as enforcers. A grep over `global/bin`, `global/scripts` and the skill folder found `pipeline-log` referenced only in `SKILL.md`, `references/*.md` and its own test.
- `.pipeline/state.json` and `runs.jsonl` therefore exist only if the orchestrator calls the script. The task log is the only automatic record (`append_log`, `orca-kit-lib.sh:1290`).
- **Fix:** have `delegate` and `critique` call `pipeline-log.py`, or reword G8 to "task log by code, `.pipeline/` by the orchestrator".

**12. Task-log appends are not atomic (E P2-2, F P2-9).** *Code-cited.*
- `append_log` uses several separate `printf` calls with no lock (`orca-kit-lib.sh:1294-1302`).
- Parallel workers (up to 4 on Orca) can interleave entries, and `round_fails` and `post_author` parse by line prefix.
- `tasklock.py` exists but none of the three entry points use it.
- **Fix:** write each entry in one call, or use a lock.

**13. `post_author` falls back to the latest mark of any file (E P2-3).** *Code-cited.*
- With no mark for the file under review, it uses the latest mark of any file (`orca-kit-lib.sh:1225-1226`, `1237-1238`). On multi-author tasks this can exclude the wrong family.
- **Fix:** treat the author as unknown and require `--review-of`.

**14. Light-fix review exemption relies on self-report (G14).** *Doc-based.*
- Principle 2 lets a light fix skip review when the author pastes passing test output and says no login, user-data or payment code was touched.
- Lesson 8 says tests change only with reviewer approval, but a skipped review has no reviewer.
- **Fix:** a fix that touches test files is never exempt.

**15. Muse-authored drafts cannot take the normal critique, which weakens Principle 2 (G8, C).** *Doc and code-cited.*
- Two separate guards cause this. Per critique:
  - `critique:38-40` checks `$only $swap $fbl_opt $review_of`, so `muse-app` is blocked as critic and as explicit `--review-of` author.
  - `critique:288-290` refuses any logged `unverified` post-fallback author, which is how a Muse-authored draft is rejected.
- The first version cited only the critic block as the reason, which was wrong.
- Only a "Phase 3 controlled review" covers the gap, and that phase is not defined in the provided files.
- **Fix:** state which output types Muse may author, or require a verified author for substantive drafts. Document both guards, not just the critic block.

**16. Rule 5 conflicts with Rule 6 in AGENTS (G4); participant data in the mirror (F P1-5).** *Doc-based.*
- Rule 5: no personal data in files, logs or prompts. Rule 6: participant details may go to paid models.
- `ux.md Phase 1` has one row per participant, with consent, in a Notion db. `prd.md §22` says `docs/product/` is a daily mirror. Whether participant rows are mirrored into git is unknown.
- Rule 6 says "every other pipeline model is paid", yet `muse-app` is in the pipeline and named as not paid. The wording should say so plainly (G4).
- **Fix:** add an explicit carve-out (for example pseudonymised only, if that is the practice), and decide on the mirror.

**17. Dev order differs between playbook and process doc (F P1-3).** *Doc-based.*
- `SKILL.md §6 Dev`: code and tests in parallel, a fix loop, review, then ★ for hard bugs, then approve.
- `dev.md Phase 5`: review, optional architecture review, build and tests, polish, build and tests again, approval. Steps are sequential and polish is unconditional.
- **Fix:** pick one sequence and say whether polish is unconditional or ★-only.

**18. Product/UX "push" is missing from the playbooks (F P1-6).** *Doc-based.*
- Playbooks end at "Ivan approves". The "push" step and target page per draft are not listed.
- G9 says push has "no code check" and writes straight away, so a draft whose critique failed can be pushed. G9 requires only a one-line "critique: <file>" or "no critique: <why>" statement.
- The mirror can lag the Notion page, and no rule says which source a downstream step must read.
- **Fix:** add the push step, say whether a failed critique blocks it, and name the source downstream steps read.

**19. Review order, routing systems and aliases are hard to follow (G10, G11, G12, F P2-1, C).** *Doc-based.*
- The default review order leads with a Gemini model (`gem-app-hydrogen`). `--review-of` removes that family, so the first reviewer is often skipped. The UI code review rule says Sonnet via `agy-sonnet`, then `claude`, which differs from the Review tier order.
- Size tiers are driven by Hard. Step tiers are not, so an H1 typo fix and an H3 synthesis get the same chain, and the pre-flight `Tier:` line does not say which system applies.
- Step tiers also silently drop `gem-app` and `muse-app` when there is no `--in`. The listed models can differ from what runs.
- **Dev routing, corrected from the first version.** The first version called this a Dev-planning-order conflict. That was wrong. Per the critique's reading of `AGENTS.md` "Default Muse planning":
  - `muse-app` is the default route for eligible text-only planning.
  - Sol 6.2 High (a Codex model) is for eligible Dev work, meaning execution, not planning.
  - `gem-app` is for permitted read-only steps and controlled edit proposals Ivan approves.
  - `SKILL.md §4` (governance report) lists `muse-app`, `gem-app`, `codex`, `agy` for Dev planning, and shows `muse-app … --edit --edit-auto` for writing code with known files.
  - The real differences are in Dev execution and edit routing (see item 3), plus the alias problem below. Do not edit the planning order to resolve this.
- Aliases such as "Sol 6.2", "luna", "neon" and "hydrogen" are not defined in the provided files. `agy-neon` is both the G3 fallback and the name of a Product `gem-app` variant, which is confusing (G, doc-based).
- "luna never reviews" is prose only, and whether `delegate` enforces it is unknown.
- **Fix:** define the aliases in one place, state which tier family applies when, and align the Dev execution and edit routing between `AGENTS.md` and `SKILL.md §4`.

**20. No "waiting on Ivan" state and three status stores (F P2-3, P2-4).** *Doc-based.*
- "Parked" covers only exhausted models or ★. Human-run steps (user interviews, UI picks, expert and legal review) have no state or template for returning results.
- The `prd.md §23` tracker, the task log and `.pipeline/` all hold status, and none is named authoritative. The timebox rule needs timestamps that no tool computes.

**21. Smaller enforcement and test gaps (E P2-4, P2-5, P2-6, P3-1, P3-2, P3-3).** *Code-cited.*
- **E P2-4:** `delegate` writes round marks only when `review_of` is empty (`delegate:1081`, `1178`). A review run's own output is never recorded as authorship. Whether that is intended is unknown.
- **E P2-5:** the `edit_rights` refusal message lists aliases unavailable in the subscriptions profile (`orca-kit-lib.sh:1284`; `delegate:256`). `swarm` still uses `resolve_chain cheap read` (`swarm:70`).
- **E P2-6:** `--force-round` is a free flag, logged only at `delegate:732`, with no reason required. Whether orchestrators may use it is not stated.
- **E P3-1:**
  - `swarm` and `critique` have no dedicated test suites. They appear only inside `test-paperwork.sh` and `test-stage2-pipeline.sh`.
  - `test-repo-guard.sh` has no `star` references, so branch-on-default behaviour (item 7) is uncovered.
  - No tests exist for `--review-of` without `--task`, `critique` without `--task`, the Orca-session bypass, or concurrent `append_log`.
- **E P3-2:** `tests.yml` ignores `docs/logs/**` and `indexes/todos.md` on push to `main`, so a malformed hand edit of the awk-parsed log format is not caught. Whether CI is required before merge is unknown.
- **E P3-3:** `delegate` parks, blocks and fails closed with logged entries in the main failure classes (`delegate:687`, `712`, `718`, `737`). Gaps: the `--no-guard` and Orca-session bypasses and `--force-round` have no failure-style log, and `critique` without a log dies without writing anything.

**22. Several decision logs with the same schema (F P2-5; restored, dropped from the first version).** *Doc-based.*
- Decision logs exist in `prd.md §28`, `ux.md Templates` and `dev.md Templates`. Gates such as "lead problem + positioning in decision log" (`ux.md Phase 2`) do not say which one.
- Scope changes after M3 need a decision log entry (`prd.md §22`).
- Status vocabulary differs: `prd.md` uses DRAFT / PROVISIONAL / FINAL, and the others DRAFT / FINAL. Who flips "PRD FINAL" (required by `prd.md §17.1`) is not stated.
- **Fix:** name one decision-log location per project and one status vocabulary, and name who sets FINAL.

**23. "Second coder" checks and traceability have no worker mapping (F P2-6; restored, dropped from the first version).** *Doc-based.*
- `ux.md Phase 1` gate: "second coder checked". `prd.md §22 Traceability`: every feature needs `Why: @HMW` Notion mentions.
- Neither maps to a step, model or tool. A Notion-blind worker (`gem-app`) cannot verify trace chains. `prd.md §27` is a manual checklist.
- **Fix:** assign each check to an owner, step or tool, or mark it as a human-only check.

### P3: minor (doc-based)

- G1 omits the `todo.py --sync` direct push to `indexes/todos.md`.
- The pre-flight cap of 8 lines cannot hold the Muse text that `AGENTS.md` asks to include.
- Timeout rules sit in three places.
- The `ds-flash` rule is duplicated in `AGENTS.md` Rule 9 and Lesson 2.
- Concurrency numbers (4 on Orca, 2 on Hermes, swarm 2, `MUSE_MAX_CONCURRENT` 2) are scattered.
- The `prd.md` role owners (build, launch) don't map to the playbooks, and long-lead reviews have no reminder route (F P2-2).
- UI handoff location versus Orca-only Figma (Lesson 14) is unclear for Hermes Dev steps (F P2-7).
- `ui.md` asks for a low-fidelity layout step while its header says "No wireframes".
- "Feedback needs go" versus "changes start without go" (G1) has no defined boundary (F P2-8).
- `dev.md Phase 9` mentions updating the knowledge graph (Graphify), but `SKILL.md` ties it to no step.
- App-repo merge flow and branch rules are unknown (`app-AGENTS.md` not provided).

## 4. Unverified claims to check before acting

- Whether `delegate` fails open on `unverified` or `unresolved-path` authors (`delegate:242-254`, item 5). The enforcement report and the critique disagree, and neither ran it.
- How `MUSE_SENSITIVE_DATA=1` gets set in practice, and whether a `--raw-research` flag can feed it (item 2). The critique's line references have not been re-checked here.
- Whether `repo-guard` refuses `--edit` on an app repo's default branch. This was not run (item 7).
- Whether an explicit non-G3 primary with `--star` is rejected. This was not run (item 1).
- Whether `main` has branch protection or required CI.
- Why `TWO-AT-ONCE-001.md` was deleted (item 10).
- Whether the Mac pull copes with a dirty tree.
- Whether `delegate` enforces "luna never reviews".
- Whether the task-log `Round:` mark format matches what the parsers expect. `task-logs.md` was not provided.
- Whether `models.env` tier and repo lists match the doc descriptions.

## 5. Top recommendations (in order)

1. **Criticality triggers ★/G3 (item 1).** Define "★ step" in one place, and reject non-G3 primaries under `--star` at parse time.
2. **Close the privacy paths (items 2, 3, 4, 16).** Wire a raw-research flag into the existing `MUSE_SENSITIVE_DATA=1` path so it also refuses `--web`. Settle Muse's edit policy, invert the default opt-in, and reconcile Rules 5 and 6.
3. **Make G6 mechanical (items 5, 6, 13).** Require `--review-of` for review runs. Make `delegate` refuse `unverified` and `unresolved-path` authors, as `critique` does. Require `--task` on `critique`, and tighten the `post_author` fallback.
4. **Make the guards un-bypassable and visible (item 7).** Add a default-branch refusal for edit steps in `repo-guard` and log all bypasses.
5. **One escalation ladder (item 8)** and **a recorded stage approval (item 9).**
6. **Clean the main checkout and define a log commit route (item 10).**
7. **Fix log integrity and the G8 wording or wiring (items 11, 12),** then add tests for the untested paths (item 21).
8. **Align docs (items 15, 17, 18, 19, 20, 22, 23)** and do the P3 cleanups in one pass.
