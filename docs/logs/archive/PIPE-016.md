# Task log: PIPE-016

## 2026-11-29 12:58 · orchestration · antigravity (gemini-4-hydrogen-medium) · Fix agy headless read permissions with plan mode
- Read: global/bin/orca-kit-lib.sh, global/bin/tests/test-delegate-fallback.sh, global/skills/multi-model-pipeline/references/invoking-workers.md (fd1e3c4)
- Did: Set `ag="--mode plan --dangerously-skip-permissions"` in `headless_cmd` read branch of `global/bin/orca-kit-lib.sh` and passed `$ag` to `agy-med`, `agy`, `agy-neon`, and `agy-carbon` so headless `read_file` works on the Hermes VPS while preserving read-only semantics; updated Case 16 in `test-delegate-fallback.sh` and `invoking-workers.md` → pipe/agy-read-perms
- Found: `test-delegate-fallback.sh` passed 72/72 checks across 19 cases; live `delegate agy-neon` read test passed cleanly.
- Decided (Hermes VPS verification): Headless `agy --print` without `--mode plan --dangerously-skip-permissions` auto-denied `read_file` on the VPS; plan mode keeps read-only guarantee.
- Next: Hermes VPS pulls `origin/main` and re-runs the two read checks (`agy` and `agy-neon`).
- Status: done
