## Issues
- [FOLLOW-UP] · **500 KB CLI/provider exit is conflated with payload-size truncation** · Evidence: `docs/logs/MUSE-INLINE-200KB-001.md` (`failed after 7s` with `exit 1 (limit, login, or model ID)`, `no retry per user's instruction`) vs. `docs/dev/GH-CONTEXT-001.md`, `global/skills/multi-model-pipeline/SKILL.md`, and `global/skills/multi-model-pipeline/references/invoking-workers.md` (`500,000-byte and 700,000-byte probes failed, so provider-side full-read acceptance above 200 KB remains unverified`) · Why it matters: This is the weakest assumption and strongest counterargument against locking the cap at 200 KB—unlike the 700 KB probe (which completed and silently dropped the end marker), an unretried 7s `exit 1` (`limit, login, or model ID`) could reflect transient quota, auth, or model-ID failure rather than a size ceiling between 200 KB and 500 KB · Suggested fix: Keep `MUSE_INLINE_MAX=200000` as the safe verified default to prevent silent truncation, and clarify in the log/docs that the 500 KB probe exited with a CLI/provider error rather than confirmed truncation.

## Keep (max 3)
- Synchronized revert of `MUSE_INLINE_MAX` to `200000` across both `global/config/models.env` and the fallback default in `global/bin/orca-kit-lib.sh`, preventing drift when copied worker kits run without `models.env`.
- Exact boundary tests in `global/bin/tests/test-stage2-pipeline.sh` (`200,000` accepted, `200,001` rejected before runner start, and `200,000` still gated by `BIG_INPUT_KB=100` / `--timeout 1200`).
- Consistent updates across all three worker/user documentation surfaces (`GH-CONTEXT-001.md`, `SKILL.md`, and `invoking-workers.md`).

## Confidence
High confidence on diff internal consistency, boundary-test alignment, and reasoning gaps; unknown whether any other files in the repository still reference `700000` or `700 KB`, as full-repo search, `AGENTS.md`, `global/process/dev.md`, and `/tmp/muse-inline-500kb-probe-result.md` were not attached.

VERDICT: pass
