I'll start by reading the required input files.
The step brief points to delegate (not hermes-delegate). Let me read the remaining required inputs and the guard's check interface.
Now let me inspect repo-guard's check/profile resolution to wire delegate correctly.
Let me read hermes-delegate to confirm the relationship before writing SKILL.md rule 10.
Now I'll wire the guard into `delegate`.
Now SKILL.md rule 10.
Now the four bot bullets.
Now add the guard case group to the test harness.
Tests pass. Now the required manual end-to-end proof with a real fixture.
## Files changed
- `global/bin/delegate`: added `--project`, `--profile`, `--no-guard`; resolves the profile, runs the pre-edit guard, prints `guard: ok (<project>)`, stops on non-zero with the guard message and a `blocked` task-log entry, skips with a note when no binding exists, never calls the guard for read-only steps.
- `global/bin/tests/test-delegate-fallback.sh`: added G1 to G4 with an isolated `.scratch` fixture, separate `HERMES_HOME` and `HOME`, a wrong-origin binding, and a no-binding profile.
- `global/skills/multi-model-pipeline/SKILL.md`: added standing rule 10 in full to section 6.
- `global/bots/dev.md`: one repo-binding bullet.
- `global/bots/ui.md`: one repo-binding bullet.
- `global/bots/product.md`: one repo-binding bullet, softened so framing may continue only for a `pending` slug.
- `global/bots/ux.md`: one repo-binding bullet.

## How verified
- `bash global/bin/tests/test-delegate-fallback.sh` tail:
```
| 22 | G2: --no-guard bypasses the check and runs the step | pass |
| 23 | G3: no binding file runs the step with a skip note | pass |
| 24 | G4: read-only step never invokes the guard | pass |

checks passed: 99, failed: 0
ALL CASES PASS
```
- `bash -n global/bin/delegate`: no output, `exit=0` (nothing to show in 40 lines).
- `bash global/bin/tests/test-repo-guard.sh`: `41 cases, 0 failed`.
- Diff stat:
```
 global/bin/delegate                         | 61 +++++++++++++++++++++--
 global/bin/tests/test-delegate-fallback.sh  | 76 +++++++++++++++++++++++++++++
 global/bots/dev.md                          |  1 +
 global/bots/product.md                      |  1 +
 global/bots/ui.md                           |  1 +
 global/bots/ux.md                           |  1 +
 global/skills/multi-model-pipeline/SKILL.md |  1 +
 7 files changed, 138 insertions(+), 4 deletions(-)
```
- Manual end-to-end proof in `mktemp` with a wrong-origin binding:
```
repo-guard: origin fetch URL does not match bound repo: expected https://github.com/acme/expected-repo.git, actual https://github.com/acme/wrong-origin.git
exit=3
out.md present: no
--- same command with --no-guard ---
note: repo guard bypassed (--no-guard)
▶ codex (...) → out.md
✓ codex done in 0s → out.md
exit=0
```
- Also checked a correct binding prints `guard: ok (demo)` and runs, including profile selection via `HERMES_PROFILE=proof`.
- No added em dashes; only the 7 brief-listed files are modified; `repo-guard`, `hermes-delegate`, `config.yaml`, and `docs/dev/REPO-001-*.md` untouched. No commit or push.

## Left open
- The brief's fallback "profile = basename of `$HERMES_HOME` when it is `.../profiles/<name>`" is implemented, but when `HERMES_HOME` literally points at a profile directory, `repo-guard` resolves bindings under `<HERMES_HOME>/profiles/<name>/project.yaml` (nested), so that case reports no binding. Using `HERMES_HOME` as the root plus `--profile` or `HERMES_PROFILE` works. I did not change `repo-guard` because it is explicitly out of scope.
- `indexes/tasks.json` was touched by tasklock claims and then restored to HEAD after releasing the locks, so it is not in the final diff.
