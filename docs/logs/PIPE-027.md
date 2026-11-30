# Task log: PIPE-027

## 2026-11-30 · dev · claude-opus-5-5 · SKILL.md: Antigravity Claude primary, Claude Pro fallback, Opus only on ★
- Read: global/skills/multi-model-pipeline/SKILL.md §1, §3, Standing Rule 4, Path B
- Did: non-★ fallbacks `claude → claude-opus` became `claude` (Product #5, UX #3, UI #2/#3/#5). Path B ★ steps (Product #5, UI #3, UI #6) became `agy-opus → claude-opus → ask user` (they used to drop to `claude`). UX Path B #6 now runs `agy-sonnet` first, with `claude` as the fallback.
- Found: claude-opus was listed as a fallback on 5 non-★ steps, against Standing Rule 4. On 3 Path B ★ steps the fallback was `claude`, which breaks the §4 "never below Opus" guard.
- Decided: Ivan, 2026-11-30: "agy claude is primary, claude is fallback".
- Next: Ivan reviews and merges. Sync ~/.orca/bots/{ui,dev}/AGENTS.md separately (they are out of date).
- Status: done (test-delegate-fallback.sh: all pass)
