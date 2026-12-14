# Pipeline tooling audit: operational enforcement vs. the rules

Scope: `global/bin/{delegate,critique,swarm,repo-guard,orca-kit-lib.sh}`, `global/bin/tests/`, `.github/workflows/tests.yml`, and `pipeline-log.py`. Read-only; nothing was changed or run.

Not checked:
- `models.env` was not read, so what each tier's chain resolves to is unknown.
- `global/ai-connect/*` internals, including the controlled-edit sandbox and the muse gateway, were not read.
- No test was executed, so whether the suites currently pass is unknown.
- Whether `main` has GitHub branch protection or required checks is unknown.

## 1. What is enforced in code (matches the rules)

| Rule | Evidence |
|---|---|
| G3 ★ chain limited to G3-eligible models | `delegate:1102-1126` (skips non-eligible fallbacks), `1275`, `1288` (parks instead of falling below ★). Eligibility comes from `model_g3_eligible` (`orca-kit-lib.sh:341`, g3=1, cap=3, sec=full). |
| G6 post-fallback author exclusion | `delegate:235-255` and `critique:223-240` read `post_author` (`orca-kit-lib.sh:1228`). It fails closed on unresolved paths and treats Muse as "unverified". `critique:38-40` refuses Muse as a critic outright. |
| G7 no `--edit` in the product-workspace main checkout | `delegate:460-479`, with a post-run dirty check on exit. |
| `--edit` fails closed when `repo-guard` is missing | `delegate:684-691`, exit 3. |
| ROUND_LIMIT | `delegate:726-743` and `1134`, backed by `round_fails` (`orca-kit-lib.sh:1107`). `--force-round` overrides it, and the override is logged (`delegate:730-733`). |
| Big input refusal (100 KB, timeout under 900, Cheap models) | `delegate:277-280`. |
| `--edit` rights | `edit_rights` (`orca-kit-lib.sh:1274`) reads the metadata and fails closed. |
| UI has no model critique | `critique:69`. |

## 2. Gaps (prioritized)

### P1: rule says "enforced", code does not enforce it

**P1-1. G8 `.pipeline/` status is not written by any tool.**
- SKILL.md G8 lists `delegate`, `critique` and `pipeline-log.py` as the enforcers.
- None of `delegate`, `critique`, `swarm`, `orca-kit-lib.sh` or the scripts in `global/scripts` references `pipeline-log`. Only SKILL.md, `references/*.md` and the script's own test do (grep over `global/bin`, `global/scripts` and `skills/multi-model-pipeline`).
- So `.pipeline/state.json` and `runs.jsonl` exist only if the orchestrator remembers to call the script. The task log is the only automatic record (`append_log`, `orca-kit-lib.sh:1290`).
- Fix: either have `delegate` and `critique` call `pipeline-log.py` on step end, or reword G8 to say "task log by code, `.pipeline/` by the orchestrator".

**P1-2. G6 is only enforced when the caller says `--review-of`.**
- `delegate` in read mode with a "review" instruction and no `--review-of` only prints a missing-`--in` warning (`delegate:455-458`). Nothing refuses it or infers the author. A same-family review through `delegate` is therefore possible.
- Dev reviews use `delegate`, not `critique`, per SKILL.md G6, so the main Dev path is unguarded.
- `critique` does infer the author, from the log or the role default, but only in the subscriptions profile (`critique:233-257`). In `legacy` it is fallback-only.
- In `delegate`, the post-fallback author check also needs both `--task` and `MODEL_PROFILE=subscriptions` (`delegate:237`). Without `--task`, only the named author's family is dropped.
- Fix: when `--tier review` is used (or the instruction says review), require `--review-of` or infer it from the log. Refuse if neither is available.

**P1-3. `--task` is optional on `critique`, and it silently picks another task's log.**
- `task_log` with an empty id returns the most recently modified `docs/logs/*.md` (`orca-kit-lib.sh:1096-1099`).
- `critique:138-139` only dies when no log exists at all. Verdicts and round marks can land in, and be read from, the wrong task. Both `round_fails` and `post_author` then give wrong answers.
- Fix: make `--task` mandatory, or die when `id` is empty. SKILL.md already treats `--task` as required in every example.

**P1-4. G7 is only strict for product-workspace.**
- The main-branch block is keyed to the checkout that holds `delegate` (`delegate:461-467`).
- For app repos, protection depends on `repo-guard`. It only checks binding (repo and workdir) and warns on detached HEAD or a branch named like another bound project (`repo-guard:634-650`). The only default-branch handling I found is the `--default-branch` bind option (`repo-guard:41, 1262`).
- It does not appear to refuse `--edit` while on the default branch of an app repo. Not verified by running it.
- Fix: in `repo-guard check`, fail when the workdir branch equals the bound default branch for edit steps.

**P1-5. Two documented bypasses of the repo guard.**
- `ORCA_AGENT_SESSION_ID` set skips the guard entirely (`delegate:666-667`).
- `--no-guard` skips it too (`delegate:668-669`).
- Both only print a note. Neither is written to the task log.
- Combined with P1-4, an Orca session edit in an app repo has no branch check at all. The product-workspace main check (`delegate:466`) still applies.
- Fix: log the bypass in the task log, and keep the branch check even when binding is skipped.

### P2: weaker enforcement or drift

**P2-1. G3 applies only if someone passes `--star` or `--tier star`.**
- Critical = 3 or Heavy ★ is never detected by the tooling. This is by design ("judgment"), but SKILL.md lists G3 as "enforced by `delegate --star`".
- Explicit `delegate <non-G3 alias> --star` is not rejected up front. The G3 filter skips only fallbacks (`m != a`, `delegate:1125`). I did not find a check on the primary `a` in the pass I did. Not tested.
- Fix: die at parse time if `star=1` and the primary is not G3-eligible.

**P2-2. Task-log writes are not atomic.**
- `append_log` writes one entry with several separate `printf` calls (`orca-kit-lib.sh:1294-1302`), with no lock.
- Parallel workers (swarm, up to 4 on Orca) can interleave entries.
- `round_fails` and `post_author` parse by line prefix, so a torn entry can mis-score rounds or the author.
- `tasklock.py` exists in `global/scripts` but none of the three entry points reference it.
- Fix: build the entry in a variable and write it once, or wrap it in `flock`.

**P2-3. `post_author` falls back to the latest round mark of any file.**
- When the file under review has no mark of its own, the latest mark of any file is used (`orca-kit-lib.sh:1225-1226, 1237-1238`).
- On a task with several authors, this can exclude the wrong family, or fail to exclude the right one.
- Fix: for non-edit reviews with no matching mark, treat the author as unknown and require `--review-of`.

**P2-4. Round marks are skipped for review runs.**
- `delegate` writes round marks only when `review_of` is empty (`delegate:1081, 1178`). That is correct for reviews, but it also means a review's own output is never recorded as authorship. Whether that is intended is unknown.

**P2-5. Stale error text.**
- `edit_rights` lists `ds-flash, glm-flash, agy-med, …` in its refusal message (`orca-kit-lib.sh:1284`). In the subscriptions profile those aliases are not available (`delegate:256`).
- `swarm`'s cheap fallback still uses `resolve_chain cheap read` (`swarm:70`).
- Fix: build the message from the metadata.

**P2-6. `--force-round` is a free override.**
- It is a plain flag. Only the log entry (`delegate:732`) records it. Nothing requires a reason.
- SKILL.md says only Critical ★ steps ask Ivan. Whether `--force-round` is meant for orchestrators is not stated.

### P3: tests and failure handling

**P3-1. Test coverage is uneven.**
- `bin/tests/` has no dedicated suite for `swarm` or `critique`. Both appear only inside `test-paperwork.sh` and `test-stage2-pipeline.sh`.
- `test-repo-guard.sh` has no `★` or `star` references (grep count 0). Branch-on-default behavior (P1-4) is not covered.
- Counts of `star`/`★` per test file: `test-delegate-fallback.sh` 21, `test-stage2-pipeline.sh` 32, `test-round-limit.sh` 1.
- No test for: `--review-of` without `--task`; `critique` without `--task`; the `ORCA_AGENT_SESSION_ID` bypass; concurrent `append_log`.

**P3-2. CI does not run on log-only pushes.**
- `tests.yml` ignores `docs/logs/**` and `indexes/todos.md` on push to `main`. The log format is parsed by awk (`round_fails`, `post_author`), so a malformed hand edit is not caught by any check.
- Whether CI is required before merge is unknown.

**P3-3. Failure handling is mostly good but unevenly reported.**
- `delegate` parks, blocks and fails closed with logged entries in the main failure classes: missing `repo-guard` (`delegate:687`), needs-binding (`712`), guard mismatch (`718`), round limit (`737`).
- Gaps: the `--no-guard` and Orca-session bypasses (P1-5) and `--force-round` have no failure-style log; `critique` without a log dies without writing anything.

## 3. Suggested fixes in order

1. Require `--task` in `critique` (P1-3). It is a one-line change and removes cross-task log corruption.
2. Make `--tier review` or "review" instructions require `--review-of`, or infer the author from the log (P1-2).
3. Decide whether G8's `.pipeline/` is code-enforced. Wire `pipeline-log.py` into `delegate` and `critique`, or fix the wording (P1-1).
4. Add a default-branch refusal for edit steps in `repo-guard` and keep it active under `ORCA_AGENT_SESSION_ID` (P1-4, P1-5). Log all guard bypasses.
5. Reject `--star` with a non-G3 primary at parse time (P2-1).
6. Make `append_log` a single write or add a lock (P2-2).
7. Tighten `post_author` fallback (P2-3), then add tests for 1, 2, 4, 5 and 6 (P3-1).
8. Update stale alias text in the `edit_rights` message (P2-5).
