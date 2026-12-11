# Stage 1 Integration & Regression Test Checklist

## 1. Conflict Analysis Against Orca's Active Muse Bridge
Inspected read-only against `/Users/ivanbayu/.gemini/tasks/c_327c7b75c46a5744/workspace/ai-connect-phase3-muse/repo` (`main` at `705808f` + uncommitted Muse Phase 3 changes: 7 files, `+722/-34`).

### A. Frozen Stage 1 (`e6b3d77`) — Zero File Overlap
None of the 6 files in `feat/stage1-efficiency` (`orca-kit-lib.sh`, `critique`, `orca-kit-doctor`, `SKILL.md`, `soul-template.md`, `test-stage1-efficiency.sh`) overlap with Orca's 7 modified files (`controlled-edit/README.md`, `controlled-edit/muse-phase3.test.mjs`, `controlled-edit/provider-policy.mjs`, `controlled-edit/run.mjs`, `muse/README.md`, `muse/src/muse-adapter.mjs`, `global/bin/delegate`).

### B. Deferred `global/bin/delegate` Patch — Dry-Run Clean, 3 Semantic Watchpoints
- **Patch file:** `/Users/ivanbayu/.gemini/tasks/c_327c7b75c46a5744/workspace/stage1-integration-prep/deferred-delegate-stage1.patch` (99 lines, 5 hunks).
- **Dry-run result against Orca's current `global/bin/delegate`:** `git apply --check --verbose` succeeded cleanly on all 5 hunks (offsets: Hunk 1 at line 736 `+55`, Hunk 2 at 882 `+55`, Hunk 3 at 922 `+55`, Hunk 4 at 983 `+55`, Hunk 5 at 1056 `+64`).
- **Scratch test verification (against `e6b3d77` + patch):** `bash -n global/bin/delegate` passed; `test-round-limit.sh` 37/37 passed; `test-delegate-newfile-guard.sh` 28/28 passed.

**Watchpoints to verify once Orca finalizes the Muse bridge:**
1. **Muse hard-stop ordering (Hunk 1 & Hunk 5 vs. Orca line 998):** Hunk 1 maps `security` and `compatibility` failures (exit `77`/`78`) to `A_CLASS=skip`. Orca's Muse hard-stop executes *before* the `A_CLASS=skip` fallback branch and checks `A_CLASS=quota || A_ST -eq 77 || A_ST -eq 78 || regex`, so `muse-app` still parks immediately without fallback. Confirm explicitly via `muse-phase3.test.mjs`.
2. **Pre-call `alias_available muse-app` (Hunks 3 & 4):** Checks `[ -x "$KIT_LIB_DIR/muse-app" ]` (when `DELEGATE_TEST_RUN` is unset) and `block_get muse-app`. Compatible as long as Orca keeps the executable wrapper at `global/bin/muse-app`.
3. **Hunk 5 context proximity:** Sits immediately below Orca's Muse hard-stop block (lines 1054–1063 in Orca's current file). If Orca edits that block further before finishing, apply with `git apply --3way` and verify the `[ -n "$A_ERR" ]` guard on `is_gem_account_warning "$A_ERR"` remains intact.

---

## 2. Pre-Integration Gates (All Required Before Applying Changes)
- [ ] Independent cross-family review (`claude` or `codex`) of `e6b3d77` completed via `CROSS_FAMILY_REVIEW_HANDOFF.md` with **APPROVE** (or all findings resolved).
- [ ] Orca's Muse Phase 3 bridge work is finalized and committed to `main` (or its integration branch).
- [ ] Explicit user approval granted to begin integration.

---

## 3. Step-by-Step Integration Sequence
Run in a fresh integration worktree (never directly on live `~/.orca/` or the frozen `wt-stage1-efficiency` backup):

1. **Create integration branch from post-Muse `main`:**
   ```bash
   git checkout -b integrate/stage1-with-muse main
   ```
2. **Merge or cherry-pick Stage 1 (`722ae27`, `e6b3d77`):**
   ```bash
   git merge --no-ff feat/stage1-efficiency
   ```
   *(Expected: zero merge conflicts due to zero file overlap.)*
3. **Apply deferred `global/bin/delegate` patch:**
   ```bash
   git apply --check /Users/ivanbayu/.gemini/tasks/c_327c7b75c46a5744/workspace/stage1-integration-prep/deferred-delegate-stage1.patch
   git apply --3way /Users/ivanbayu/.gemini/tasks/c_327c7b75c46a5744/workspace/stage1-integration-prep/deferred-delegate-stage1.patch
   ```
4. **Verify syntax and diff sanity:**
   ```bash
   bash -n global/bin/orca-kit-lib.sh global/bin/delegate global/bin/critique global/bin/orca-kit-doctor
   git diff global/bin/delegate
   ```
5. **Commit the deferred `delegate` integration on the integration branch** (do not merge to `main` yet).

---

## 4. Offline Regression Test Checklist
Run all suites offline (zero live model calls) inside the integration worktree:

- [ ] **Stage 1 efficiency suite:** `bash global/bin/tests/test-stage1-efficiency.sh` (expected: `81/81` pass)
- [ ] **Round-limit guard:** `bash global/bin/tests/test-round-limit.sh` (expected: `37/37` pass)
- [ ] **Delegate new-file guard:** `bash global/bin/tests/test-delegate-newfile-guard.sh` (expected: `28/28` pass)
- [ ] **Repo guard:** `bash global/bin/tests/test-repo-guard.sh` (expected: `53/53` pass)
- [ ] **Delegate fallback suite:** `bash global/bin/tests/test-delegate-fallback.sh` (expected: `497/497` pass outside the sandbox, confirming Case 67 passes in normal host environment)
- [ ] **War-room round suite:** `bash global/bin/tests/test-war-room-round.sh`
- [ ] **Skills symlink check:** `bash global/bin/tests/test-skills-link.sh`
- [ ] **Python suites (if present in repo):** `pytest` or `python3 -m unittest` on `test_soulgen.py` and `test_pipeline_health.py`
- [ ] **Orca Muse Phase 3 suite:** `node --test global/ai-connect/controlled-edit/muse-phase3.test.mjs` (verify Muse hard-stop, controlled-edit policy, and `--advisory-review` remain green with Hunks 1–5 applied)
- [ ] **Offline preflight smoke check:** `./global/bin/orca-kit-doctor --preflight` (verify fast local execution, zero live calls, clean exit)

---

## 5. Post-Test Release Gate (Requires Explicit User Approval)
- [ ] Present full regression results to the user.
- [ ] Await explicit user approval before merging `integrate/stage1-with-muse` into `main`, regenerating live `~/.orca/` configs, or starting Stage 2.
