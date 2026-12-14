## Issues
- [FOLLOW-UP] · Live provider-side full-read acceptance at 190–200 KB remains unverified after the single 190,000-byte smoke test returned `OK` without the required end-of-input finish marker · `docs/logs/MUSE-INLINE-200KB-001.md` ("one live Muse call with synthetic 190,000-byte input returned `OK` without the required finish marker; delegate marked it failed, so the end-to-end read is unverified") and `docs/dev/GH-CONTEXT-001.md` ("Provider-side full-read acceptance at 200 KB remains unverified.") · While local `delegate` and `muse-app.mjs` pass up to 200,000 bytes, an upstream prompt cap below 200 KB would silently truncate tail context or instructions on 90–200 KB single-model Muse calls · Run a single live end-of-input marker check in a fresh session (respecting the no-retry rule) and lower `MUSE_INLINE_MAX` in `global/config/models.env` and `global/bin/orca-kit-lib.sh` if the provider truncates before 200,000 bytes.

## Keep (max 3)
- Scoping the 200,000-byte `MUSE_INLINE_MAX` exclusively to single-model `muse-app` calls without fallbacks (`global/bin/delegate`, lines 457–505), while dropping `muse-app` from tier or explicit fallback chains above 90,000 bytes so remaining models can still read inputs by path.
- Defining `MUSE_INLINE_MAX="${MUSE_INLINE_MAX:-200000}"` in `global/bin/orca-kit-lib.sh` in addition to `global/config/models.env` so standalone/copied worker kits keep the same default.
- Adding targeted Stage 2 boundary tests (`global/bin/tests/test-stage2-pipeline.sh`, section 15) covering 200,000-byte acceptance, 200,001-byte pre-runner rejection, the `>=102,400`-byte `--timeout` gate, and `muse-app` skipping in tier, Muse-first, and Muse-last fallback chains.

## Confidence
High confidence in the shell routing, boundary guards, and documentation consistency based on the diff; could not execute tests directly, inspect unattached repository files (`AGENTS.md`, `global/process/dev.md`, or surrounding lines of `global/bin/delegate`), or verify live upstream Muse full-read behavior at 200 KB.

VERDICT: pass
