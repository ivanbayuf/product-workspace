# Task log: WAR-WEB-001

## 2026-12-13 18:29 · dev · claude-code (opus 5.5) · War Room debaters search the web
- Read: global/bin/war-room-round, global/bin/delegate, global/bin/orca-kit-lib.sh, /tmp/war-room/heartbreak-recovery-by-gender-20261213-175034 (rounds 2-5 kept asking to verify sources)
- Did: war-room-round passes --web to debaters and critics (never Muse or the synthesizer) and tells them to cite URLs; synthesizer keeps the given links; delegate --web now allows codex (live web_search) and gem-app; --inline + --web may search; war-room.md updated. Tests: test-war-room-round.sh 32/32, test-delegate-fallback.sh 501/501; real delegate codex --web --inline call cited 2 real study URLs in 14s → branch feat/war-room-web
- Found: debaters never searched because the prompt said "answer from your own knowledge" and --inline said "do not run tools"; codex exec defaults to cached search (stale results)
- Decided: web always on for War Room debaters/critics (Ivan: "war room should be able to browse the web"); Muse stays tool-free
- Next: Ivan approves merge
- Status: review
