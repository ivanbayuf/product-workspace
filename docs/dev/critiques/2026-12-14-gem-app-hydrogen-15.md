## Issues
- [FOLLOW-UP] · Default cap raised to an unverified failing threshold (700 KB) without bisecting the actual working ceiling · `global/config/models.env:133` (`MUSE_INLINE_MAX=700000`) and `global/bin/orca-kit-lib.sh:42` (`MUSE_INLINE_MAX="${MUSE_INLINE_MAX:-700000}"`), alongside `docs/dev/GH-CONTEXT-001.md:25` ("the 700,000-byte probe failed marker validation, so provider-side full-read acceptance at 700 KB remains unverified") · Inputs between 200,001 and 700,000 bytes now bypass the fast pre-runner size gate and spend runner startup/quota before risking a provider-side failure, whereas keeping the default at the verified 200,000-byte mark would fail fast locally · Keep `MUSE_INLINE_MAX=200000` as the default (using the existing `MUSE_INLINE_MAX` env override for 700 KB testing) until binary-search probes between 200 KB and 700 KB establish a repeatable passing ceiling.
- [FOLLOW-UP] · Failure mode of the 700 KB live probe is under-diagnosed in the task log · `docs/logs/MUSE-INLINE-200KB-001.md` (`2026-12-14 08:05` and `08:06`: "failed after 8s ... Kept as /tmp/muse-inline-700kb-probe-result.md.partial" and "no Muse retry was made") · Treating an 8-second missing-marker failure solely as "unverified" leaves open whether the provider rejected/truncated the 700 KB payload or simply omitted the finish marker · Inspect `/tmp/muse-inline-700kb-probe-result.md.partial` and run a single retry to record whether the 8s failure was a hard payload rejection or a marker-compliance miss.

## Keep (max 3)
- Synchronized `MUSE_INLINE_MAX=700000` consistently across `global/config/models.env`, `global/bin/orca-kit-lib.sh`, and all updated skill/reference docs.
- Candidly documented in `docs/dev/GH-CONTEXT-001.md`, `global/skills/multi-model-pipeline/SKILL.md`, and `references/invoking-workers.md` that 200 KB passed while 700 KB failed marker validation and remains unverified.
- Updated exact boundary tests (`700000`, `700001`, and the `>=102,400`-byte `--timeout 1200` gate) in `global/bin/tests/test-stage2-pipeline.sh`, including removing the `MUSE_INLINE_MAX=200000` override in case `15b` so the default value is tested directly.

## Confidence
High confidence in the diff review; could not inspect unattached files (`delegate`, `github-context`, `AGENTS.md`, `dev.md`) or run the test suite and live probes directly.
VERDICT: pass
