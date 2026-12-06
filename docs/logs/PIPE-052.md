# Task log: PIPE-052

## 2026-12-06 07:31 · Antigravity (user override: "you fix it") · SKILL.md §4 ask-exception prompt & §6 #4 Opus batching + typo
- Read: `global/skills/multi-model-pipeline/SKILL.md`, `global/skills/multi-model-pipeline/references/dry-run-procedure.md`, `global/skills/multi-model-pipeline/references/maintenance.md`
- Did: edited `global/skills/multi-model-pipeline/SKILL.md` (+6/-8 lines, 3,899 words) in worktree `/Users/ivanbayu/code/.wt-pipe-052` (`dev/pipe-052-skill-cleanup` off `main` `9d1e6fb`):
  - §4 (`lines 143-155`): scoped the `[Parked ...]` prompt to §6 #11 ask exceptions (`Critical ★` or `no allowed model left`), removed the dead `Recommended:`/`1)..5)`/`Add "!"` interactive menu, and preserved all three live rules (inputs changed → rerun from start; reset time / `>30m` fallback recommendation; worker vs solo skip).
  - §5 (`line 159`): updated `"Resume uses same prompt format"` to point at the §4 ask-exception prompt format when asking.
  - §6 #4 (`line 166`): fixed `--edits` → `--edit` and appended the Opus-batching sentence inside `#4` (keeping `#5–#12` numbering intact).
- Checks: `grep -nE '^## [1-8]\.'` confirms §1–§8 intact; Standing Rules `1..12` = 12 intact; `python3 global/scripts/soulgen.py --out-dir /tmp/soulgen-pipe052 --check` 14/14 OK; `python3 -m unittest discover -s global/scripts -q` 40 tests OK.
- Decided: open PR for user merge approval (no self-merge per user override rules).
- Next: user reviews PR and says `merge` to merge to `main`.
- Status: ready for merge
