# Task log: PIPE-072

## 2026-12-07 17:55 · dev · claude-opus-5-5 · delegate time budget, agy hang, permissions
- Read: Bug Checker findings (Discover/Define 2.1 delays), opencode.db, orca-kit runs, heartbreak docs/logs/define-2-1.md
- Did: delegate: while a fallback is left a model keeps back min(half, 300s) of what is left; timeouts are not retried; out of time parks at once (no 0s fallbacks). run_limited watch file: agy stops 5s after the finish marker (delegate + critique). SKILL.md: timeout rule + commands/tests need --edit. Local (not in repo): OpenCode external_directory allows skills/handoff/runs folders; agy Claude pool blocked until 2026-12-13 08:38 WIB.
- Found: 16:38 Define 2.1 step: agy used the whole 900s, fallbacks got 0s (PIPE-071 regression). Critique duplicate already fixed by PIPE-064; ponytail footer by PIPE-063; shell kills by PIPE-071.
- Decided: —
- Next: Ivan reviews PR
- Status: in review
