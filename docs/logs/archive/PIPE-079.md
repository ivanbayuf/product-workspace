# Task log: PIPE-079

## 2026-12-08 · dev · claude-opus-5-5 · gem-app: loosen limits; delegate cut-off rule; research --web
- Found: Heartbreak 2.2 UX #1 (Hermes) skipped gem-app silently. The brief said "search the web", so it was a web step, and its inputs were ~316 KB, over the 60 KB limit. The 540s budget was split agy 272s → agy-neon 136s → claude, and Hermes's 420s shell cap killed claude. The orchestrator then re-ran claude alone (no chain). The chain also had no `--web`, so the claude fallback couldn't search.
- Found: a live test shows `gemini-app search` refuses any prompt over 16 KB in total, system text included (NATIVE_SEARCH_PROMPT_TOO_LARGE; CLI src/openai-contract.mjs:361). So the planned system-file route is impossible, and the old 60 KB limit let 16–60 KB steps fail instantly.
- Did: delegate: gem-app has no gap and no daily cap (one call at a time stays); web steps skip gem-app when prompt + inputs exceed 16 KB (checked once the prompt is built); Product/UX web steps need --redacted for gem-app too (same guard as claude --web); a gem-app quota error blocks it until Google's own reset (read from `gemini-app quota --json`, 5h if unreadable) instead of 30m. models.env: GEM_APP_DAILY_CAP and GEM_APP_MIN_GAP removed. SKILL.md: research always passes `--web --redacted` and `--timeout 1200`; gem-app line updated. app-AGENTS.md: shell limit below --timeout+60 → run in background and wait; a cut-off call is re-run as the same command, never one model alone. Test case 69 updated.
- Decided: Ivan: "go" (2026-12-08) on the reviewed plan; system-file part dropped per agreement after the failed test.
- Status: in review

## 2026-12-08 · dev · claude-opus-5-5 · merged
- Did: PR #85 merged on Ivan's "merge"; Mac main pulled; soulgen --platform orca + --check OK (app-AGENTS changed). No skills-vendor change. Hermes pulls and regenerates itself.
- Status: done
