# Task log: PIPE-024

## 2026-11-30 13:14 · orchestration · antigravity (gemini-4-hydrogen-medium) · Add agy-sonnet / agy-opus as primary Claude runners with main claude fallback and 2-pool quota tracking
- Read: `AGENTS.md`, `global/config/models.env`, `global/bin/orca-kit-lib.sh`, `global/bin/delegate`, `global/bin/tests/test-delegate-fallback.sh`, `global/skills/multi-model-pipeline/SKILL.md`, `global/process/pipelines.md`, `agy models`
- Did:
  - Added `M_AGY_SONNET="claude-sonnet-5-5-medium"` and `M_AGY_OPUS="claude-opus-5-5-medium"` to `global/config/models.env`, and wired `agy-sonnet` / `agy-opus` into `global/bin/orca-kit-lib.sh` (`ALIASES`, `alias_model`, `interactive_cmd`, `headless_cmd`).
  - Added `pool_key()` in `global/bin/orca-kit-lib.sh` so quota blocks are tracked per pool (`agy-gemini` for `agy`/`agy-med`/`agy-neon`/`agy-carbon`, `agy-claude` for `agy-sonnet`/`agy-opus`) and updated `global/bin/delegate` to re-check pool blocks inside the fallback loop.
  - Updated `global/bin/delegate` edit/★ guards: `agy-sonnet` may `--edit`; `agy-opus` may `--edit` only with `--star`; `★` steps allow `agy-opus → claude-opus` while still blocking drops below Opus.
  - Removed the `--redacted` gate for all `agy*` models in `orca-kit-lib.sh` (`is_free_model` now covers `nemotron|agnes` only), `SKILL.md`, and `AGENTS.md` Rule 7.
  - Updated `global/skills/multi-model-pipeline/SKILL.md` (§1, §2, §3, §4, §6, Data rule, §8 Bug triage & Re-entry maps) and `global/process/pipelines.md` to use `agy-sonnet` / `agy-opus` as Primary with `claude` / `claude-opus` as Fallback, and added family-aware author-check rule.
  - Updated `global/bin/tests/test-delegate-fallback.sh` (case 18 + new cases 36–38).
- Found: `test-delegate-fallback.sh` (173 checks, 0 failed across 39 cases) and `test-repo-guard.sh` (48 cases, 0 failed) both passed.
- Decided (Ivan): Approved `agy-sonnet` / `agy-opus` as Primary with `claude` / `claude-opus` fallback, 2 separate Antigravity quota pools (`agy-gemini` / `agy-claude`), `agy-neon` kept as Primary on Dev #3 Review and Product #4 Merge, and no `--redacted` gate for `agy*` models.
- Next: Ivan reviews `ivanbayuf/pipe-024-agy-claude-primary` diff and approves merge to `main`.
- Status: done
