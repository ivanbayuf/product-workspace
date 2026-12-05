# PIPE-048 step 3 review: trimmed rule files

Result: 101/101 items present with the same meaning. No [BLOCKING] items.

I read both original files, both new files, the checklist and `docs/dev/PIPE-048-trim2.md`. I edited nothing.

## Special checks

1. **Orchestrator scope line.** It is byte-identical to the original.
   - I extracted the line from both files with `grep -h "Orchestrator scope:" | sha256sum`.
   - Both gave `0f4a1a7f9efc2e90fac11827012b4f7c1aff8d9b86b06abf076eeaa5afae1d4a`, which matches the expected hash.
   - The new file has exactly one such line (`global/standards/app-AGENTS.md:37`, the original was line 44). It sits under step 4 with the same 3-space indent.
   - `soulgen.extract_canon_scope_line` (`global/scripts/soulgen.py:24`) takes a line after `lstrip()` that starts with the marker, and requires exactly 1 match. The new file has 1, so extraction still works.

2. **AGENTS.md `## Rules`.** Numbering is exactly 1–12. Rule 12 (`AGENTS.md:45`) is word-for-word identical to the original: "A chat started directly by the user (an Orca chat with no role bot, or any Hermes bot) is the orchestrator; only a step handed over by `delegate` is a worker."

3. **Structural rules.** All still exist with the same meaning:
   - **Merge one-step rule in `AGENTS.md:15`.** The order is unchanged: `gh pr merge` → `git pull --ff-only` in `~/code/product-workspace` → soulgen orca + `--check` only if `souls.json` or `app-AGENTS.md` changed → Hermes regenerates itself → append closing entry (`Status: done`) and push.
   - **Merge one-step rule in `app-AGENTS.md:43`.** It keeps commit → push → merge PR → pull the local default branch → closing entry (`Status: done`), in one step with no questions. "The user never needs to say commit/push" is kept.
   - **To-Do Bot exception.** It is at `AGENTS.md:16`.
   - **User-started chat bullet.** It is at `app-AGENTS.md:36` and `AGENTS.md:45`.
   - **Notion rules.** Every tree page name, the phase summary, traceability, Project Template, the `## Log` entry and the `Related pages:` line are present (`app-AGENTS.md:11-23`).
   - **Branches.** `main`, `hermes/work`, `muse/<topic>` and `claude/<topic>` are present, with the same conditions.
   - **Checkout and worktrees.** The heading is kept at `AGENTS.md:21`, with all 3 rules and the symlink reason.
   - **Delegate/critique details in `app-AGENTS.md:33-35`.**
     - Foreground, and read output only after the ✓/✗ line.
     - `~/.local/bin/delegate` fallback.
     - One `--in` per file.
     - With `--edit`, `--out` is only a short summary and never points at a file you want to keep.
     - The SKILL.md §4 pointer and `delegate --fallback` are kept too.

4. **Inbound references.**
   - Checked with grep: `dad-joke-battle`, `heartbreak-recovery` and `portfolio-rebuild` `AGENTS.md` all still point to `~/code/product-workspace/global/standards/app-AGENTS.md`, and the path is unchanged.
   - `AGENTS.md:28` and `AGENTS.md:43` cite "Checkout and worktrees" and "Changing product-workspace". Both headings exist (lines 21 and 25).
   - Rule 2, Rule 8, the merge rule and the Layout bullets still cite `global/standards/app-AGENTS.md`.
   - `soulgen` extraction is covered in check 1.

5. **Word counts (`wc -w`).**
   - `global/standards/app-AGENTS.md`: 1238 (original 1410).
   - `AGENTS.md`: 705 (original 816).

6. **Trim worker's verification (`docs/dev/PIPE-048-trim2.md`).**
   - **Not re-run by me.** The bash tool blocked my pytest and `soulgen` runs, which were compound commands. These are the trim worker's pasted outputs, not my results.
   - **Hermes render:** exit 0, 8 SOULs written. This is clean.
   - **`pytest global/scripts -q`:** 61 passed, 1 failed. The failure is `TasklockDefaultStoreTest.test_nongit_fallback_creates_tasklocks_json` (`test_tasklock.py:275`).
     - The worker calls it pre-existing, identical to the Loop-1 baseline.
     - It is a `tasklock` test, and only two `.md` files changed, so a new cause is unlikely.
     - I did not run it on untouched HEAD, so "pre-existing" rests on the worker's claim and that reasoning.
   - **`soulgen --platform orca --check`:** exit 1 with DRIFT on `/home/ubuntu/.orca/bots/*/SOUL.md`.
     - This is a VPS environment difference: the live Orca bot files don't match the repo.
     - The worker says it is the identical baseline. I did not verify that against HEAD.
     - Rendering fine for hermes and extracting the single scope line suggest the trim added no new drift.
   - **Bad-input cases:** `extract_canon_scope_line(/dev/null)` raised `ValueError ... found 0`. `--platform invalid` exited 2 with an argparse error. Both behave as expected.
   - **New failures:** none reported.

## Item-by-item (PRESENT = present, same meaning)

`AGENTS.md` is "NEW-AG", `app-AGENTS.md` is "NEW-APP". Line numbers are in the new files.

| # | New-file pointer | Status |
|---|---|---|
| 1 | AG Rules l.34 "Git is canonical for documentation, decisions, and change history" | PRESENT |
| 2 | l.35 user alone approves stages, `main` merges, releases; app-AGENTS pointer; "No agent approves anything" | PRESENT |
| 3 | l.36 | PRESENT |
| 4 | l.37 "a step isn't done until logged" | PRESENT |
| 5 | l.38 tasklock claim command, release, all 3 sub-bullets (untracked file/same host/no `tasks.json` change; Git merge detection + log; clone-local vs synced source for `todo.py`) | PRESENT |
| 6 | l.39 | PRESENT |
| 7 | l.40 same paid-model list and "Every pipeline model is paid…" | PRESENT |
| 8 | l.41 | PRESENT |
| 9 | l.42 `todo.md`, `todo.py`, digest verbatim, Orca/Hermes match | PRESENT |
| 10 | l.43 SKILL.md #9 & #11, §8, `ds-flash`, product-workspace changes; the "above" is dropped | PRESENT |
| 11 | l.44 `replies.md`, 1–2 line confirmations | PRESENT |
| 12 | l.45 identical | PRESENT |
| 13 | l.3 Orca/Hermes, Product → UX → UI → Dev, Muse/Claude Code | PRESENT |
| 14 | l.3 `README.md` | PRESENT |
| 15 | l.7 `global/` | PRESENT |
| 16 | l.7 `bots/` | PRESENT |
| 17 | l.7 `standards/` | PRESENT |
| 18 | l.7 `scripts/` | PRESENT |
| 19 | l.7 `skills/…/SKILL.md` | PRESENT |
| 20 | l.7 `process/` with all 5 docs | PRESENT |
| 21 | l.8 and sub-bullets | PRESENT |
| 22 | l.9 | PRESENT |
| 23 | l.10 | PRESENT |
| 24 | l.14 | PRESENT |
| 25 | l.15, all steps, same order and condition | PRESENT |
| 26 | l.16 | PRESENT |
| 27 | l.17 | PRESENT |
| 28 | l.18 | PRESENT |
| 29 | l.19 | PRESENT |
| 30 | l.23 | PRESENT |
| 31 | l.23 | PRESENT |
| 32 | l.23 with the reason | PRESENT |
| 33 | l.27 | PRESENT |
| 34 | l.28 and both verify conditions | PRESENT |
| 35 | l.29 | PRESENT |
| 36 | l.30 all 3 exemptions, including never hand-editing `state.json`, `runs.jsonl` or review diffs | PRESENT |
| 37 | APP l.1, l.3 | PRESENT |
| 38 | l.5 | PRESENT |
| 39 | l.6 | PRESENT |
| 40 | l.3 | PRESENT |
| 41 | l.9 Product line | PRESENT |
| 42 | l.9 UX line | PRESENT |
| 43 | l.9 UI line | PRESENT |
| 44 | l.9 Dev line, including Part B | PRESENT |
| 45 | l.9 "Write only in your area" | PRESENT |
| 46 | l.9 | PRESENT |
| 47 | l.9 | PRESENT |
| 48 | l.12 | PRESENT |
| 49 | l.12 | PRESENT |
| 50 | l.13 | PRESENT |
| 51 | l.14 with both dbs and the expert-interviews note | PRESENT |
| 52 | l.15 | PRESENT |
| 53 | l.16 | PRESENT |
| 54 | l.17 | PRESENT |
| 55 | l.18 | PRESENT |
| 56 | l.20 | PRESENT |
| 57 | l.20 | PRESENT |
| 58 | l.20 | PRESENT |
| 59 | l.21 | PRESENT |
| 60 | l.20 "state what they own" | PRESENT |
| 61 | l.22 | PRESENT |
| 62 | l.22 | PRESENT |
| 63 | l.23 | PRESENT |
| 64 | l.23 | PRESENT |
| 65 | l.26 | PRESENT |
| 66 | l.27. It drops "the project's" before `docs/ux-product`; the branch name is unchanged and the meaning is the same. | PRESENT |
| 67 | l.27 | PRESENT |
| 68 | l.28 | PRESENT |
| 69 | l.29 | PRESENT |
| 70 | l.29 | PRESENT |
| 71 | l.30 | PRESENT |
| 72 | l.31 | PRESENT |
| 73 | l.32 | PRESENT |
| 74 | l.33 | PRESENT |
| 75 | l.33 | PRESENT |
| 76 | l.33 | PRESENT |
| 77 | l.34 | PRESENT |
| 78 | l.34 | PRESENT |
| 79 | l.34 | PRESENT |
| 80 | l.34 | PRESENT |
| 81 | l.35 | PRESENT |
| 82 | l.36 | PRESENT |
| 83 | l.37, sha256 matches | PRESENT |
| 84 | l.38 | PRESENT |
| 85 | l.39 | PRESENT |
| 86 | l.42 | PRESENT |
| 87 | l.43 | PRESENT |
| 88 | l.44 | PRESENT |
| 89 | l.45 (Notion route, token file, writer key, log entry, structure preserved, Project Template, sync/flag, `docs/` + log, commit and push in the same turn, loud stop) | PRESENT |
| 90 | l.45 | PRESENT |
| 91 | l.46. "Instruction" became "command"; the same three commands are listed. | PRESENT |
| 92 | l.47 | PRESENT |
| 93 | l.48 | PRESENT |
| 94 | l.49 | PRESENT |
| 95 | l.50 | PRESENT |
| 96 | l.51 | PRESENT |
| 97 | l.54 | PRESENT |
| 98 | l.55 | PRESENT |
| 99 | l.56 | PRESENT |
| 100 | l.57 | PRESENT |
| 101 | l.58 | PRESENT |

## Count

101/101 items present with same meaning.

## [BLOCKING] items

None.

Items 66 and 91 have tiny wording differences (the dropped "the project's", "instruction" → "command"). I judged both as unchanged meaning, so they are not blocking.

VERDICT: pass
