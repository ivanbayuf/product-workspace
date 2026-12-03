# Maintenance (editing SKILL.md)

Moved verbatim from SKILL.md. Read before editing SKILL.md or any file in this skill.


- Apply user-dictated section text verbatim — never summarize, shorten or reword; the user verifies edits by line count, heading list, and table presence afterward.
- After context compression, `skill_view` / `read_file` can return an "unchanged/dedup" marker without content; read the file directly from disk before claiming it is updated or complete.
- When inserting or reordering sections with one big replace, re-check the heading order and re-grep for every section that should exist — a replace that swallowed a neighboring section has dropped content silently before.
- Skill-file edits survive a gateway restart with no reload step, but the CURRENT session's skill index is cached until `/new` — don't promise a new session-level behavior is live in this chat.
- When re-verifying a moved or copied skill, report the suite's ACTUAL test count and
  name any growth since the user last checked (self-fix rounds legitimately add tests).
  Never pad or trim to the number the user quoted.
