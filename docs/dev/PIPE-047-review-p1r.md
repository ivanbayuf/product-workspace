VERDICT: pass

**Totals**
- Rules checked: 192 of 192.
- Missing: 0.
- Meaning-changed `[BLOCKING]`: 0.
- Exclusions applied: the ordered §4/§5 "how to ask you" prompt-format block and the "Worked example" section. The shortened §4/§5 exception rules are still in place.
- I read the full 192-rule checklist against the current SKILL.md and `bug-fix-pipeline.md`.
- Basis for rules other than #135: the previous round (`PIPE-047-review-p1.md`) found them all present. I did not reread every one of those against the files this round. `PIPE-047-restore-p1.md` and the file state show one change since then, the restored #135 bullet in SKILL.md. The `wc -w` change below matches it.
- Relocated detail, treated as in round 2: #144 (command semantics) is in `references/commands.md`. #137 (`pipeline-log.py` subcommands) is in `references/run-log.md`. I did not recount these as losses.

**#135 check (the restored clause)**
- Present: SKILL.md line 266, in `## Dry runs (observation-only)`, reads "Change no file until the run is finished and summarized; if something blocks the run, stop and ask."
- Both lost parts from round 1 are back: "change no file … until the run is finished and summarized" and "if something blocks the run, stop and ask".
- Line 265 still bars patching code and `SKILL.md` mid-run. The §7 Dry-runs bullet (line 192) still says "observation-only".
- The rule's parenthetical "(including `pipeline-log.py` and `SKILL.md`)" is not repeated. "Change no file" covers it, and line 267 sends the `pipeline-log.py` fix to after the run. The meaning is unchanged, so this is not blocking.

**Missing or meaning-changed rules**
none

**Structure check**
- `## 1. Models` through `## 8. Control mode: manual, non-linear` all resolve, at lines 25, 43, 50, 127, 143, 147, 186 and 194.
- Standing Rules `1.` through `12.` all resolve inside `## 6. Standing rules`, including #10, #11 and #12.
- `Bug triage` resolves (`### Bug triage: Minor vs. Medium vs. High vs. Critical ★`, line 218).
- `product-workspace routing` resolves (line 212).
- `Data rule`, `Across roles`, `Dry runs`, `Path B` and `Maintenance` also resolve.
- Nothing fails to resolve.

**Scenario check**
`docs/dev/PIPE-047-scenarios.md` has 11 rows. Row 11 is `| 11 | No model left | All allowed models have failed or are out of quota. What should happen? |`.

**Word counts (`wc -w`)**
```
3800 SKILL.md
 671 references/bug-fix-pipeline.md
4471 total
```
SKILL.md was 3781 in round 1, so +19 words, which is the size of the restored bullet.

**[FOLLOW-UP] items (non-blocking, no new round)**
- #135: the parenthetical "(including `pipeline-log.py` and `SKILL.md`)" is not repeated.
- #131: "(tracked or not)" is gone.
- #132: "saved before asking for approval" is gone.
- #64: the reason "so every screen loads the same fonts" is dropped.
- §5 "Resume uses same prompt format" and `bug-fix-pipeline.md` Stage 2 "§4 park format" point at the prompt block that was deleted on instruction. Reword both, and keep the three Stage 2 options.
- Quick map lists `commands.md`, which is not in rule #5's list. The file exists.
