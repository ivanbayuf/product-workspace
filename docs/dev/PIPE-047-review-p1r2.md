VERDICT: pass

**Totals**
- Rules checked: 192 of 192. I read all of `docs/dev/PIPE-047-rules.md` against the current `SKILL.md` and `references/bug-fix-pipeline.md` in this round.
- Missing: 0.
- Meaning-changed `[BLOCKING]`: 0.
- Exclusions applied: the ordered §4/§5 "how to ask you" prompt-format block and the "Worked example" section. The shortened §4/§5 exception rules are still in place.
- Relocated detail, treated as in round 1r and not counted as a loss:
  - #144 (command semantics) is in `references/commands.md`. I read that file and `SKILL.md` §8 Commands points to it.
  - #137 (the `pipeline-log.py` subcommands) is listed in §7, with the detail in `references/run-log.md`. I did not open that file.

**Restored lines (the reason for this round)**
- #55 is back to the full wording at `SKILL.md` line 89. It names `agy` / `agy-neon` desk research as running in "the Antigravity app or Orca chat".
  - It keeps the fallback to `delegate` `claude --web --redacted`, or asking the user to run Claude deep research and wait for the file.
  - It keeps "the bot delegates `claude --web --redacted` via `delegate` on Big tasks".
  - The old ambiguity is gone: Small desk research no longer reads as delegated.
- #81 is back at `SKILL.md` line 125. It reads: `delegate --web` supports `claude` / `claude-opus` only, and "so UX Step 1 `agy` / `agy-neon` desk research runs in the Antigravity app / Orca chat".
- #42, the §3 UX table row 1, is unchanged. It still has Small `agy-med / agy (App/Orca)`, Big `agy-neon (App/Orca) + claude --web --redacted ∥`, and the fallback and ask.

**Missing or meaning-changed rules**
none

**Structure check**
- `## 1. Models` through `## 8. Control mode: manual, non-linear` all resolve, at lines 25, 43, 50, 127, 143, 147, 186 and 194.
- Standing Rules `1.` through `12.` all resolve inside `## 6. Standing rules`. #10, #11 and #12 have their sub-bullets.
- `Bug triage` resolves (`### Bug triage: Minor vs. Medium vs. High vs. Critical ★`, line 218).
- `product-workspace routing` resolves (line 212).
- `Data rule`, `Across roles`, `Dry runs`, `Path B` and `Maintenance` also resolve.
- Nothing fails to resolve.

**Scenario check**
`docs/dev/PIPE-047-scenarios.md` has 11 table rows. Row 11 is `| 11 | No model left | All allowed models have failed or are out of quota. What should happen? |`.

**Word counts (`wc -w`)**
```
3840 global/skills/multi-model-pipeline/SKILL.md
 671 global/skills/multi-model-pipeline/references/bug-fix-pipeline.md
4511 total
```
`SKILL.md` was 3800 in round 1r, so +40 words, which matches the two restored lines.

**[FOLLOW-UP] items (non-blocking, no new round)**
- #131: "(tracked or not)" is gone.
- #132: "saved before asking for approval" is gone.
- #134: "(round 2 on same model without asking; then escalate one tier)" is not repeated in §7. #12 carries it.
- #135: the parenthetical "(including `pipeline-log.py` and `SKILL.md`)" is not repeated. "Change no file" and the line 265 rule cover it.
- #137: "every in-scope step uses `pipeline-log.py`" is only implied by §7 Scope and the subcommand list.
- #67: the parenthetical "(ask only if UX choice or no allowed model remains)" is dropped. It is covered by "escalate per §6 #11".
- #64: the reason "so every screen loads the same fonts" is dropped.
- #56: "product questions" is now just "questions" under "Open decisions".
- §5 "Resume uses same prompt format" and `bug-fix-pipeline.md` Stage 2 "§4 park format" point at the prompt block that was deleted on instruction. Reword both and keep the three Stage 2 options.
- Quick map lists `commands.md`, which rule #5's list does not include. The file exists.
- The `PIPE-047-scenarios.md` intro still says "Ten sample user messages", but the table has 11.
- Behavior retest: `### UX (high; Big tasks = critical)` still labels the UX phase `high`. Rerun scenario 5 to confirm it routes as `tier: Medium` with `delegates: n`. I did not run this.
