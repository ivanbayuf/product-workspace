**Files changed:**
- [app-AGENTS.md](file:///Users/ivanbayu/orca/workspaces/product-workspace/notion-push-template/global/standards/app-AGENTS.md#L50) — added the clause `; Use the Project Template page structure for the pages you update,` immediately after `unless asked to change the structure` in the `Product / UX "push" (Notion + git)` bullet.
- [NOTION-LOG-002.md](file:///Users/ivanbayu/orca/workspaces/product-workspace/notion-push-template/docs/logs/NOTION-LOG-002.md) — appended a `Dev` entry recording the model (`Gemini 4 Hydrogen (Medium)`), inputs read, change made, and next step.

**Verification:**
- Ran `git status --short && git diff`, confirming only `global/standards/app-AGENTS.md` (+1/-1 line) and `docs/logs/NOTION-LOG-002.md` (untracked/modified) were touched, with no other wording, sections, tables, or callouts changed.

**Left open:**
- Diff review, task-lock release, commit, and merge/approval remain with the orchestrator and user.

Skipped automated tests (doc-only rule change); risk: the added clause uses a semicolon before capitalized `Use` to preserve your exact phrasing verbatim.
