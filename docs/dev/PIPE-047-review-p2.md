I'll start by reading the input files and the current target files.
# PIPE-047 Checklist Review — Round 2

**VERDICT: pass**

**Totals**
- Rules checked: 192 of 192.
- Missing: 0.
- Meaning-changed `[BLOCKING]`: 0.

**Missing or meaning-changed rules `[BLOCKING]`**

none

All 192 rules from `docs/dev/PIPE-047-rules.md` are present with the same meaning across `global/skills/multi-model-pipeline/SKILL.md`, `global/skills/multi-model-pipeline/references/bug-fix-pipeline.md`, and the existing reference files where detail was relocated (`invoking-workers.md`, `commands.md`, `run-log.md`, `dry-run-procedure.md`, `re-entry-maps.md`, `path-b.md`, `maintenance.md`). Verified relocations: rule #109 exit-code/`--no-guard` detail is in `references/invoking-workers.md:11`; rule #144 command semantics are in `references/commands.md`; rules #174/#175 observation-file enum and split/approval flow are in `references/dry-run-procedure.md`; rule #150 High-tier review detail is in `references/bug-fix-pipeline.md` Stage 5.

**Round 1 restored clauses (verbatim check)**
- Rule #135 dry-run sentence: `Change no file until the run is finished and summarized; if something blocks the run, stop and ask.` — present at `SKILL.md:265`.
- UX desk research app clause: `runs in the Antigravity app or Orca chat` — present at `SKILL.md:89`.
- Big-task delegate clause: `the bot delegates claude --web --redacted via delegate on Big tasks` — present at `SKILL.md:89` (backticks around code tokens only).
- Rule #56 phrasing `product questions` — present at `SKILL.md:90`.
- Rule #64 phrasing `so every screen loads same fonts` — present at `SKILL.md:104`.
- Rule #131 `tracked or not` — present at `SKILL.md:190`.
- Rule #132 `pre-approval` — present at `SKILL.md:190`.
- Rule #137 `every in-scope step uses pipeline-log.py` — present at `SKILL.md:188`.

**Structure check**
- `## 1.` through `## 8.`: all resolve (`## 1. Models` line 25, `## 2. Case priority` line 43, `## 3. Pipeline` line 50, `## 4. Fallbacks` line 127, `## 5. Parking and resume` line 143, `## 6. Standing rules` line 147, `## 7. Run log` line 186, `## 8. Control mode: manual, non-linear` line 195).
- Standing Rules `1.` through `12.`: all resolve (line 149 through line 171; nested bullets under #10, #11, #12).
- `Bug triage`: resolves (heading at line 219; cross-references at lines 21, 110, 120, 200, 208, 211).
- `product-workspace routing`: resolves (line 213).
- Missing or unresolved: none.

**Scenario rows**

`docs/dev/PIPE-047-scenarios.md` has 11 table rows including row 11 `No model left`. Confirmed.

**Word counts (`wc -w`)**

```
3754 global/skills/multi-model-pipeline/SKILL.md
671 global/skills/multi-model-pipeline/references/bug-fix-pipeline.md
```

**`[FOLLOW-UP]` items (non-blocking, do not start a new round)**
- `docs/dev/PIPE-047-scenarios.md:3` still says "Ten sample user messages" while the table now has 11 rows; update the intro sentence.
- Rule #135's literal parenthetical "(including `pipeline-log.py` and `SKILL.md`)" is not in the restored sentence; the same prohibition is split into `SKILL.md:264` (`never patch code/SKILL.md mid-run`), so meaning holds but wording no longer matches the rule text word-for-word.
- Rule #177 nuance "never skipped for speed" is now "never skip" in `bug-fix-pipeline.md:3`; the speed qualifier is gone.
- Rule #1 trigger wording is condensed to "Run a project or Product/UX/UI/Dev step" (`SKILL.md:17`) rather than "Load SKILL.md whenever the user asks…"; the trigger is implicit.
- Several rule details now live only behind links (`commands.md`, `dry-run-procedure.md`, `invoking-workers.md`, `bug-fix-pipeline.md` Stage 5), so a reader must follow each reference to see the full rule.
