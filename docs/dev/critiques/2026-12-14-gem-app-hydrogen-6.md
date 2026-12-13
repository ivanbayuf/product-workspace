## Issues

No `[BLOCKING]` issues existed in the previous review (`VERDICT: pass`), and no new `[BLOCKING]` or `[FOLLOW-UP]` issues are introduced by this update to §1 G4 and §3 Pre-flight.

## Keep (max 3)

- Strict first-candidate runtime gating in §1 G4 (`"A pre-flight may mark a step direct only when the orchestrator's exact runtime model is the first candidate in that step's configured route; name the runtime, not just an alias or family"`), preventing an orchestrator from skipping higher-priority models or bypassing `delegate`'s availability-aware routing.
- Clear separation between runtime model matching (`codex` on Luna vs. Terra) and `MODEL_META` alias logging (`Round: edit <alias> -> <file>`), keeping §3 Pre-flight (`<step> (direct: <alias> on <runtime>)`) aligned with §1 G6 cross-family review resolution.
- Explicit preservation of G3 (`★`) and Critical-3 repo-read routes alongside tests, independent review, task logs, and approval gates during direct execution.

## Confidence

High confidence based on `SKILL.md`, `AGENTS.md`, `global/config/models.env`, and the prior review (`2026-12-14-gem-app-hydrogen-5.md`); could not inspect `global/process/dev.md` or `orca-kit-lib.sh` because they were not attached.

VERDICT: pass
