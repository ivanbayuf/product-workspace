# Controlled consumer edits

Gemini can propose structured edits with `delegate --edit` when the operator opts in with
`CONSUMER_EDIT_ENABLED=1`. Muse stays read-only. ChatGPT SIWC stays disabled. Native edits and
both model profiles use their existing routes.

1. Start with a clean linked worktree. Select the tracked files and an existing Node test file.
   Call `delegate gem-app "<task>" --edit --edit-files file.mjs --edit-test file.test.mjs
   --task TASK-ID --out /private/path/proposal.json`.
2. Inspect the proposal and its exact before/after content. After the user approves the proposal
   and base commit, repeat the call with a new external `--out` and add `--edit-patch <proposal.json>
   --edit-approve <approved SHA-256>`. An orchestrator must wait for the user's approval.
3. The approved patch is tested in a disposable snapshot with network isolation and a clean
   environment. The only test runner in this release is Node's built-in runner. Linux needs
   Bubblewrap with unprivileged user namespaces. macOS needs `sandbox-exec`. The step fails
   if the sandbox or tests fail.
4. An independent `delegate --review-of gem-app` call must pass before writes to the real
   checkout. The operator can pin `CONSUMER_EDIT_REVIEWER` to `claude` (default), `codex`, or
   `agy-sonnet` when it is routed to verified Claude Sonnet. This review runs with no fallback.
   A new proposal requires a new approval after any rejection or base change.

This path supports existing UTF-8 files in clean linked worktrees. It rejects symlinks and
submodules, explicit capabilities and fallbacks, and critical work. The proposal and result
must remain outside the checkout. Apply output is a summary and the working tree stays
uncommitted for normal review. The pipeline applies its existing operator data restrictions.
