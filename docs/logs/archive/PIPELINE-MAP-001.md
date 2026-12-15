# PIPELINE-MAP-001 · Worker map, one checker rule, Gem writes, bug fix orders

## 2026-12-13 20:09 · Dev · claude-code · build
- Why: Ivan agreed the pipeline map in the "hey" task ("yes i think its good") and asked for it as one PR he merges himself. Bug fix orders from the same task ("this is better").
- Did:
  - One checker rule for critiques, reviews and controlled-edit checks: hydrogen > Muse > Agy sonnet > Claude, skipping the writer's family (CHECK_ORDER in models.env). Split Dev review = two `--review-of` calls.
  - Muse is its own family (muse), so it can check Gemini, GPT and Claude work; never its own. Muse critiques only when every file fits in the prompt and the personal-use check passes.
  - Both Gem app models (neon, hydrogen) can write through controlled edits.
  - Worker order per step for Product, UX, UI and Dev in SKILL.md, following the map.
  - Dev fix loop stops after 2 rounds (luna > Agy).
  - Start-of-task format: emoji + role, "Size:" in plain words, "Steps:" model a > model b. No Tier or Asks lines; 🚨 only for failures.
  - Bug fix tiers: light neon > luna > Agy > Claude; normal neon > Agy > luna > Claude; heavy Agy > Agy sonnet > Claude; hardest Agy Opus > Claude Opus. Terra out. Neon fixes need known files and a Node test; otherwise the tier starts with luna or Agy.
- Tests: pytest 91, Stage 1 91, Stage 2 220 pass. Known old failures, also on main: delegate-fallback SCP URL case; bwrap sandbox test and two bridge timing tests in this cloud.
- Status: done (merged on Ivan's "merge" 2026-12-13, PR 142)
