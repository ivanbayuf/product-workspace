Now making the five edits.
## Summary

**Files changed**

- `global/skills/multi-model-pipeline/SKILL.md` — added the session-start prefix to Standing Rule 10, preserving all existing text; line count 426 → 426 (single line modified).
- `global/bots/product.md` — inserted the new session-start bullet before the untouched `Repo binding` bullet; 11 → 12.
- `global/bots/ux.md` — same insertion; 16 → 17.
- `global/bots/ui.md` — same insertion; 16 → 17.
- `global/bots/dev.md` — same insertion; 13 → 14.

**New bullet (identical in the four bot files)**

- Session start: run `repo-guard show` (read-only). Exit 0 gives this profile's binding, use it. Exit 2 means nothing is bound for this profile: ask me once, in exactly these words, "Which GitHub repo is this project? Paste the link, or say 'no repo'." If I paste a link, show the exact `repo-guard bind --profile <p> --project <slug> --repo <url> --workdir <path>` command and run it only after I say yes. If I say "no repo", continue normally, but code edits and git (commit, branch, push, PR) stay blocked until a repo is bound. Never ask twice in one session.

**Verification**

- `git diff --stat`: 5 files, +5 −1 (the −1 is SKILL.md's single modified line); no other files touched.
- Question sentence matched verbatim once in each of the five files (`grep -c` = 1 each).
- No em dashes in any new text; the only em dashes on the changed SKILL line belong to the preserved original sentence.
- Each `Repo binding:` bullet remains byte-identical (insertions only, zero deletions in the four bot files).

**Open / unknown**

- Not committed, not pushed, no branches created, per instructions. Em dash cleanup of the pre-existing SKILL.md sentence was intentionally left untouched.
