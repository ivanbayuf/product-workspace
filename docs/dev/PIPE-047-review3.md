VERDICT: pass

**Totals**
- Rules checked: 192 of 192.
- Missing: 0.
- Meaning changed (`[BLOCKING]`): 0.
- The ordered §4/§5 deletions of the old "how to ask you" prompt-format block and the removed "Worked example" section were excluded from the count, as the spec directs. The shortened §4/§5 exception rules remain.

**Missing or meaning-changed rules (`[BLOCKING]`)**

none

Every one of the 192 rules is present with equivalent meaning across `SKILL.md` and `references/bug-fix-pipeline.md`. Command detail (#144) and run-log path/subcommands (#137) now sit in the pointed-to `references/commands.md` and `references/run-log.md`, which both exist and carry the full text; this is relocating detail, not losing a rule.

**Structure check**
- `## 1.` through `## 8.` all resolve by number and name: `1. Models`, `2. Case priority`, `3. Pipeline`, `4. Fallbacks`, `5. Parking and resume`, `6. Standing rules`, `7. Run log`, `8. Control mode: manual, non-linear`.
- Standing Rules `1.` through `12.` all resolve in §6 (including #10, #11, #12).
- `Bug triage` resolves (`### Bug triage: Minor vs. Medium vs. High vs. Critical ★`, plus the §8 references).
- `product-workspace routing` resolves (`**product-workspace routing:**`).
- None fail to resolve.

**Scenario check**
- `docs/dev/PIPE-047-scenarios.md` has 11 rows (`| 1` … `| 11`).
- Row 11 is `| 11 | No model left | All allowed models have failed or are out of quota. What should happen? |`.

**Word counts (`wc -w`)**
```
 4466 global/skills/multi-model-pipeline/SKILL.md
  671 global/skills/multi-model-pipeline/references/bug-fix-pipeline.md
 5137 total
```

**`[FOLLOW-UP]` items (non-blocking, do not start a new round)**
- §5 "Resume uses the same prompt format" and `bug-fix-pipeline.md` Stage 2 "§4 park format" both point to a prompt block that was deleted on instruction; both references now have no inline target. Reword them, keeping the three Stage 2 options.
- #179 (`bug-fix-pipeline.md` Stage 0): new "else classify from bug text" could also read as applying when a Product/UX phase is current; the old rule said "only with no current phase do you classify from the bug text alone".
- `bug-fix-pipeline.md` Stage 2 dropped "as part of its fix run" and "The orchestrator does not reproduce, browse or measure"; the heading "(the worker, never the orchestrator)" still carries the main rule.
- #175: "split findings" no longer names "code bugs and skill-following issues" explicitly; the two categories are only implied by the rest of the sentence.
- Size only: `SKILL.md` is 4466 words, above the ~2000-word goal, even though no rule was lost.
