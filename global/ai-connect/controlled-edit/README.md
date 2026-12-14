# Controlled consumer edits

Gemini (`gem-app`) and Muse (`muse-app`) can propose structured edits (controlled code writing
and bug fixing) with `delegate --edit`. For Gemini this is on by default (Ivan, 2026-12-12; turn it off with
`CONSUMER_EDIT_ENABLED=0` or `GEM_APP_OFF=1`). Muse is on by default only in the personal repos listed in `MUSE_PERSONAL_REPOS` (Ivan, 2026-12-13; the whiteboard practice app is for sale and is never listed), where those opt-ins are set for it. Anywhere else Muse needs the operator to opt in with `CONSUMER_EDIT_ENABLED=1` and additionally requires `MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1`
(explicit personal, non-commercial use and caller attestation of no unauthorized third-party or
proprietary data; `MUSE_SENSITIVE_DATA=1` is rejected at preflight; Hermes remains the sole Muse
credential owner). ChatGPT SIWC stays disabled. Native edits and both model profiles use their
existing routes. Note: Apache 2.0 licensing on the vendored Muse client code is separate from
Muse service/token authorization under the [Muse Gadget SDK Token Terms of Use](https://gadgets.muse.ai/sdk-terms).

1. Start with a clean linked worktree. Select the target files (`--edit-files`, tracked or new) and
   optionally an existing Node test file (`--edit-test`; omit `--edit-test` for docs, Markdown,
   configs, or non-Node code).
   Call `delegate gem-app "<task>" --edit --edit-files file.mjs [--edit-test file.test.mjs]
   --task TASK-ID --out /private/path/proposal.json` (or `gem-app-hydrogen` / `muse-app` with
   `MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1`).
   You can also invoke `--tier product|ux|ui|dev|bug-light|bug-normal --edit --in <file> ... --task TASK-ID --out <summary>`
   inside a clean linked worktree: `delegate` derives `--edit-files` from `--in`, runs the eligible
   consumer editor (`gem-app`, `gem-app-hydrogen`, or `muse-app`) through controlled edit, and falls
   back cleanly to `codex`/`agy` when ineligible or if the controlled edit fails.
2. Inspect the proposal and its exact before/after content. After the user approves the proposal
   and base commit, repeat the call with a new external `--out` and add `--edit-patch <proposal.json>
   --edit-approve <approved SHA-256>`. Or add `--edit-auto` to the first call (Ivan, 2026-12-13): the
   pipeline approves its own proposal (kept at `<out>.proposal.json`) and applies it in the same call,
   with steps 3 and 4 still gating the write. Without `--edit-auto`, an orchestrator waits for approval.
   Add `--edit-commit` (optionally `--edit-commit-msg "<msg>"`), `--edit-push`, or `--edit-pr` to
   commit the applied files + task log on the worktree branch, push the branch to `origin`, and open
   a PR via `gh` (never auto-merges; G1).
3. When `--edit-test` is provided, the approved patch is tested in a disposable snapshot with network
   isolation and a clean environment. The only test runner in this release is Node's built-in runner.
   Linux needs Bubblewrap with unprivileged user namespaces. macOS needs `sandbox-exec`. The step fails
   if the sandbox or tests fail. When `--edit-test` is omitted, step 4 (independent cross-family review)
   still gates the write.
4. An independent `delegate --review-of <author>` call must pass before writes to the real
   checkout. Reviewers follow the checker rule (`CONSUMER_EDIT_REVIEWERS` in `models.env`:
   `gem-app-hydrogen`, `muse-app`, `agy-sonnet`, `claude`), skipping the family of whoever actually
   wrote the patch, and Muse only where it may run. `CONSUMER_EDIT_REVIEWER` pins one reviewer.
   Editors are `gem-app`, `gem-app-hydrogen` and `muse-app`. Backups stay in the same model family: when a Gem app model
   doesn't finish its proposal, Gemini neon on Agy (`agy-neon`, `CONSUMER_EDIT_BACKUP` overrides,
   empty turns it off) proposes instead and the proposal records it as `author`. When `muse-app` fails or is
   busy, `gem-app` proposes instead (Ivan's order for writing code: Muse, then Gem app, then luna, which the
   caller runs itself when both fail); `CONSUMER_EDIT_BACKUP` overrides and empty turns it off. When a reviewer
   doesn't finish, the next one in the list reviews. A failed review is final and never moves to the backup. A new
   proposal requires a new approval after any rejection or base change. The check reviews correctness, security and whether the patch does what the task asks, and it counts as
the change's review in the pipeline (SKILL.md Principle 2, SPEED-001). One `--timeout` covers the whole edit (editor,
backup, tests and reviewers); while another call can follow, a call keeps back half of what is left (at most 300s).

This path supports UTF-8 text files in clean linked worktrees. A path in `--edit-files` that isn't
tracked is a new file: it must not exist yet, its parent folders must be plain folders inside the
worktree, and the worker creates it with one empty `<<<SEARCH>>>` block (missing folders are made
and removed again on rollback). It rejects symlinks and
submodules, explicit capabilities and fallbacks, and critical work. The proposal and result
must remain outside the checkout. Apply output is a summary and the working tree stays
uncommitted for normal review unless `--edit-commit`, `--edit-push`, or `--edit-pr` is passed. The pipeline applies its existing operator data restrictions.
