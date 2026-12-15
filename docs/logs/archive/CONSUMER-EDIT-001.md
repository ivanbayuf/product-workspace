# CONSUMER-EDIT-001

## 2026-12-09 22:09 · dev · codex · controlled consumer editing
- Did: Integrated Gemini structured patches using existing delegate edit guards and two-step digest approval.
- Found: Synthetic proposal and apply passed on both hosts. Tests ran in OS sandboxes and external reviewers reported eligible model identities. Existing fallback suite passed 497 checks.
- Review: Claude Sonnet independently reviewed the guard and verification changes and found no blockers.
- Next: Await explicit merge approval.
- Status: in review

## 2026-12-09 22:12 · dev · codex · deployment and usage
- Did: Verified the combined tree before merging PR #104 at `233507c`, then deployed both hosts. Controlled editing stays opt-in.
- Next: Use a clean linked worktree with existing UTF-8 files and a tracked Node test.

From the linked worktree, substitute your task, tracked files, and test path. Use the same task text, file list, test, reviewer, and task ID for both invocations.

```sh
edit_out="$(mktemp -d)"
edit_task='Fix add in math.mjs to add its two arguments.'
edit_reviewer=codex  # On Hermes, use agy-sonnet if that is your available reviewer.

CONSUMER_EDIT_ENABLED=1 CONSUMER_EDIT_REVIEWER="$edit_reviewer" \
  delegate gem-app "$edit_task" --edit --edit-files math.mjs \
  --edit-test smoke.test.mjs --task EDIT-001 --timeout 120 \
  --out "$edit_out/proposal.json"
```

Open `"$edit_out/proposal.json"` and review its base revision and exact patch. Wait for the user to approve that proposal and its printed SHA-256. Then set `approved_digest` to that exact value and run:

```sh
approved_digest='<user-approved SHA-256>'
CONSUMER_EDIT_ENABLED=1 CONSUMER_EDIT_REVIEWER="$edit_reviewer" \
  delegate gem-app "$edit_task" --edit --edit-files math.mjs \
  --edit-test smoke.test.mjs --task EDIT-001 --timeout 120 \
  --edit-patch "$edit_out/proposal.json" --edit-approve "$approved_digest" \
  --out "$edit_out/applied.txt"
```

On Hermes, if choosing a nondefault binding, pass the same `--profile <name> --project <slug>` to both invocations. The apply step runs isolated tests and requires an independent reviewer before writing. The resulting edits stay uncommitted in the linked worktree.

- Found: Three local tests passed on each host. Installed delegate rejected disabled mode and guard overrides before any model call.
- Status: done
