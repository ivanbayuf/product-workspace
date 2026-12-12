# Task log: CLEANUP-002

## 2026-12-13 00:30 · dev · claude (Claude Code) · make conflicting pipeline rules agree
- Read: main `8561641`; SKILL.md, references/invoking-workers.md, references/path-b.md, soul-template.md, AGENTS.md, models.env, process/dev.md; delegate (controlled edits, `ROUND_LIMIT`); test_soulgen.py, test-stage2-pipeline.sh
- Did: Gemini rules now match the code: `gem-app` stays read-only for normal steps and may edit only through controlled edit proposals (`CONSUMER_EDIT_ENABLED=1`); never a plain `--edit` worker or ★ (SKILL.md 104, 112, 120, 143; invoking-workers.md; soul-template.md; AGENTS.md Default Muse; models.env comment). "Stop at every gate" in soul-template.md now names the G1 approvals and G10 stops and says the pre-flight is not a gate (matches G1 and the pre-flight line above it). The "up to 3 rounds" build/test and usability loops are marked as separate from `ROUND_LIMIT`=2 failed reviews per model. AGENTS.md after-merge step now also runs soulgen when `soul-template.md` changes.
- Found: no code changed. `delegate` still refuses `gem-app` on a plain `--edit` (test-stage2 cases 5e and 5f), so "Gemini can edit" means controlled edits until code changes. test_soulgen.py requires the phrase "Stop at every gate" in pipeline SOULs; kept.
- Verify: pytest 113 passed; shell tests 9 of 9 files pass (test-delegate-fallback 496/496 once the sandbox's git@ to https rewrite is removed); Node 69 of 70 locally, the sandbox test needs bubblewrap, which CI installs.
- Decided: left out until Ivan answers: whether `muse-app` belongs in rule 7's paid list, and whether the `hermes/work` and `muse/<topic>` branch rules can go.
- Next: Ivan reviews and merges. After merge on the Mac: `python3 global/scripts/soulgen.py --platform orca` then `--check`; Hermes regenerates after its pull.
- Status: in review
