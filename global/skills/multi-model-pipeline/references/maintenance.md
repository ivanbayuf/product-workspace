# Maintenance (editing SKILL.md)

Moved verbatim from SKILL.md. Read before editing SKILL.md or any file in this skill.


- Apply user-dictated section text verbatim — never summarize, shorten or reword; the user verifies edits by line count, heading list, and table presence afterward.
- After context compression, `skill_view` / `read_file` can return an "unchanged/dedup" marker without content; read the file directly from disk before claiming it is updated or complete.
- When inserting or reordering sections with one big replace, re-check the heading order and re-grep for every section that should exist — a replace that swallowed a neighboring section has dropped content silently before.
- Skill-file edits survive a gateway restart with no reload step, but the CURRENT session's skill index is cached until `/new` — don't promise a new session-level behavior is live in this chat.
- When re-verifying a moved or copied skill, report the suite's ACTUAL test count and
  name any growth since the user last checked (self-fix rounds legitimately add tests).
  Never pad or trim to the number the user quoted.
- Worker skills (PIPE-075): `global/skills-vendor/` is the one copy every worker reads (Mac and Hermes VPS, via `skills-link` links). To add or update one: update it in Skills Manager on the Mac, then copy it in with `rsync -aL --delete --exclude .git --exclude node_modules --exclude __pycache__ --exclude .DS_Store ~/.skills-manager/skills/<name>/ global/skills-vendor/<name>/` on a branch, PR, merge, `skills-link`. Never edit a vendored skill in place (the next copy overwrites it). `manage-skills` stays out (workers must not change the library). graphify stays out too: it ships a different skill per platform, so each machine runs `graphify install --platform <claude|codex|antigravity>` (version pinned as `PIN_GRAPHIFY`).
