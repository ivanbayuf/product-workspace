## Issues

No `[BLOCKING]` issues existed in the previous review (`VERDICT: pass`), its single `[FOLLOW-UP]` (whether G4 matches on `MODEL_META` alias or underlying runtime model) is resolved by G4's explicit runtime-model comparison rule (`"compare runtime models, not aliases or families (for example, codex on Luna matches only an orchestrator running Luna, not Terra)"`), and no new `[BLOCKING]` issues were introduced by this change.

1. **[FOLLOW-UP]** · **G4's `"selected for the step"` phrasing does not specify primary vs. fallback position in multi-model routes** · **Evidence:** `SKILL.md` §1 G4 (`"Follow the step's configured route. Do not delegate merely to create a worker when the orchestrator is already running the same underlying runtime model selected for the step ... Hand off through delegate when the selected route requires a different model."`) vs. `SKILL.md` §4 / `global/config/models.env` routes where `codex` (`luna`) appears after higher-priority models (`TIER_BUG_NORMAL_EDIT="agy codex claude"`, `TIER_MEDIUM_EDIT="claude agy-sonnet codex"`, or controlled-edit-first `Muse > neon > luna`). · **Why it matters:** Because configured routes are ordered fallback chains rather than single models, an orchestrator running Luna encountering a route where `codex` is only a 2nd- or 3rd-choice fallback could read `"selected for the step"` as satisfied and skip the route's primary model (`agy` or `claude`). · **Suggested fix:** Clarify in G4 that `"selected for the step"` means the **first eligible, unblocked model** in the step's configured route (so a match only in a fallback position still delegates unless earlier models in that route are blocked or ineligible).

## Keep (max 3)

- Explicit runtime-model comparison in §1 G4 (`"compare runtime models, not aliases or families (for example, codex on Luna matches only an orchestrator running Luna, not Terra)"`), eliminating ambiguity when one `MODEL_META` alias (`codex`) spans multiple underlying models.
- Explicit `"Follow the step's configured route"` and `"Hand off through delegate when the selected route requires a different model"` framing in §1 G4, preventing an orchestrator from self-executing steps configured for another model.
- Continued alignment between direct execution logging (`Round: edit <alias> -> <file>` using the `MODEL_META` alias) and §1 G6 cross-family review lookup, alongside preserved G3 (`★`) and Critical-3 repo-read route guards.

## Confidence

High confidence based on `SKILL.md`, `AGENTS.md`, `global/config/models.env`, and the prior review (`2026-12-14-gem-app-hydrogen-3.md`); could not check `global/process/dev.md` or runtime enforcement in `orca-kit-lib.sh` / `critique` because they were not attached.

VERDICT: pass
