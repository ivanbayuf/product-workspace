# LUNA-READ-001 · Read named files before delegating; safe --out

## 2026-12-13 · dev · claude opus · Lesson 14 in SKILL.md
- Ask: Ivan, "add the Luna instruction fix for reading files" (from the LUNAXGEM-007 benchmark: Gem won only where it named exact facts after reading, and Luna lost where --out would overwrite the file being edited or dropped the save path).
- Did: added Lesson 14 to `global/skills/multi-model-pipeline/SKILL.md` §7 (14 of 20): read the files Ivan names and put the exact facts in the instructions; use Ivan's save path as `--out` for a new document; for an edit, `--out` is the report, never the edited file.
- Test: Codex Luna high (`codex exec`, read-only, sandbox repo), 4 cases, 1 run each, without vs with the rule. Before 3/4: the edit case set `--out docs/ux/onboarding.md`, which would overwrite the brief. After 4/4: report to a separate file, PRD facts spelled out, the typo and plan item quoted exactly. Time per case 9–19 s either way.
- Not checked: more runs; the real Orca/Hermes system prompt.
- Status: review (closed below)

## 2026-12-13 · dev · claude opus · Merge
- Ask: Ivan, "merge".
- Did: closing entry, then `gh pr merge` for PR #150. Both machines pick it up on their next pull.
- Status: done
