# REPO-001 — review round 5 (policy commit 81573b7)

## Scope

- Repo: `/home/ubuntu/wt-repo-001` (worktree; live checkout not read).
- Branch `ivanbayuf/feat-repo-001-repo-guard`, HEAD verified = **81573b7** ("[REPO-001] No binding never blocks; repo work without one waits"), up to date with `origin`.
- Diff reviewed: `git diff b464501..81573b7` — 10 files (delegate, delegate-fallback tests, 4 bot files, SKILL.md, brief, fix5-summary, task log). `global/bin/repo-guard` is **not in the diff** — unchanged, as required.
- Tree state: not clean. `docs/logs/REPO-001.md` has an unstaged modification (the round-4 review log entry appended; trailing newline restored) and `docs/dev/REPO-001-review4.md` is untracked. Both are round-4 leftovers, not content of 81573b7; nothing else is dirty.

## Answers to the brief's questions (findings follow)

**1. Exit 9 wiring — correct.** The guard block (delegate:227-239) branches on `guard_st -eq 2` alone; every guard exit-2 shape reaches it:
- missing/empty binding → `no binding for profile '<p>'; run: repo-guard bind ...` (repo-guard:689-692, 704-708)
- pending → `project '<s>' is pending: Product framing only...` (repo-guard:726-735)
- not verified → `project '<s>' is not verified (status <y>); run: ...` (repo-guard:736-743)
- unknown `--project`/`REPO_GUARD_PROJECT` slug → `unknown project '<s>'` (ResolveError → EXIT_NO_BINDING, repo-guard:56-58)
- ambiguous → `ambiguous project, pass --project <slug>` (repo-guard:568, 571)

Nothing besides literal exit 2 falls into the branch: a guard crash (exit 1), a missing interpreter (127), or any other non-zero code goes to the `else` branch — guard text printed verbatim, `blocked` log row, guard's exit code passed through (delegate:240-245); missing/non-executable guard fails closed at exit 3 before the check runs (delegate:208-216). A crash is never dressed up as "waiting for a binding".

**2. Generated bind command — works for https origins, two defects (see findings 1-3).** `cmd_bind` accepts `--profile/--project/--repo/--workdir` in any order with those exact names (repo-guard:1204-1240). The derived slug passes `SLUG_RE` (`^[a-z0-9][a-z0-9._-]*$`, repo-guard:30) for https origins (G10: `Needs-Bind.git` → `needs-bind`, verified green). Ports and trailing slashes survive (`normalize_remote` strips them, repo-guard:297-337). But an origin with userinfo is printed **raw** (token leak), and an SCP-style origin (`git@github.com:acme/app.git`) derives the slug `git-github.com-acme-app`, which `SLUG_RE` accepts — bind would silently create a garbage project name.

**3. No model, no mutation on exit 2 — essentially proven, two nits.** The guard block exits 9 (delegate:239) before any fallback queue, `attempt_run`, `dispose_failed`, or `.partial` logic exists in the flow; `calls_of` is empty in G3/G10/G11. The `--out` **file** is neither created nor truncated before the guard (creation happens only in `attempt_run`/`dispose_failed`; the pre-existing-out rename note at delegate:109-115 writes nothing). But two side effects do happen before the guard block: `mkdir -p "$(dirname "$outabs")"` (delegate:83) creates the output **directory**, and the prompt file is written into `$KIT_HOME/prompts` (delegate:123-133). The task-log entry ("not started: needs binding", status blocked) is written on exit 9 by design (delegate:236-238) and G3 asserts it. So the fix5-summary's "no file touched" (docs/dev/REPO-001-fix5-summary.md) is slightly overstated.

**4. Mismatch pass-through intact.** Exit 3/4/5 → guard text verbatim (delegate:241), `blocked` log row (242-244), guard's code returned (245) — confirmed green by G1 (3), G8 (5), G5/G6. Read-only path: the entire guard block is inside `if [ "$mode" = edit ]` (delegate:189); no `repo-guard` reference anywhere in the read path. G4 and the new G9 (outside any repo) both green with `ck_no "no guard output"`.

**5. Ambiguity strings match.** The guard emits exactly `ambiguous project, pass --project <slug>` (repo-guard:568, 571; rendered as `repo-guard: ambiguous project, pass --project <slug>` by `emit_check`, repo-guard:890-894, plus `available: <slug> -> <repo>` rows). Delegate matches on `*ambiguous*` (delegate:177) and prints the `--project` hint sentence (178-179). G11 green. The slug-extraction sed (delegate:170) does not misfire on this line (no `project '<x>'` pattern with quotes).

**6. Tests non-vacuous — see the per-case section below.** Both suites pass.

**7. Regression sweep — clean.** `repo-guard` has no hunk in the diff. In `delegate`, the round-3/fix4b work is intact and untouched: `readlink -f` resolution (delegate:190-191), fail-closed missing guard → exit 3 (208-216), `HERMES_SESSION_PROFILE` in the profile tuple (196-198), `--workdir "$root"` on both check invocations (218, 220), exit-0 warning passthrough (222-224). Test cases 45-48 and G6-G8 pass in the runs below. The only lines removed from delegate are the `no_bind_out` computation and the old "repo guard skipped (no binding…)" note — the intended replacement.

**8. Doc/behaviour drift.** The four bot files (dev.md:8, ui.md:8, product.md:7, ux.md:7), SKILL.md rule 10 (SKILL.md:162), the brief's new policy section and the fix5-summary all state the two-outcome policy correctly; no place still calls a missing binding an "error" or says it "blocks" non-repo work; the delegate exit-code list in `usage` includes 9 (delegate:39) and the brief maps 2 → 9. Two wording drifts flagged below (findings 5, 4). SKILL.md still says "`hermes-delegate` enforces" — accurate, since `hermes-delegate` is `exec "$DIR/delegate"` (hermes-delegate:18).

**9. Nothing lost in the merge.** Every hunk in `git diff b464501..81573b7` is additive or an intended replacement (verified hunk by hunk: header comments, usage line, `needs_bind_text` insertion, guard-block rewrite, G3 rewrite, `run_gin` helper, G9/G10/G11 additions, `--no-guard` on cases 17/20, doc rewrites, one task-log entry). No guard, warning, or log line that existed at b464501 was dropped. The brief's rewrite replaces the old first-session questionnaire wording with the new flow — intended per the policy.

## Findings

**BLOCKER**

1. **Raw origin URL (with userinfo/token) printed by `needs_bind_text`.** `global/bin/delegate:167` fetches `git remote get-url origin` raw and `delegate:183-184` prints it verbatim as `--repo <url>` on stdout. Reproduced probe: an origin of `https://ghp_secrettoken123@github.com/acme/leak-test.git` with no binding prints `Run: repo-guard bind --profile default --project leak-test --repo https://ghp_secrettoken123@github.com/acme/leak-test.git --workdir ...` — the token reaches the terminal and any bot transcript that captures delegate stdout. This defeats the redaction invariant that fix2/round 3 established for repo-guard ("no known print path emits a raw stored github_repo"; every guard output passes `redact_url`, repo-guard:341-357, and `strip_userinfo` on bind, repo-guard:1289). Storage is still safe (`bind` strips userinfo, repo-guard:1289), but the invariant is broken on delegate's new print path. Fix: apply the same `strip_userinfo` semantics (keep plain `git@` SCP URLs per the fix2 decision) to `nb_repo` before printing.

**NON-BLOCKING**

2. **SCP-style origins produce a garbage-but-valid slug.** `delegate:172` derives the slug from the raw URL with `s|.*/||`, which is a no-op for `git@github.com:acme/app.git`, yielding `git-github.com-acme-app`. That passes `SLUG_RE` (repo-guard:30), so the copy-paste command would bind a nonsense project name silently. Fix alongside finding 1: split on the last `:` or `/` and strip `.git` (the `normalize_remote` logic, repo-guard:297-337) instead of the last `/` only.
3. **Printed command is unquoted** (`delegate:183-184`): a workdir path containing a space yields a copy-paste command that breaks. Quote the values in the printed line.
4. **"No file touched" is overstated** in the delegate header (delegate:159, "no file touched") and fix5-summary: on exit 9 the `--out` directory is `mkdir -p`'d (delegate:83), the prompt file is written into `$KIT_HOME/prompts` (delegate:123-133) before the guard block, and the task-log entry is appended (delegate:236-238, by design and per the brief). Suggest wording like "no model ran; only the task log was written".
5. **Doc drift in the brief's placeholder promise.** `docs/dev/REPO-001-brief.md:147` says "`<url>` and `<slug>` stay as placeholders and the bot says so in the same sentence" — delegate prints no such explanation (delegate:174-185). Also the brief's first-session example sentence ("…so I cannot edit files, commit or push") differs from delegate's actual sentence ("…so this edit step did not run", delegate:182), while SKILL.md:162 says hermes-delegate shows "the same one-sentence message". Align the three wordings or mark them as bot-path vs delegate-path.
6. **Slug extraction is coupled to guard prose.** `delegate:170` pulls the slug from the guard's human message (`project '<s>'` pattern). A future wording change in repo-guard would silently degrade to the origin-derived slug. Acceptable while repo-guard is frozen; worth a comment or a pinned test.

## Test runs (executed in this worktree at 81573b7)

- `bash global/bin/tests/test-repo-guard.sh` → exit 0. Summary line: `48 cases, 0 failed`. Cases 1-48 all `ok`, including 45-48 (round-3 fixes).
- `bash global/bin/tests/test-delegate-fallback.sh` → exit 0. Summary lines: `checks passed: 140, failed: 0` and `ALL CASES PASS`. 32 cases (0-31), including rewritten G3 (case 23), new G9 (29), G10 (30), G11 (31), and G6-G8 (26-28).
- Non-vacuity probe (scratch copy of the b464501 tree with the current test script, then deleted): G3, G10, G11 fail against the pre-policy delegate; G9 passes. One pre-existing cosmetic line in case 3's output (`date: 1800021600: No such file or directory`) appears in both trees and all its checks pass — not from this diff.

## Would each new test fail on b464501?

- **G3 (case 23, rewritten)** — **Yes, fails on b464501**: got exit 0, stub ran (`codex`), answer file present, no bind sentence. Genuinely new behaviour.
- **G9 (case 29)** — **No, passes on b464501**: the read-only path was already guard-free before this commit. It is a regression guard for the new policy, not new behaviour (fix5-summary's "proven by a new test" slightly overstates its novelty).
- **G10 (case 30)** — **Yes, fails on b464501**: exit 0, stub ran, no bind command printed. Genuinely new.
- **G11 (case 31)** — **Yes, fails on b464501**: exit **2** there (the old code fell to the mismatch `else` because the ambiguous output lacks `no binding for profile '<p>'`), i.e. ambiguous bindings used to hard-fail as mismatches. Genuinely new behaviour, and it documents the intended change.
- **Cases 17 and 20 (`--no-guard` added)** — the assertions would pass on b464501 too; `--no-guard` is a fixture accommodation (without it these alias-gating tests would now exit 9 in the no-binding fixture). They test alias gating, not the guard.

## Verdict: **CHANGES REQUIRED**

1. **Required (finding 1):** in `needs_bind_text` (global/bin/delegate:163-187), strip credential userinfo from `nb_repo` before printing (keep plain `git@` SCP URLs, matching `strip_userinfo`'s rule), so a credentialed origin never leaks a token into the printed bind command. Add a test asserting the printed command contains no userinfo for a credentialed https origin.
2. **Required with 1 (finding 2):** derive the fallback slug from the URL's host/path (split on the last `:` or `/`, strip `.git`) so SCP origins don't yield a valid-but-garbage slug like `git-github.com-acme-app`.
3. **Recommended (finding 3):** quote the values in the printed `repo-guard bind` line.
4. **Recommended (findings 4-5):** reword "no file touched" in the delegate header/fix5-summary, and align the brief's placeholder sentence and first-session wording with what delegate actually prints.

Everything else in 81573b7 does what the policy claims: exit 2 never runs a model and never blocks, 3/4/5 pass through unchanged, read-only steps are guard-free, docs match behaviour, repo-guard is untouched, and the approved rounds 1-4 work shows no regression in the diff or the test runs.
