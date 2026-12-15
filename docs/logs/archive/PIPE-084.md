# Task log: PIPE-084

## 2026-12-08 10:59 · dev · claude-opus-5-5 · prompt-file collision fix
- Read: global/bin/delegate:257, global/bin/critique:136 (main c513ecc).
- Found: prompt files were named <YYYYmmdd-HHMMSS>-delegate-<alias>.txt (critique: -critique-<critic>.txt). Two same-alias calls in the same second overwrote each other's prompt; seen in the v1/v2 dry-run benchmark (both v2 runs got v1 inputs).
- Did: added the process id to both names (-$$), like the run logs already do. Tests: round-limit 33/0, paperwork pass; full global/bin/tests: all 7 suites pass.
- Decided: Ivan: "go" (2026-12-08).
- Next: Ivan says "merge".
- Status: in review

## 2026-12-08 11:03 · dev · claude-opus-5-5 · merged
- Did: PR #91 merged on Ivan's "merge"; Mac main pulled (delegate/critique are symlinked from main, so live now). No souls or skills-vendor change. Hermes pulls itself.
- Next: none.
- Status: done
