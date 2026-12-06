### Files Changed
- [soul-template.md](file:///home/ubuntu/code/worktrees/pipe-055-soul-guard-line/global/bots/soul-template.md#L11): deleted the duplicated pre-git `repo-guard check` line so only the authoritative `Repo binding` line remains.
- [test_soulgen.py](file:///home/ubuntu/code/worktrees/pipe-055-soul-guard-line/global/scripts/test_soulgen.py#L81): updated the phrase assertion from `run \`repo-guard check\`` to `enforces \`repo-guard check\``.
- [PIPE-055-fix.md](file:///home/ubuntu/code/worktrees/pipe-055-soul-guard-line/docs/dev/PIPE-055-fix.md): recorded repro, verification outputs, bad-input test, and diff stat.

### Verification
- `grep -n 'repo-guard check' global/bots/soul-template.md global/scripts/test_soulgen.py`: confirmed the duplicate line is gone and line 81 of `test_soulgen.py` asserts `enforces \`repo-guard check\``.
- `python3 global/scripts/soulgen.py --out-dir /tmp/soulgen-check --check`: exited 1 on empty `/tmp/soulgen-check` (DRIFT on 14 missing files); after generating into `/tmp/soulgen-check`, `--check` passed (14 `OK`) and `Before any git action` was absent from all rendered souls.
- `python3 -m pytest global/scripts/test_soulgen.py -q`: 9 passed in 0.07s.
- `python3 -m pytest global/scripts -q`: 62 passed, 1 failed (`TasklockDefaultStoreTest.test_nongit_fallback_creates_tasklocks_json` in `global/scripts/test_tasklock.py:275`, unrelated to soulgen).
- Bad-input case: mutating a temp copy of `soul-template.md` back to `run \`repo-guard check\`` caused `SoulgenTest.test_souls_keep_enforcement_rules` to fail with `AssertionError: 'enforces \`repo-guard check\`' not found`, while passing on the real template.
- `git diff --stat -- global/bots/soul-template.md global/scripts/test_soulgen.py`: `2 files changed, 1 insertion(+), 2 deletions(-)`.

### Left Open
- `TasklockDefaultStoreTest.test_nongit_fallback_creates_tasklocks_json` failed in the full `global/scripts` pytest run (not investigated; out of scope).
- Skipped modifying `~/.orca/bots` or `~/.hermes` and did not commit, push, or merge per constraints.
