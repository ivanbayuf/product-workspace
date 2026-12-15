# Task log: PIPE-083

## 2026-12-08 10:32 · dev · claude-opus-5-5 · app-AGENTS.md + souls → framework style (draft PR)
- Read: global/standards/app-AGENTS.md, global/bots/souls.json, global/bots/soul-template.md, SKILL.md v2 (main 20d7cab). Backup tag `souls-app-agents-backup-2026-12-08` (5347c5a).
- Did: app-AGENTS.md rewritten around SKILL v2: Notion push and git mirror as 7 principles + 3 facts; orchestrator scope line shorter, same limits; delegate mechanics left to SKILL Tools. Souls: shared bullets (pre-flight, fallbacks, stop at gates) moved to the template; Router bullets merged; v1 wording removed. SKILL G9: critique status shown with the draft in chat, "push" writes straight away. Map → docs/dev/PIPE-083-removal-map.md.
- Found: 6 conflicts fixed (push vs G9, Principle 6 vs "never verify", "Rule #11", old soul wording, duplicated delegate mechanics, Product/UX page scope). Rendered souls 11,022 → ~9,880 words; app-AGENTS 1,826 → ~1,410.
- Decided: Ivan: Notion/git "must be principle"; "push" = option A (no extra line at push; G9 moves to the draft in chat); "go" (2026-12-08).
- Next: Ivan reviews the draft PR; on "merge": merge, pull, soulgen --platform orca + --check; Hermes pulls and regenerates itself.
- Status: in review

## 2026-12-08 10:33 · dev · claude-opus-5-5 · merged
- Did: PR #89 merged on Ivan's "merge"; Mac main pulled; soulgen --platform orca + --check OK (7 files). No skills-vendor change. Hermes pulls and regenerates itself. Rollback: tag `souls-app-agents-backup-2026-12-08`.
- Next: none.
- Status: done
