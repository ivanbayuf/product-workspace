# REPO-002: first-session repo prompt (docs only)

Instruction from Ivan (2026-11-30): add one rule to the four role bot docs and to
SKILL.md Standing Rule 10.

Rule to add: at the start of a session, run `repo-guard show`. If it exits 2 (nothing
bound for this profile), ask once: "Which GitHub repo is this project? Paste the link, or
say 'no repo'." If a link is pasted, show the `repo-guard bind` command and run it only
after Ivan says yes. If "no repo", continue, with code edits and git still blocked until
a repo is bound.

Files (5, docs only, no code changes):
- global/bots/product.md
- global/bots/ux.md
- global/bots/ui.md
- global/bots/dev.md
- global/skills/multi-model-pipeline/SKILL.md (Standing Rule 10)

Constraints: no em dashes in new text; the question sentence must be verbatim; worktree +
PR, no merge; the two role-bot docs' existing `repo-guard check` text stays as it is.

Verified facts before writing: `repo-guard show` with no binding prints
"no binding for profile '<p>'" and exits 2; with a binding it prints project/repo/workdir
and exits 0; `show` takes [--profile] [--project] [--json] and is read-only.
