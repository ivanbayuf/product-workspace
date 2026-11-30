# Task log: PIPE-027

## 2026-11-30 · dev · claude-opus-5-5 · SKILL.md: Antigravity Claude primary, Claude Pro fallback, Opus only on ★
- Read: global/skills/multi-model-pipeline/SKILL.md §1, §3, Standing Rule 4, Path B
- Did: non-★ fallbacks `claude → claude-opus` became `claude` (Product #5, UX #3, UI #2/#3/#5). Path B ★ steps (Product #5, UI #3, UI #6) became `agy-opus → claude-opus → ask user` (they used to drop to `claude`). UX Path B #6 now runs `agy-sonnet` first, with `claude` as the fallback.
- Found: claude-opus was listed as a fallback on 5 non-★ steps, against Standing Rule 4. On 3 Path B ★ steps the fallback was `claude`, which breaks the §4 "never below Opus" guard.
- Decided: Ivan, 2026-11-30: "agy claude is primary, claude is fallback".
- Next: Ivan reviews and merges. Sync ~/.orca/bots/{ui,dev}/AGENTS.md separately (they are out of date).
- Status: done (test-delegate-fallback.sh: all pass)

## 2026-11-30 · dev · claude-opus-5-5 · sync live Orca bots with global/bots
- Read: global/bots/{product,ux,ui,dev}.md, ~/.orca/bots/*/SOUL.md
- Did: global/bots/*.md is now the complete bot text. It took over the live-only sections (reply header, Language, Never), and the "Never" line now points to SKILL.md §8 instead of keeping its own model list. UX/UI "Fallbacks" now says park-and-ask by default, auto-fallback only with --fallback, and bug fixes follow §8. Product's delegate line now includes --star/--redacted. Copied each file to ~/.orca/bots/<role>/SOUL.md; the old copies are in ~/.orca/bots/backups-PIPE-027/.
- Found: the live SOULs still had Medium `--fallback "agy"`, ★ → claude-opus, tokens → claude, and agy listed as a free model; the repo copies did not have the reply-header/Language/Never sections.
- Decided: Ivan asked for the bot update, 2026-11-30.
- Next: open each bot in a new Orca session (old sessions keep the old prompt). From now on, change bots in global/bots/ and copy them to SOUL.md.
- Status: done (no stale routing strings left in ~/.orca/bots/*)

## 2026-11-30 · dev · claude-opus-5-5 · swarm cap 2 everywhere
- Read: global/config/models.env, Hermes report (delegation.max_concurrent_children: 2)
- Did: SWARM_MAX_WORKERS 3 → 2, so swarms run only the base pair on every runtime and the optional third worker never runs.
- Found: Orca allowed 3 workers, but Hermes runs at most 2 at once, so the two pipelines differed.
- Decided: Ivan, 2026-11-30: "just simple, maximum 2".
- Next: Hermes sets SWARM_MAX_WORKERS="2" in its own models.env. On Orca it applies once this is merged to main (~/.config/orca-kit/models.env links to the main checkout).
- Status: done
