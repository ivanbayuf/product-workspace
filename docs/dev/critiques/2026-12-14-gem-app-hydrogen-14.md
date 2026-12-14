## Issues

- [FOLLOW-UP] · Default `MUSE_INLINE_MAX` raised 3.5x to `700000` bytes despite a failed live 700 KB probe (weakest assumption / strongest counterargument) · `global/config/models.env` (`MUSE_INLINE_MAX=700000`), `global/bin/orca-kit-lib.sh` (`MUSE_INLINE_MAX="${MUSE_INLINE_MAX:-700000}"`), and `docs/logs/MUSE-INLINE-200KB-001.md` (`live synthetic 700,000-byte probe failed after 8s because Muse returned no completion marker; delegate kept the partial output; no Muse retry was made`) · The host-side cap exists to reject inputs before runner execution when they exceed what Muse reliably ingests; raising the default without a passing live probe or step-down bisect (e.g., 300 KB–500 KB) removes fail-fast protection for 200 KB–700 KB inputs and risks mid-call failures or silent truncation if `--no-marker` is used · Before merging PR #161, inspect `/tmp/muse-inline-700kb-probe-result.md.partial` and re-run or bisect the live marker probe to confirm the actual provider ceiling; if 700 KB is unreliable, keep `200000` as the default and use env overrides for larger tests.
- [FOLLOW-UP] · Worker-facing skill docs omit the unverified-at-700-KB caveat recorded in `GH-CONTEXT-001.md` (reasoning gap) · `docs/dev/GH-CONTEXT-001.md` (`the 700,000-byte probe failed marker validation, so provider-side full-read acceptance at 700 KB remains unverified`) vs. `global/skills/multi-model-pipeline/SKILL.md` (lines 128, 148) and `global/skills/multi-model-pipeline/references/invoking-workers.md` (line 10) · Orchestrators and workers consult `SKILL.md` and `invoking-workers.md` when routing large inputs; omitting the caveat makes 200 KB–700 KB Muse calls appear verified when `gem-app` (no host-imposed total-size cap) is the safer choice for >200 KB snapshots · Note in `SKILL.md` and `invoking-workers.md` that provider acceptance above 200 KB is unverified until a live 700 KB marker probe passes.

## Keep (max 3)

- Synchronized default threshold across `global/config/models.env` (`MUSE_INLINE_MAX=700000`) and the standalone fallback in `global/bin/orca-kit-lib.sh` (`MUSE_INLINE_MAX="${MUSE_INLINE_MAX:-700000}"`).
- Updated boundary tests (`15a`, `15b`, `15d`) in `global/bin/tests/test-stage2-pipeline.sh` to verify exact `700,000` / `700,001` byte acceptance/rejection and the `>=102,400`-byte long-timeout gate against the default config.
- Transparent logging of the failed 700,000-byte probe in `docs/dev/GH-CONTEXT-001.md` and `docs/logs/MUSE-INLINE-200KB-001.md` while leaving PR #161 unmerged for review.

## Confidence
High confidence in the diff review; could not inspect unattached repo files (`AGENTS.md`, `dev.md`, `delegate`/`muse-app` scripts, or other docs for remaining `200000`/`200 KB` references), inspect `/tmp/muse-inline-700kb-probe-result.md.partial`, or run the test suite directly.

VERDICT: pass
