# Task log: PIPE-034

## 2026-12-02 16:55 · docs · claude-code · pipeline / UI step 6
- Read: `global/skills/multi-model-pipeline/SKILL.md` §3 UI, `global/config/models.env`, scratch UI A/B in `$TMPDIR/fixbench`
- Did:
  - Step 6 primary changed from `ds-flash + glm-flash, third luna-oc` to `luna-oc, third agy (gemini-4-hydrogen-high) on complex screens` → `global/skills/multi-model-pipeline/SKILL.md`
  - Skill version 1.3.0 → 1.3.1; `models.env` comments now assign UI screens to `luna-oc` and drop them from `glm-flash` → `global/config/models.env`
- Found: UI proxy, 3 trials each — luna-oc 3/3 at 3.82s median; glm 0/3 (~4s); ds-flash 2/3 at 17.0s; hydrogen-high (`agy`, edit mode) 3/3 at 38.5s; hy4-flash high 3/3 at 32–61s. `agy --mode plan` returns a plan, not the deliverable; edit mode is required.
- Decided: Ivan approved the swap and asked for the `agy` model to be named explicitly (2026-12-02)
- Next: merge to main and push so Hermes picks it up; retest on one real screen before further changes
- Status: done
