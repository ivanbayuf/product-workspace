# Task log: PIPE-086

## 2026-12-08 11:46 · dev · claude-opus-5-5 · fast Notion push
- Read: Heartbreak halibut define-2-1-2-2-review log (push 11:33–11:43 local): 179 find-and-replace edits (150 on 2.2) from 4 overlapping split drafts, then a live scan and 13 residual fixes; orchestrator wrote its own parse script. Earlier verify step had failed (cheap-model timeouts), so de-duplication happened during the push.
- Did: app-AGENTS.md Notion principle 4 (new): a push only applies, never cleans up; the last worker step hands over one clean, de-duplicated edit list per page checked against a fresh export of the page (workers can't read Notion); many edits in a section → replace the section whole (same format), a few stay small edits. Later principles renumbered 5–8. test_soulgen 10 passed; soulgen renders.
- Found: that push's log line used UTC (04:43) instead of local time; noted for the Dec 12 benchmark.
- Decided: Ivan: "yes" (2026-12-08).
- Next: Ivan says "merge".
- Status: in review

## 2026-12-08 · dev · claude-opus-5-5 · principle 4 simplified
- Decided: Ivan agreed (2026-12-08) to keep only the two no-risk rules: OLD text appears exactly once in the fresh export; no overlapping edits (merge). Whole-section replacement dropped (risk: lost comments/block links/synced blocks, overwriting Ivan's later Notion edits). Push applies small edits batched per page.
- Status: in review

## 2026-12-08 11:51 · dev · claude-opus-5-5 · merged
- Did: PR #93 merged on Ivan's "merge"; Mac main pulled; soulgen --platform orca + --check OK (7). Hermes pulls itself.
- Next: none.
- Status: done
