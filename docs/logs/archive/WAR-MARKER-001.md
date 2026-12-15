# Task log: WAR-MARKER-001

## 2026-12-13 18:11 · dev · claude-code (opus 5.5) · accept finish marker glued to last sentence
- Read: /tmp/war-room/seblak-vs-oden-20261213-174012, /tmp/war-room/heartbreak-recovery-by-gender-20261213-175034 (answer-c.md.partial files)
- Did: global/bin/orca-kit-clean accepts `===END===` at the end of the last line and strips it; 2 checks added to test-delegate-fallback.sh (499/499 pass), test-war-room-round.sh 31/31 pass → branch fix/war-marker-glued
- Found: codex-luna writes "...last sentence. ===END===" on one line; the cleaner only accepted the marker alone on its line, so complete answers were marked "no finish marker", retried (+16-25s), and failed twice in heartbreak round 4
- Decided: shared cleaner fix (also used by critique), since a cut-off answer never reaches the marker
- Next: merge PR (approved by Ivan)
- Status: done

## 2026-12-13 18:15 · dev · claude-code (opus 5.5) · merged
- Did: PR #138 squash-merged (40e111b), main checkout pulled; ~/.local/bin/orca-kit-clean is the symlinked repo copy, so it is live on the Mac. Hermes picks it up via hermes-refresh.sh.
- Next: next War Room round with codex-luna confirms
- Status: done
