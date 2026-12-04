# AUDIT-001-FIX-PORT — final summary (pass 2 of 2)

Task: make the shell test suites pass with default TMPDIR (`/home/ubuntu/.hermes/cache/scratch`, which sits inside the `~/.hermes` git repo).

## Root causes (fixed in pass 1 by glm-flash; verified here, not re-edited)

1. `TMPDIR` inside `~/.hermes` meant `mktemp -d` fixtures were inside a git repo, so `git rev-parse`/repo discovery from fixtures picked up `~/.hermes` toplevels, breaking repo-guard cases 9 & 36 and delegate case 29. Fix: set `GIT_CEILING_DIRECTORIES` to the fixture root (`test-repo-guard.sh`, `test-delegate-newfile-guard.sh`) or the temp dir's parent (`run_gin` in `test-delegate-fallback.sh`), keeping git from discovering anything above the fixtures.
2. `date -u -r <epoch>` is BSD-only; on GNU coreutils `-r` takes a file. Fix: GNU-first dual form `date -u -d "@<epoch>" "+%Y-%m-%dT%H:%M:%SZ" 2>/dev/null || date -u -r <epoch> ...` (case 3 in `test-delegate-fallback.sh`), matching the pattern already used elsewhere in that file.

## Files changed (test files + task bookkeeping only)

- `global/bin/tests/test-repo-guard.sh` — export `GIT_CEILING_DIRECTORIES="$BASE"` after `mktemp -d` (2 lines added).
- `global/bin/tests/test-delegate-newfile-guard.sh` — same, `GIT_CEILING_DIRECTORIES="$SB"` (2 lines added).
- `global/bin/tests/test-delegate-fallback.sh` — case 3 epoch→ISO date call made GNU/BSD dual-form (1 line changed); `run_gin` sets `GIT_CEILING_DIRECTORIES="$(dirname "$gw")"` (1 line added).
- `indexes/tasks.json` — task registry/locks, managed by `tasklock.py` (exempt from triage).
- `docs/logs/AUDIT-001-FIX-PORT.md` — task log entries (append-only, exempt).
- `docs/dev/AUDIT-001-FIX-PORT-summary.md` — this file (replaces pass-1 partial).

No production code changed. No Python suites changed. `git diff --stat`:

```
 docs/dev/AUDIT-001-FIX-PORT-summary.md          | 191 +++++++++++++++++++++++
 docs/logs/AUDIT-001-FIX-PORT.md                 |  41 +++++
 global/bin/tests/test-delegate-fallback.sh      |   3 +-
 global/bin/tests/test-delegate-newfile-guard.sh |   2 +
 global/bin/tests/test-repo-guard.sh             |   2 +
 indexes/tasks.json                              |  16 ++
 6 files changed, 254 insertions(+), 1 deletion(-)
```

## Verification (pass 2, this run)

All three suites rerun from the worktree root with `TMPDIR` explicitly set to `/home/ubuntu/.hermes/cache/scratch` (confirmed: `printf '%s\n' "$TMPDIR"` → `/home/ubuntu/.hermes/cache/scratch`; `mktemp -d` under that TMPDIR → `/home/ubuntu/.hermes/cache/scratch/tmp.5hwWNLjGBy`). An earlier draft wrongly claimed the suites ran with `unset TMPDIR` resolving to the scratch dir — false: with TMPDIR unset, `mktemp -d` resolves under `/tmp` (verified: `env -u TMPDIR mktemp -d` → `/tmp/tmp.NcjWRWWhjz`). The suites were run under the scratch-dir TMPDIR, not under an unset TMPDIR.

### `bash global/bin/tests/test-repo-guard.sh` — exit 0

```
ok 1 - unbound profile exits 2 and names the bind command
ok 2 - bound clean checkout with https origin exits 0
ok 3 - git@ origin matches https binding after normalization
ok 4 - wrong origin exits 3 and shows expected and actual
ok 5 - subdirectory or enclosing repo workdir exits 5
ok 6 - duplicate clone of the same origin exits 4 and lists the sibling
ok 7 - a worktree sharing the git common dir is not a duplicate clone
ok 8 - duplicate scan ignores bound workdir and non-git dirs and honors --scan-root
ok 9 - workdir that is not a git checkout exits 3
ok 10 - bind refuses when gh cannot see the repo and writes nothing
ok 11 - bind refuses a workdir whose origin differs from the requested repo
ok 12 - bind twice refuses without --force and overwrites with --force
ok 13 - bind --pending then check exits 2 with Product framing only
ok 14 - written binding is schema_version 2 with per-slug keys and no secrets
ok 15 - check writes nothing; fixture tree hash is identical before and after
ok 16 - same branch name with different origins and second clones exits 4
ok 17 - --json output parses and carries code and duplicates
ok 18 - three slugs check each correct checkout and a crossed origin exits 3
ok 19 - three slugs with no active or cwd match exits 2 and lists all three
ok 20 - cwd inside a workdir or REPO_GUARD_PROJECT resolves the slug
ok 21 - bind adds one slug, preserves others and active unless --set-active
ok 22 - legacy schema_version 1 file checks and stays byte-identical
ok 23 - unbind removes one slug and refuses the last without --force
ok 24 - mismatched remote.origin.pushurl exits 3 and names the push URL
ok 25 - pushInsteadOf rewriting the push URL to another repo exits 3
ok 26 - bind with a token in --repo stores no userinfo and check still exits 0
ok 27 - gh stub returning a mismatched nameWithOwner makes bind exit 7 and write nothing
ok 28 - gh network failure exits 6, not 7
ok 29 - gh printing garbage JSON on exit 0 makes bind exit 6
ok 30 - URL normalization matrix all match a https binding
ok 31 - similar repo name and foreign host must not match a https binding
ok 32 - inline comments on unquoted scalars parse and check exits 0
ok 33 - binding a second slug into a 4-space file normalizes it and both check clean
ok 34 - --pending over an existing verified slug refuses without --force
ok 35 - unborn duplicate repo reports its real branch name
ok 36 - workdir two levels above the repo exits 5 as enclosing
ok 37 - all-numeric slug with numeric active resolves and checks clean
ok 38 - gh 'dial tcp: host not found' exits 6, not 7
ok 39 - bind with an @ inside the password stores no token and check exits 0
ok 40 - bind keeps git@ on an SCP repo URL and check still exits 0
ok 41 - pre-existing credentialed github_repo never leaks into check stdout or JSON
ok 42 - 4-space re-render keeps an unknown extra per-slug key
ok 43 - only HERMES_SESSION_PROFILE set resolves the session profile binding
ok 44 - same-slug --force rebind keeps an unknown key at 2-space indent
ok 45 - same-slug --force rebind keeps an unknown key at 4-space indent
ok 46 - named-profile HERMES_HOME binds and checks without double nesting
ok 47 - HERMES_HOME basename resolves the profile without --profile
ok 48 - bind with a token in an http:// repo stores no userinfo and check exits 0
ok 49 - workdir override on a different clean checkout exits 5 and names both paths
ok 50 - Orca session skips check with the delegate note
ok 51 - Orca session still fails real mismatches (exits 3, 4, 5)
ok 52 - missing bound workdir says 'bound workdir not found', not 'git is not installed'
ok 53 - workdir override on a linked worktree of the bound checkout exits 0

53 cases, 0 failed
```

(The two pass-1 failures — old cases 9 & 36, same case numbers in this numbering — now pass.)

### `bash global/bin/tests/test-delegate-fallback.sh` — exit 0

```
=== results ===
| 0 | precheck: lib honors caller KIT_HOME (isolation) | pass |
| 1 | quota, parseable reset -> note saved, next model, switch logged | pass |
| 2 | reset passed (fake clock) -> original first, note cleared, return logged | pass |
| 3 | quota, unparseable reset -> note expires in 6h | pass |
| 4 | temporary 5xx -> one retry, then next for this call, no note | pass |
| 5 | unknown error -> treated as temporary | pass |
| 7 | guard (b): ★ step, claude-opus fails -> park, no switch | pass |
| 8 | guard (c): all entries blocked -> park, non-zero exit | pass |
| 9 | no --fallback -> unchanged single-model failure | pass |
| 10 | blocked model skipped at call start | pass |
| 11 | quota, numeric offset -> UTC deadline shifted by the offset | pass |
| 12 | codex real usage-limit line -> quota, reset parsed, switch, return after faked clock | pass |
| 13 | case 12 rerun after the reset (faked clock) -> codex first, note cleared, return logged | pass |
| 14 | DELEGATE_CODEX_EXEC override -> codex alias runs via pipeline-codex | pass |
| 14b | headless_cmd exact --allowedTools per mode; keys.env not inherited by claude | pass |
| 14c | pipeline-codex on PATH is ignored without DELEGATE_CODEX_EXEC | pass |
| 15 | codex line lowercase pm (ordinal day) -> same local epoch as PM | pass |
| 16 | agy* headless_cmd passes exact model ID and plan/edit flags | pass |
| 17 | --edit rejects agy-neon (primary and fallback) and allows agy | pass |
| 18 | agy allowed on product without --redacted | pass |
| 20 | agy-med --edit succeeds and passes gemini-4-hydrogen-medium | pass |
| 21 | G1: failed guard check stops --edit before any model call | pass |
| 22 | G2: --no-guard bypasses the check and runs the step | pass |
| 23 | G3: no binding + --edit stops with exit 9, one sentence and the exact bind command | pass |
| 24 | G4: read-only step never invokes the guard | pass |
| 25 | G5: guard uses HERMES_SESSION_PROFILE when --profile and HERMES_PROFILE are unset | pass |
| 26 | G6: delegate via a symlink runs the guard next to the real file; a failing guard blocks with exit 3 | pass |
| 27 | G7: repo-guard missing next to the resolved delegate fails closed with exit 3 | pass |
| 28 | G8: --edit from a different clean checkout than the bound workdir blocks with exit 5 | pass |
| 29 | G9: no binding + read-only step outside any repo continues normally | pass |
| 30 | G10: no binding + --edit prints a copy-paste-ready bind command from the checkout origin | pass |
| 31 | G11: ambiguous binding + --edit exits 9 with a --project hint, no model | pass |
| 32 | G12: a credentialed https origin is stripped from the printed bind command | pass |
| 33 | G13: an SCP origin derives the slug from host/path, not the whole URL | pass |
| 34 | G14: a workdir containing a space is single-quoted in the printed command | pass |
| 35 | G15: ORCA_AGENT_SESSION_ID set skips the repo guard with one note line | pass |
| 36 | agy-sonnet and agy-opus headless_cmd and --edit gate | pass |
| 37 | 2-pool quota: agy-neon blocks agy but not agy-sonnet; agy-sonnet blocks agy-opus | pass |
| 38 | ★ step: agy-opus falls back to claude-opus, never drops to non-Opus | pass |
| 39 | new task id: log exists before the model runs, one header | pass |
| 40 | PIPE-028: relative 'Resets in' duration -> now + duration; absolute form still works | pass |
| 41 | critique rejects unknown --role without eval injection | pass |
| 42 | critique handles repo paths with spaces via outs array | pass |
| 43 | headless_cmd escapes single quotes in pf, out, rl | pass |
| 44 | delegate dies on trailing --out without value | pass |
| 45 | orca-kit-doctor checks $KIT_HOME/models.env | pass |
| 46 | critique dies on trailing --role without value | pass |

checks passed: 188, failed: 0
ALL CASES PASS
```

(Pass-1 failure — case 29, G9 read-only step outside any repo — now passes.)

### `bash global/bin/tests/test-delegate-newfile-guard.sh` — exit 0

```
| A | ds-flash edits a tracked file -> revert, non-zero exit, policy line | pass |
| B | ds-flash creates a new file -> exit 0, file survives | pass |
| C | ds-flash edits a tracked file with --allow-existing -> edit stands | pass |
| D | ds-flash exits non-zero after staged edit -> reverted from HEAD, --out removed | pass |
| E | ds-flash exits 0 after staged edit -> restored from HEAD, --out removed | pass |
| F | ds-flash stages rename -> fails with policy error, files untouched | pass |
| G | ds-flash --fallback policy failure with no fallback left -> parked, --out removed | pass |
| H | nf_revert fails -> step fails and reports revert failure | pass |

checks passed: 28, failed: 0
ALL CASES PASS
```

## Date portability statement

All epoch→ISO conversions in the changed suites use the dual form, e.g. `test-delegate-fallback.sh:123` (the line changed in this task):

```sh
date -u -d "@$((NOW + 21600))" "+%Y-%m-%dT%H:%M:%SZ" 2>/dev/null \
  || date -u -r "$((NOW + 21600))" "+%Y-%m-%dT%H:%M:%SZ"
```

- GNU date (Linux): `-d "@<epoch>"` is the epoch-conversion form; `-r` there means "reference file" and fails, which is why GNU is tried first. Verified live on this machine (GNU coreutils 9.4): `date -u -d "@1800021600" "+%Y-%m-%dT%H:%M:%SZ"` → `2027-01-15T14:00:00Z`.
- BSD date (macOS): `-r <epoch>` converts seconds-since-epoch to a time; BSD `-d` does not accept `@<epoch>` date strings and would fail, falling through to `-r` via the `||`. Not executed on macOS in this run (Linux environment) — correctness there rests on the documented BSD `-r <seconds>` semantics, same pattern as the pre-existing dual-form calls at lines 84, 202, 213–214, 275 of the same file.
- String→epoch conversions (`date -u -d "YYYY-MM-DD HH:MM:SS" "+%s" || date -u -j -f "%Y-%m-%d %H:%M:%S" ...`) already used the GNU→BSD dual form before this task.

## Cleanup

Pass 1's untracked test artifacts under `~/.hermes` were cleaned in pass 1. This pass additionally removed the empty stray scratch file `docs/dev/AUDIT-001-FIX-PORT-summary-v2.md` (0 bytes); it was left by the continuation run (the second delegated run, whose delegate result reported "no output"), not by pass 1.

## Left open

- BSD branch of the date fallbacks not executed on macOS (no macOS host in this environment).
- Not committed: work stays uncommitted on `hermes/work-audit-001-fix-port` for user review, per pipeline rules.
