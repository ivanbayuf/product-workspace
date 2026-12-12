# Task log: V2-EDIT-001

## 2026-12-12 19:40 · dev · claude (Claude Code) · remove the "bots can't edit code" rule
- Read: `SKILL.md` (G4), `AGENTS.md` rule 10, `global/standards/app-AGENTS.md`, `global/bots/soul-template.md`, `references/invoking-workers.md` (base `b1f3fdd`)
- Did: G4 now says edit code yourself or delegate it; removed the no-direct-edit wording everywhere it appeared → `SKILL.md`, `AGENTS.md`, `app-AGENTS.md`, `soul-template.md`, `invoking-workers.md`
- Found: the rule was repeated in 5 places; G1 ("go" before any change), G7 (no edits on main, worktree), review of every code fix (Principle 2) and the research/design/review limits for orchestrators are separate and unchanged.
- Decided: Ivan asked (2026-12-12) to remove the rule and keep it simple. `test_soulgen.py` unchanged (10 pass); the override line in `soul-template.md` still names "no-direct-edit" and is left as is because the test pins it (Lesson 8).
- Next: Ivan reviews; on "merge", run `soulgen.py --platform orca` + `--check`. A cross-family read-only review of this edit has not run.
- Status: in review
