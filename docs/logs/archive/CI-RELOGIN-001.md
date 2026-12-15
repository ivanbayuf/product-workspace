# Task log: CI-RELOGIN-001

## 2026-12-13 · dev · claude opus · Fix CI: codex-relogin missed the login link (timing race)
- Read: CI run 49083517506 (PR #130), global/bin/codex-relogin, global/bin/tests/test-codex-relogin.sh
- Found: CI shell job failed on every recent merge (#125, #126, #127, #130), only in test-codex-relogin.sh "sends link and code" / "confirms login". codex-relogin read the login output, then checked whether login was still running. A fast login could write and exit between those two steps, so the script saw no output, thought the login had died, and sent "auto-login did not start" instead of the link. Reproduced on Hermes with a stub: 33 of 70 runs failed.
- Did: check whether login is running before reading its output, so a finished login's output is always complete when read.
- Tests: same stub on Hermes 50 of 50 pass with the fix; test-codex-relogin.sh passes 3 of 3 on Mac.
- Next: Ivan says merge.
- Status: review

## 2026-12-13 · dev · claude opus · Merged
- Did: merged PR #131 → main 6c50348 (CI all green). No deploy step: codex-relogin runs from the repo checkout, so Hermes uses it after its next pull.
- Next: —
- Status: done
