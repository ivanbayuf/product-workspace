# Task log: PIPE-066

## 2026-12-06 23:40 · Claude Code (user: "apply agy high on dev pipeline only … and also apply your previous suggestion too") · Dev uses agy not agy-med; faster reviews; no edits on product-workspace main
- Read: War Room tab timeline (WAR-001, 22:39:55 go → 16+ min): agy-neon review 8 min with no `--in` (worker searched two repos, whole files); agy-med build failed review → extra fix rounds; work ran from the Heartbreak tab and edited the product-workspace main checkout on `main`; orchestrator read soulgen/Orca.app itself.
- Did:
  - SKILL.md: Dev small-feature + fix-loop fallbacks `agy-med` → `agy`; Minor fallback `agy` for Dev/product-workspace (`agy-med` stays for UI); bug-table Medium row is UI only (Dev/product-workspace: non-Minor → High `agy`); product-workspace routing is Minor (glm-flash) / High (agy) / Critical ★, no Medium; start product-workspace work from a product-workspace tab in a worktree.
  - SKILL.md Dev rules: read-only reviews via `delegate` get the changed files + a diff as `--in`, review only the change.
  - `delegate`: warns on a read-only review step with no `--in`; `--edit` refuses the product-workspace main checkout on `main`; a step run from another repo that changes the main checkout fails with a move-to-worktree message (docs/logs and indexes/todos.md ignored).
  - app-AGENTS.md orchestrator scope: "reading code/config to plan a build is research: delegate it".
  - Removes: agy-med from Dev and product-workspace (user agreed). Kept: agy-med for Small UX research and UI Medium fixes.
- Checks: test-delegate-fallback 359 passed (new case 66); newfile-guard pass; repo-guard 53/0; round-limit 33/0; pytest 86 passed; soulgen orca temp-dir generate + `--check` OK (new orchestrator line in SOULs).
- Next: user merges; soulgen on Mac main; Hermes pulls/regenerates.
- Status: ready for merge

## 2026-12-06 23:16 · Claude Code · close
- PR #68 merged to main with user approval; Mac main pulled (live `delegate` via ~/.local/bin); soulgen --platform orca + --check OK (app-AGENTS.md changed). Hermes pulls/regenerates itself.
- Status: done
