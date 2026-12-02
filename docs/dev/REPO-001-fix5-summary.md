# REPO-001 fix 5 — no binding must not block; missing git must

Date: 2026-11-30 · Branch: `ivanbayuf/feat-repo-001-repo-guard` · PR: #18

Ported from `repo-001-repo-guard` commit `12db11b` (PR #17, closed) onto the canonical
branch after a full diff against it: the guard, delegate, test, bot, SKILL and brief
changes are identical, and the fix4b delegate work from `b464501` is kept (readlink -f
resolution, `--workdir "$root"` on every check, warning passthrough). Only the task log
conflict was resolved by hand.

## Policy change (Ivan's call)

1. **No binding (exit 2) never blocks.** A bot without a repo keeps doing what needs no
   repo: reading, research, planning, Product framing, ordinary talk.
2. **Repo work without a binding stops.** If the step needs the project or git (code or
   file edits, commits, branches, pushes, PRs) and nothing is bound, the bot does not
   proceed. It says one plain sentence about what is missing, prints the exact
   `repo-guard bind ...` command, and waits.
3. **Real mismatches stay hard fails.** Wrong toplevel (5), wrong origin (3), duplicate
   clone of the same origin (4).

## What changed

`global/bin/delegate`

- New `needs_bind_text()`: builds the one-sentence message plus a copy-paste-ready bind
  command. The profile is the one in use; the slug comes from the guard when it already
  named one (pending / not verified) or from the checkout's `origin`; `--repo` is the
  checkout's origin URL; `--workdir` is the edited checkout. With no origin, `<slug>` and
  `<url>` stay as placeholders.
- Guard block: exit **2** (nothing bound, pending, ambiguous) is now exit **9** — reason
  sentence, bind command, "nothing was edited; waiting for the binding (no model ran)",
  one task-log entry, no model call. Only the task log line is written; the `--out`
  directory may be created and the prompt file is written. Exit 3/4/5 still pass through with
  the guard's own message. `--no-guard` unchanged.
- Read-only steps still never invoke the guard, so a profile with no binding is untouched
  by this feature (proven by a new test outside any git checkout).
- Header + `usage` document the 0 / 1 / 9 / 3-4-5 contract.

Docs

- `global/bots/{dev,ui,product,ux}.md`: the binding line now states both halves. Product
  keeps its extra clause (framing may continue on a pending slug).
- `global/skills/multi-model-pipeline/SKILL.md` rule 10: rewritten as (a) exit 2 →
  continue for non-repo work, stop with one sentence + bind command for repo work, and
  (b) exit 3/4/5 → always stop repo work. Notes delegate's 2 → 9 mapping.
- `docs/dev/REPO-001-brief.md`: new "Policy: no binding never blocks; missing git stops"
  section, rewritten first-session flow with the exact wording, exit-code note
  (`delegate --edit` maps 2 → 9), enforcement points 1–3 updated.

## Tests

`global/bin/tests/test-delegate-fallback.sh`

- G3 rewritten: no binding + `--edit` → exit 9, no model, no `--out`, one-sentence reason,
  `repo-guard bind --profile nobind`, `--workdir <edited checkout>`, waiting line, task-log
  entry. (Was: skipped the guard and ran the step.)
- G9 new: no binding + read-only step in a directory outside any git worktree → exit 0,
  model ran, answer kept, no guard output at all.
- G10 new: no binding + `--edit` in a checkout with a known origin → bind command filled
  in with the real URL, derived slug and workdir.
- G11 new: two slugs bound, no `--project` → exit 9 with a `--project` hint, no model.
- Cases 17 and 20 (agy `--edit` alias rules) now pass `--no-guard`: they test alias
  gating, not the guard, and the fixture profile has no binding.

Results (real runs):

- `bash global/bin/tests/test-delegate-fallback.sh` → **140 checks, 0 failed, ALL CASES PASS**
- `bash global/bin/tests/test-repo-guard.sh` → **48 cases, 0 failed**

`repo-guard` itself is unchanged: no new exit codes, no behaviour change on check/bind.

## Open

- Ivan reviews and merges PR #18; nothing merged by the bot. PR #17 is closed as superseded.
