Now I'll make the delegate changes.
Files changed:
- `global/bin/delegate`: added print-time `strip_userinfo_print()` so the printed bind command cannot leak a token; slug now derives from the last host/path segment (SCP → `app`); printed values are single-quoted; header wording corrected.
- `global/bin/tests/test-delegate-fallback.sh`: added G12 (credentialed origin), G13 (SCP slug), G14 (workdir with a space), and updated G3/G10 assertions for quoted output.
- `docs/dev/REPO-001-brief.md`: first-session example now matches delegate's actual sentence, example command quoted, placeholder sentence describes reality.
- `docs/dev/REPO-001-fix5-summary.md`: removed the "no file touched" overstatement.
- `docs/logs/REPO-001.md`: appended the fix6 step entry.
- `docs/dev/REPO-001-fix6-summary.md`: written per brief, left untracked.

Verified:
- `bash global/bin/tests/test-repo-guard.sh` → `48 cases, 0 failed`
- `bash global/bin/tests/test-delegate-fallback.sh` → `checks passed: 155, failed: 0` / `ALL CASES PASS` (35 cases)
- `bash -n` clean on delegate and the test script; `repo-guard` untouched.
- Committed as `7e9fb23` with the exact brief message.

Printed command from the credentialed-origin case:
```
needs binding: profile 'nobind' has no verified repo bound for this checkout, so this edit step did not run.
Run: repo-guard bind --profile 'nobind' --project 'leak-test' --repo 'https://github.com/acme/leak-test.git' --workdir '/home/ubuntu/.hermes/cache/scratch/opencode/cred.7S3lR2/wd'
nothing was edited; waiting for the binding (no model ran)
```

Left open: reviewer re-review and user approval of the merge; `docs/dev/REPO-001-fix6-summary.md` remains untracked as instructed.
