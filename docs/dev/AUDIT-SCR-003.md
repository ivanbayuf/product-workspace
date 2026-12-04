Locks list is empty. Now let me check souls.json targets (worktree risk) and run the required commands.
All required commands are run. Now let me prove the suspected bugs with read-only/temp-dir commands.
# AUDIT-SCR-003 — Audit report: `global/scripts/` + `pipeline-log.py` (read-only)

Scope: `soulgen.py`, `todo.py`, `tasklock.py`, `test_soulgen.py`, `test_tasklock.py`, `test_tasklock_independent.py`, `test_todo.py`, `pipeline-log.py`, `test_pipeline_log.py`, `indexes/tasks.json`. Branch `dev/audit-001` (linked worktree). No files edited; proofs ran in temp dirs.

## Test runs (as required)

- `python3 -m unittest discover -s global/scripts -p "test_*.py" -q` → `Ran 26 tests in 0.506s` / `OK` (exit 0).
- `python3 -m unittest discover -s global/skills/multi-model-pipeline -p "test_*.py" -q` → `Ran 0 tests in 0.000s` / `OK` — discover finds nothing because these tests are pytest-based. Via pytest: `23 passed in 2.79s` (`test_pipeline_log.py` + `test_todo.py`).
- `python3 global/scripts/tasklock.py status` → `Tasks (36)` … `Locks (0): (none)`, exit 0.

## indexes/tasks.json — expired locks on done tasks

Clean. `"locks": []` (indexes/tasks.json:672); every task's locks were released on `done`. No action needed.

## Findings (ranked)

### High

**H1 — soulgen.py can overwrite live bot SOULs from a worktree.** `soulgen.py:82` (`Path(entry["target"]).expanduser()`), write at `soulgen.py:123-124`. Without `--out-dir` and without `--check`, running `python3 global/scripts/soulgen.py` renders the *current checkout's* template/manifest and writes straight to live files (`~/.orca/bots/*/SOUL.md`, `~/.hermes/SOUL.md`, …), bypassing the worktree/approval flow. Verified read-only: in this worktree, `soulgen.ROOT` = the worktree path and `resolve_targets(manifest, 'orca', None)` yields `~/.orca/bots/product/SOUL.md`, `~/.orca/bots/ux/SOUL.md`. Worktree content (possibly unapproved) silently replaces live bot config. No write performed during this audit.
Proof: `python3 -c "import sys;sys.path.insert(0,'global/scripts');import soulgen,json;print(soulgen.ROOT);[print(d) for _,d in soulgen.resolve_targets(json.loads(soulgen.MANIFEST_PATH.read_text()),'orca',None)]"`
Smallest fix: in `main()`, when writing (not `--check`) and `--out-dir` is None, refuse if this is a linked worktree (`git rev-parse --git-dir` ≠ `--git-common-dir`), or require an explicit `--yes`.

### Medium

**M1 — todo.py `sync_todos` leaves the repo mid-rebase on conflict.** `todo.py:906` (`_run_git(root, ["pull", "--rebase", "origin", "main"])`, check=True default). On an Orca/Hermes push race with a todos.md conflict, the user gets a raw traceback and the clone is left in an in-progress rebase. Proven in a temp sandbox:
```
subprocess.CalledProcessError: Command '['git', '-C', '.../c2', 'pull', '--rebase', 'origin', 'main']' returned non-zero exit status 1.
--- c2 git status after --- interactive rebase in progress; onto 6da7040
```
Smallest fix: run that pull with `check=False`; on failure print a clean error (optionally `git rebase --abort`) instead of crashing.

**M2 — pipeline-log.py raw tracebacks on malformed user JSON.** `--inputs` (`parse_inputs`, pipeline-log.py:177-186), `--outputs` (pipeline-log.py:219-220, 225-226), `--set-state` (pipeline-log.py:209). Keys are validated cleanly (exit 2), but values are not: `--inputs 'not json'` → `JSONDecodeError`; `--outputs '[{}]'` → `KeyError: 'file'`. No writes occur before the crash (state stays clean), but agents hitting this get tracebacks instead of a usable error. Fix: wrap each parse in try/except → print + `sys.exit(2)`.

**M3 — tasklock.py crashes on hand-edited registry timestamps.** `tasklock.py:137` (`unexpired`). `load()` (`tasklock.py:106-109`) checks lock fields exist but never validates `expires`. A naive or malformed timestamp (the registry is hand-editable by design) crashes `status` and `claim` with a traceback. Proven: registry with `"expires": "2026-12-01T00:00:00"` (no offset) →
```
TypeError: can't compare offset-naive and offset-aware datetimes  (tasklock.py:137, in unexpired)
```
Fix: in `load()`, treat an unparseable/naive `expires` as an error message (or expired) — a few lines.

**M4 — pipeline-log.py `next_run_id` crashes on a corrupt runs.jsonl line.** pipeline-log.py:143 (`json.loads(ln)`) — one truncated line kills every append/park with `JSONDecodeError: Unterminated string`, contradicting the script's own "corrupt file treated as absent" policy used for state.json (pipeline-log.py:118-119, 148, 231). Fix: try/except around the per-line parse, skip bad lines.

**M5 — pipeline-log.py accepts duplicate explicit `--run-id`.** pipeline-log.py:208, 325. No uniqueness check anywhere: two `append-run --run-id r-0001` calls produced 2 identical-id lines in runs.jsonl, and the same id silently overwrites `parked/<id>.json`. `next_run_id()` (pipeline-log.py:144-151) even documents that ids must be unique across runs.jsonl + state.json, but explicit ids bypass it. Fix: reject a run_id already present in runs.jsonl.

### Low

**L1 — tasklock.py leaves a stray `.lock` file when the registry is missing.** `tasklock.py:128-130` opens `path + ".lock"` before `load()` validates the registry. Proven: `claim` against a nonexistent registry exits cleanly but leaves `nope.json.lock` behind. Fix: check the registry exists first.

**L2 — todo.py `write_todos` silently drops non-item content.** `todo.py:209-223` rewrites the file from parsed items only; any hand-added preamble/notes line under `## Open`/`## Done` (and `- [ ] #N` lines with no text, rejected by `ITEM_RE` at `todo.py:29`) is destroyed on the next `add`/`done`/`digest --sync`. Acceptable while the file stays bot-managed (`global/bots/todo.md`); note it as a known limit.

**L3 — pipeline-log.py `cmd_park` writes the parked file before the runs.jsonl line.** pipeline-log.py:345-352 contradicts the module rule "runs.jsonl line FIRST" (pipeline-log.py:10). Cosmetic; a crash between the two leaves a parked file with no run line.

## Not reported (per instructions)

No `--sync`/hook recommendations (user decided against). `global/bin/`, rules/docs, and the unreadable-input cases: none encountered — all inputs opened and read.

## Smallest-fix summary

One new guard in `soulgen.py` (H1, ~3 lines), one `check=False` in `todo.py` (M1), three try/except wrappers (M2, M4), one validation block in `tasklock.load()` (M3), one duplicate-id check (M5). L1–L3 optional. M1 and H1 are the only findings that touch user-visible state outside the repo.
