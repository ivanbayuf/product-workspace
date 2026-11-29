# Task log: PIPE-017

## 2026-11-29 13:08 · dev · antigravity (Gemini 4 Hydrogen High) · Extend todo.py across Orca repos, Orca bots, and all GitHub projects
- Read: `AGENTS.md`, `global/scripts/todo.py`, `global/scripts/test_todo.py`, `global/bots/todo.md`, `global/process/task-logs.md`, `global/process/dev.md`, `global/scripts/tasklock.py`, `indexes/tasks.json`, `.pipeline/plans/backlog.md`, plus repo layouts/logs in `heartbreak-recovery`, `meeting-transcriber`, `portfolio-rebuild`, `opencode-memory`, and `gh` / `orca` CLI schemas (`c1541d2`)
- Did: Extended `global/scripts/todo.py` to discover local repos dynamically (`orca repo list --json`, `TODO_REPOS`, and sibling `.git` fallback when `orca` is absent), scan `tasks.json` + `docs/logs/*.md` + `.pipeline/plans/backlog.md` uniformly across repos with `[project]` labels, surface open / `needs-you` / `waiting` Orca bot items (`orca bot list --json` + `orca bot item list`), query all non-archived GitHub repos via `gh api graphql` (for remote-only repos plus open PRs and issues), keep `reconcile_completed` and `unpushed_notice` safe across projects, and handle non-UTF-8 logs and missing CLIs gracefully; updated `global/bots/todo.md` with Orca vs Hermes behavior; expanded `global/scripts/test_todo.py` from 5 to 11 offline unit tests → `ivanbayuf/todo-all-projects`
- Found: `python3 -m pytest global/scripts/ -v` passed 32/32 tests (11/11 in `test_todo.py`); `python3 global/scripts/todo.py digest` and `python3 global/scripts/todo.py --root /Users/ivanbayu/code/product-workspace digest` both rendered concise multi-project digests covering `product-workspace`, `heartbreak-recovery`, `portfolio-rebuild`, Orca `To Do #2`, and open GitHub PRs.
- Decided: Matched local repos to GitHub repos via `origin` slug so locally checked-out repos (e.g. `opencode-memory` → `ivanbayuf/markdown-memory-orca`) are not double-scanned, and gated sibling directory scanning on `orca` unavailability so unregistered scratch repos (e.g. `~/code/smoke-test`) do not add noise on Orca laptop while still helping on Hermes VPS.
- Next: Ivan reviews and merges PR on `ivanbayuf/todo-all-projects`; after merge, Hermes VPS pulls `origin/main` (and runs `gh auth login` or sets `TODO_REPOS` if remote/sibling coverage is wanted without `gh`).
- Status: in_review

## 2026-11-29 13:18 · dev · antigravity (Gemini 4 Hydrogen High) · Switch digest commands in global/bots/todo.md to --sync
- Read: `global/bots/todo.md`, `global/scripts/todo.py`, `docs/logs/PIPE-017.md` (`e4d15b1`)
- Did: Updated interactive digest and daily schedule commands in `global/bots/todo.md` from `digest --pull --sync` to `digest --sync` (which already pulls when clean and pushes auto-completed `indexes/todos.md` changes to `origin/main`).
- Found: `python3 -m pytest global/scripts/ -v` passed 32/32 tests.
- Decided: Use `digest --sync` consistently across interactive and scheduled runs per Ivan's request.
- Next: Ivan reviews and merges PR #8 (`ivanbayuf/todo-all-projects`); Hermes VPS pulls `origin/main` after merge.
- Status: in_review

## 2026-11-29 15:08 · dev · antigravity (Gemini 4 Hydrogen High) · Deduplicate sibling clones sharing a GitHub slug and close PIPE-017
- Read: `global/scripts/todo.py`, `global/scripts/test_todo.py`, `docs/logs/PIPE-017.md` (`64354d7`)
- Did: Added `by_slug` deduplication in `discover_local_repos` in `global/scripts/todo.py` so separate clones of the same GitHub repo (e.g. `product-workspace` and `pipeline-skill-master` on VPS) are not scanned twice or mislabeled in GitHub PR output; added regression test in `global/scripts/test_todo.py`.
- Found: `python3 -m pytest global/scripts/ -v` passed 33/33 tests (12/12 in `test_todo.py`).
- Decided: Deduplicate in `discover_local_repos` (keeping `root` / first match) rather than patching labels only in `fetch_github_state`, fixing duplicate tasks, doubled backlog counts, and PR labels together.
- Next: Ivan merges PR and runs `git pull` on Hermes VPS.
- Status: done
