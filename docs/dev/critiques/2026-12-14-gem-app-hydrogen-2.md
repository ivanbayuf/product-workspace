## Issues

No `[BLOCKING]` issues from the previous review existed (`VERDICT: pass`), and no new `[BLOCKING]` issues were introduced by this revision (which also resolved three of the prior review's four `[FOLLOW-UP]` items).

1. **[FOLLOW-UP]** · **New `<step> (direct: <alias>)` pre-flight notation lacks an inline example and contrasts with display names used in chain examples** · **Evidence:** `SKILL.md` §3 Pre-flight (`"Steps name the models in the order they will be tried, e.g. draft (hydrogen > Muse > luna)"` immediately followed by `"Show direct implementation explicitly as <step> (direct: <alias>) when G4 allows the orchestrator to use the selected model"`). · **Why it matters:** Because adjacent examples use informal model names (`luna`, `neon`, `hydrogen`), an orchestrator could write `edit (direct: luna)` instead of a valid `MODEL_META` alias (`codex`, `claude`, `agy-sonnet`) required by G4 and G6. · **Suggested fix:** Include a concrete `MODEL_META` alias example in §3 Pre-flight, e.g., `edit (direct: codex)`.

## Keep (max 3)

- Explicit requirement in §1 G4 to log `Round: edit <alias> -> <file>` using the orchestrator's `MODEL_META` alias, preserving deterministic G6 author-family verification on direct edits.
- Tightening G4's route-eligibility guard to `"Required G3 (★) and Critical-3 repo-read routes"`, matching the actual route rules in §4 and `MODEL_META`.
- Explicit `<step> (direct: <alias>)` vs. `delegate` model-chain notation in §3 Pre-flight, preventing redundant self-delegation while keeping worker handoffs for specialization, parallelism, and isolation.

## Confidence

High confidence based on `SKILL.md`, `AGENTS.md`, `global/config/models.env`, and the prior review; could not verify `global/process/dev.md` or the runtime implementation in `critique` / `orca-kit-lib.sh` because they were not attached.

VERDICT: pass
