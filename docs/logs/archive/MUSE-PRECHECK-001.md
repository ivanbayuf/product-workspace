# MUSE-PRECHECK-001 — Remove delegate's local Muse pre-check

## 2026-12-13 — Dev (Claude Code)
- Problem: War Room on Hermes (23:11) stopped with "Muse policy check rejected sensitive inputs or usage scope" on "chicken or fish for food". The same prompt passes the check afterwards and a full replay passes; the check program failed once and any failure was reported as a policy rejection, with the real error discarded.
- Decision: Ivan: "remove the policy instead".
- Change: removed `muse_policy_ok` (orca-kit-lib.sh) and its calls in `delegate` and `critique`; dropped the two test cases that expected it. Still in place: the opt-in/attestation gate (`muse_can_run`: MUSE_APP_ENABLED, MUSE_USAGE_SCOPE=personal, MUSE_NO_THIRD_PARTY_DATA=1, MUSE_SENSITIVE_DATA) and the Muse adapter's own check on every call (scope, ★ tier, sensitive flag, key/token scan). `provider-policy.mjs` stays for controlled edits.
- Test: muse-phase3.test.mjs 4/4, test-delegate-fallback.sh all pass, test-stage2-pipeline.sh 221/221.
- Status: in review

## 2026-12-13 — Merge (Claude Code)
- Ivan said "merge"; PR #152 merged. Mac and Hermes pick it up on their next pull.
- Status: done
