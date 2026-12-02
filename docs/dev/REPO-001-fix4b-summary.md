Now let me read repo-guard (read-only, to understand its exit codes) and check the baseline test run.
Let me check orca-kit-lib.sh dependencies and gather_warnings in repo-guard.
Baseline run first:
G6-G8 already appear in the suite. Let me check the actual state of delegate and the full test output.
The delegate fixes appear already applied. Let me inspect the current test file's guard section to verify the tests match the brief.
Both files already contain the brief's changes (a previous run evidently applied them before its git-revert accident; the log has no fix4b entry). My job now: verify the state matches the brief exactly, close the one gap (G1/G5 fixture should have a wrong origin remote, per the brief), run all verification, and log the step. Let me check a few details first.
Files claimed. Now the one gap vs the brief: G1/G5's fixture binds the checkout delegate edits ($SB/repo), but that checkout has no origin remote; the brief asks for "a wrong origin". Adding it:
Both suites green. Now `bash -n` and the non-vacuity probes on scratch copies only:
Something is off: repo-guard and test-repo-guard.sh seem to have vanished mid-session. Let me check the current state carefully.
A concurrent process reset the worktree at 11:25:04: my two target files are back at HEAD (pre-fix4b) and the untracked `repo-guard` + `test-repo-guard.sh` were wiped. I did not run any git commands. Let me look for recoverable copies.
Found recovery candidates. Let me verify them:
The REPO-001 work was committed on branch `repo-001-repo-guard` in the `pw-repo-001` worktree; the main worktree was reset to `main` by an external sync, destroying the untracked files. Let me read the current (post-reset) state of my two files to confirm the baseline.
Current state understood: main's worktree lost all uncommitted REPO-001 work (the guard wiring in delegate, the tests, repo-guard itself), while the identical verified state exists committed on branch `repo-001-repo-guard` in the `pw-repo-001` worktree. I'll restore the four files from that committed checkout (plain file copy, no git state commands), then re-apply my wrong-origin fixture edit and re-verify.
The branch commit (11:25:11) captured the complete verified state, including my fixture alignment edit. Restoring all four files from that committed checkout:
All four md5s match the committed branch state. Now full verification:
Suites green. Now the non-vacuity probes: pre-fix copies in scratch only, each new case run against pre-fix vs post-fix:
The G6/G7 pre-fix results are muddied by my hand-reverted copy missing the original `else` around the check. Let me check G8's pre-fix exit=1 and then rebuild the pre-fix copy faithfully from the pre-fix code I read at session start.
All three probes prove non-vacuity. One more probe for Fix 3's exit-0 warning path (not covered by a test case):
All probes pass. Now checking the task log survived the reset, then writing the log entry:
The reset also destroyed `docs/logs/REPO-001.md` from the main worktree (it's intact on the branch). Restoring the log so I can append the required entry:
Final integrity re-check after logging:
## Summary

**Files changed**
- `global/bin/delegate` - Fix 1: `$0` resolved via `readlink -f` before locating repo-guard (symlinked delegate now finds the guard); missing/non-executable guard on `--edit` fails closed: stderr message, blocked task-log entry, exit 3, no model, no fallback; `--no-guard` note kept. Fix 2: both `repo-guard check` calls pass `--workdir "$root"` so the checkout actually being edited is validated. Fix 3: "no binding" skip fires only on guard exit 2 AND the matching text; exit 0 now prints `repo-guard: warning:` lines.
- `global/bin/tests/test-delegate-fallback.sh` - Added G6/G7/G8 (symlink invocation blocks exit 3; missing guard fails closed exit 3; different clean checkout blocks exit 5 naming both paths, all with no model call); `run_d`/`run_g` isolate `HERMES_HOME` and unset all three profile vars; G1/G5 re-pointed at the `guardhere` fixture whose bound workdir is the checkout delegate edits with a wrong origin.

**Verification**
- `bash global/bin/tests/test-delegate-fallback.sh`: 28 cases, 121 checks, 0 failed, ALL CASES PASS (baseline 104 checks; includes G6-G8). `bash global/bin/tests/test-repo-guard.sh`: 48 cases, 0 failed. `bash -n global/bin/delegate` clean; `py_compile repo-guard` ok.
- Non-vacuity (pre-fix guard block reverted in scratch copies only): G6 pre-fix "guard skipped" + model ran (exit 0) vs post-fix exit 3, no model; G7 pre-fix skip-and-run vs post-fix exit 3 fail-closed; G8 pre-fix "guard: ok" + model ran from the wrong checkout vs post-fix exit 5 naming both paths. Exit-0 warning path probed with a detached-HEAD fixture: warning printed, guard ok, step proceeds.
- G6 deliberately does not symlink repo-guard beside the link (matches the real `~/.local/bin` layout where it doesn't exist); the brief's parenthetical form would pass on pre-fix code, so the stricter form was kept.

**Left open / incident**
- An external sync reset this worktree to `main` at 11:25:04 (I ran no git state commands), destroying the uncommitted fix4b edits plus untracked `repo-guard`, `test-repo-guard.sh` and `docs/logs/REPO-001.md`. All were restored byte-identical (md5-verified) from the committed branch `repo-001-repo-guard` checked out at `/home/ubuntu/pw-repo-001`, then re-verified. That branch's merge to `main` is blocked on user approval per AGENTS.md; the other REPO-001 docs (`docs/dev/` briefs/reviews/summaries) were also lost from this worktree and remain only on that branch. The sync may wipe the uncommitted files again.
