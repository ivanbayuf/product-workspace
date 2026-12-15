# Task log: PIPE-091

## 2026-12-08 16:58 · dev · antigravity (gemini-4-carbon-medium) · start PIPE-091 (user override: fix it yourself)
- Read: `global/config/models.env`, `global/bin/orca-kit-lib.sh`, `global/bin/orca-kit-clean`, `global/bin/delegate`, `global/bin/critique`, `global/bin/swarm`, `global/bin/review-round`, `global/skills/multi-model-pipeline/SKILL.md`, `global/skills/multi-model-pipeline/references/maintenance.md`, `global/skills/multi-model-pipeline/references/invoking-workers.md`, `global/bin/tests/test-delegate-fallback.sh`, `global/bin/tests/test-paperwork.sh`, `global/scripts/test_soulgen.py` (base commit `774f8a8`)
- Did: Created worktree `~/code/product-workspace-pipe-091` (`dev/pipe-091-routing-and-speed`) off `main` and claimed 12 file locks for `PIPE-091`
- Found: —
- Decided: Ivan authorized ("yes go, but fix it yourself for all") unlocking `agy-neon` for `--edit`, adding `agy-neon` below Opus on `star` / G3, gating Figma off Hermes (`--figma`), caching `headless_xdg` MCP/plugin stripping across Orca & Hermes, auto-inlining read/critique `--in` inputs up to 90 KB, fixing `orca-kit-clean` `suspect=yes` false positives and permission-denial retries, adding `block_get` checks + `critique` cross-family fallbacks, and setting `CHEAP_TIMEOUT=300`
- Next: Apply edits, run live `agy-neon --edit` smoke test and all offline test suites, commit, release locks, push branch, and open PR
- Status: in progress

## 2026-12-08 17:12 · dev · antigravity (gemini-4-carbon-medium) · implement routing + Orca/Hermes worker speed & resilience fixes
- Read: `global/standards/commits.md`, `global/process/task-logs.md`, `docs/logs/PIPE-091.md`
- Did: Updated `models.env`, `orca-kit-lib.sh`, `orca-kit-clean`, `delegate`, `critique`, `swarm`, `review-round`, `SKILL.md`, `invoking-workers.md`, `test_soulgen.py`, `test-paperwork.sh`, and `test-delegate-fallback.sh` on branch `dev/pipe-091-routing-and-speed` → `~/code/product-workspace-pipe-091`
- Found: Live `agy --model gemini-4-neon-high --mode accept-edits --dangerously-skip-permissions --print` edited scratch `smoke.txt` (`OK`, 19s); `bash -n` + `perl -c` passed; `soulgen.py --platform orca --check` passed (7/7); Python `unittest` passed (`41/41` in `global/scripts`, `22/22` in `test-notion-update-page.py`); all 7 shell suites passed (`654/654` shell checks: `test-delegate-fallback.sh` 462 [+31 over 431], `test-repo-guard.sh` 53, `test-paperwork.sh` 42 [+2 over 40], `test-round-limit.sh` 33, `test-delegate-newfile-guard.sh` 28, `test-skills-link.sh` 19, `test-war-room-round.sh` 17)
- Decided: Kept `INLINE_MAX=90000` (under `BIG_INPUT_KB=100` KB for cheap models), kept `--only` single-critic contract intact while giving default role `critique` runs rotated cross-family fallbacks, and gated Figma strictly off Hermes (`is_hermes_runtime`) and off non-UI steps by default
- Next: Commit, release file locks, push `dev/pipe-091-routing-and-speed`, open PR, and wait for Ivan's "merge"
- Status: in review

## 2026-12-08 17:19 · dev · antigravity (gemini-4-carbon-medium) · merged
- Read: `docs/logs/PIPE-091.md`, PR #98 (`48251c1`)
- Did: Merged PR #98 on Ivan's "merge" (`48251c1`), pulled `main` (`--ff-only`) in `~/code/product-workspace`, removed finished worktree `~/code/product-workspace-pipe-091`; Hermes pulls itself
- Found: —
- Decided: —
- Next: None (closed)
- Status: done
