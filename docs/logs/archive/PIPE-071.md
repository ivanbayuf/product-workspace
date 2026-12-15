# PIPE-071 — symlinked repo paths + Hermes opencode.jsonc

## 2026-12-07 — Claude Code (claude-opus-5-5) — dev
Status: in-review
- Trigger: Hermes test-delegate-fallback.sh 14 fails (cases 56, 57, 58, 64, 65). Reproduced 13 on Mac by running from a symlinked path; same 13 on ff28b56 (pre-12-07), so not caused by today's merges. Hermes reaches product-workspace via the ~/code/product-workspace symlink.
- Real bugs fixed:
  1. guard_in_paths: an in-repo --in reached through a symlink was treated as outside the repo (refused when the repo has .env). Now a candidate is in-repo if its real path is.
  2. critique: file path was the symlink path while repo root is real, so rel stayed absolute (role inference / messages wrong). Now uses the real path (pwd -P); same for --prev. delegate --in vs --out check uses pwd -P.
  3. nopony_xdg: only read opencode.json; Hermes uses opencode.jsonc, so Product/UX OpenCode workers there still ran with ponytail (the pre-existing 14th fail). Now reads .jsonc (comments + trailing commas stripped outside strings).
- Tests: case 56/57 expectations use the real repo path; case 58 adjacency checks use the first --add-dir (path as given); case 64 +2 checks (jsonc config). test-delegate-fallback 361/0 from both the real path and a symlinked path; paperwork, war-room-round, newfile-guard, round-limit 33/0, repo-guard 53/0, pytest all pass.

## 2026-12-07 — Claude Code (claude-opus-5-5) — dev
Status: in-review
- Trigger: Heartbreak Define 2.1 draft (halibut). Orchestrator shell tool killed delegate 3× ("Unknown: ChildProcess.kill"): 2× at 123 s (no shell timeout set, 2-min default), 1× at 903 s (shell timeout 900 s, but agy-sonnet ran 284 s before its quota error, then agy-neon needed ~890 s; delegate --timeout 1200 was per model). The killed run's agy-neon kept writing unseen and finished a full draft at 15:31 that was never saved. agy Claude pool quota out until ~2026-12-13 (later calls fail in ~5 s, so no block change needed).
- Change:
  1. `--timeout` now covers the whole delegate call incl. fallbacks (first model gets it all; each fallback gets what is left; none left → "time limit used up"). Rule: shell-tool timeout = `--timeout` + 60 s (default 660 s), stated in `delegate --help` (the orchestrator reads it before calling) and app-AGENTS.md (replaces "≥600s").
  2. A killed delegate/critique stops its model(s): delegate runs the model as a background job + wait with a TERM/INT/HUP trap; run_limited's perl forwards TERM/INT/HUP to the model's process group.
- Tests: test-delegate-fallback case 67 (+6: whole-call limit, kill stops model and is reported) → 367/0 from real and symlinked paths; paperwork, war-room-round, newfile-guard, round-limit 33/0, repo-guard 53/0, pytest 86 pass. soulgen --out-dir check ok.

## 2026-12-07 — Claude Code (claude-opus-5-5) — dev
Status: done
- Merged PR #77 (e70097e) on Ivan's "merge"; Mac main pulled; soulgen --platform orca written + --check OK. Hermes: pull + soulgen hermes + rerun test-delegate-fallback.sh (expect 367/0).
