# LUNAXGEM-007 · Luna → Gem → delegate

## 2026-12-13 · dev · claude opus · Luna hands work to Gem, Gem's delegate goes straight to the bot
- Ask: Ivan, "i want luna > gem > delegate build", "make it lean". Fixes the misread in LUNAXGEM-006, which removed Gem entirely when only Luna's second turn was meant to go.
- Did: gem-app-bridge server.mjs. With GEM_BRIDGE_THINK=1, Luna gets a hidden gem_think tool on "auto" turns that carry client tools. When Luna calls it, Gem (gemini-hydrogen) gets the task and replies with one `delegate <worker> "<instructions>" --out <file>` line, and the bridge returns it as a call to the client's shell tool (the first tool with a string `command`). Luna gets no second turn. A question from Gem goes to the user as text. If Gem fails, refuses or writes an unsafe line, Luna answers alone. isSafeDelegateLine accepts one line only: no newline, $ or backtick, and no ; | & < > outside double quotes.
- Why a text line: Gem would not write tool calls ("shell tool execution is unavailable on this turn") but did write the right delegate command as text.
- Tests: node --test → 29 pass, 2 fail (the same 2 hermes-refresh tests fail on main). New test: handoff with and without streaming, Gem question, Gem failure/unsafe/refusal → one Luna fallback round.
- Live (Mac, spare port 41999, not the running bridge): "hey" → Luna alone, 1 s. PRD → delegate claude, 14 s. Typo fix → delegate codex, 10 s. Competitor research → delegate gem-app, 11 s.
- Not checked: the shell tool name and its `command` field in the real Orca and Hermes tool lists (the test used a `bash` tool with `command`).
- Hosts: GEM_BRIDGE_THINK=1 is already set in both run-bridge.sh files, so a merge turns this on for Orca and Hermes at once.
- Status: review (see benchmark below)

## 2026-12-13 21:33 · dev (delegated) · claude sonnet · Follow the instructions at the top of the attached file and score all 16 items.
- Read: /private/tmp/claude-501/-Users-ivanbayu-code-product-workspace/dee0e274-13f6-4cc9-80dc-472b1c40db03/scratchpad/judge-in.md
- Did: wrote → /private/tmp/claude-501/-Users-ivanbayu-code-product-workspace/dee0e274-13f6-4cc9-80dc-472b1c40db03/scratchpad/judge-out.md (2150 bytes, 17s)
- Found: r0c4  A=5  B=2  winner=A  A writes to the requested docs/prd/habit.md via --out;
- Decided: —
- Next: dev owner reviews /private/tmp/claude-501/-Users-ivanbayu-code-product-workspace/dee0e274-13f6-4cc9-80dc-472b1c40db03/scratchpad/judge-out.md and continues the pipeline
- Status: done
- Round: edit claude -> /private/tmp/claude-501/-Users-ivanbayu-code-product-workspace/dee0e274-13f6-4cc9-80dc-472b1c40db03/scratchpad/judge-out.md

## 2026-12-13 · dev · claude opus · Benchmark: Luna alone vs Luna → Gem → delegate
- Ask: Ivan, "benchmark it which is faster and more accurate", "pass the routing rules to gem too", "compare the instruction quality too".
- Did: the same branch code on two spare ports, GEM_BRIDGE_THINK=0 vs =1. 12 messages (4 chat, 8 work), 2 runs each, order alternated, same orchestrator system prompt with routing rules. Gem now gets the client's system instructions (first 20k chars).
- Speed: chat median 1.35 s (Luna) vs 1.55 s (Gem). Work median 2.45 s vs 11.6 s (max 3.8 vs 14.0).
- Routing: chat 8/8 both. Work 14/16 (Luna) vs 15/16 (Gem). Luna once read README itself instead of delegating the typo fix. On "review the PRD" both picked gem-app instead of gem-app-hydrogen, both runs. Gem handed off 15/16; once Luna delegated directly.
- Instruction quality (blind A/B, judge claude, 1-5): Luna 57, Gem 59. Wins: Luna 5, Gem 4, ties 7. Gem won by keeping the user's save path in --out (Luna sent it to /tmp twice). Luna won by being leaner where Gem padded or invented requirements.
- Decided: — (Ivan decides)
- Status: review

## 2026-12-13 21:41 · dev (delegated) · claude sonnet · Follow the instructions at the top of the attached file and score all 8 items.
- Read: /private/tmp/claude-501/-Users-ivanbayu-code-product-workspace/dee0e274-13f6-4cc9-80dc-472b1c40db03/scratchpad/judge2-in.md
- Did: wrote → /private/tmp/claude-501/-Users-ivanbayu-code-product-workspace/dee0e274-13f6-4cc9-80dc-472b1c40db03/scratchpad/judge2-out.md (1380 bytes, 13s)
- Found: r0c1  A=3  B=4  winner=B  Neither names the typo "teh"; B writes output to /tmp,
- Decided: —
- Next: dev owner reviews /private/tmp/claude-501/-Users-ivanbayu-code-product-workspace/dee0e274-13f6-4cc9-80dc-472b1c40db03/scratchpad/judge2-out.md and continues the pipeline
- Status: done
- Round: edit claude -> /private/tmp/claude-501/-Users-ivanbayu-code-product-workspace/dee0e274-13f6-4cc9-80dc-472b1c40db03/scratchpad/judge2-out.md

## 2026-12-13 · dev · claude opus · READ action for Gem + benchmark
- Ask: Ivan, "try option 1 with read and delegate actions".
- Did: Gem may now answer `READ <relative path>` (max 3 per job). The bridge sends it to the client's shell tool as `head -c 20000 -- '<path>'` and keeps the job by call id. When the client returns the file, the next request goes to Gem with the file, not to Luna. Paths must start with a letter, digit or underscore and use only letters, digits, _ . / - with no `..`; anything else falls back to Luna. New test: READ round trip and unsafe paths. node --test → 30 pass, 2 fail (same hermes-refresh 2 as main).
- Benchmark (sandbox repo; harness runs read-only commands, records delegate lines; 5 messages × 2 runs × 2 modes): Gem used READ 2/8, both on "implement the next unchecked item". Work median ~2.4 s (Luna) vs ~14 s (Gem), max 30 s with a read. Blind quality, judge claude: Luna 26, Gem 32; wins Gem 4, Luna 2, ties 2. One Luna 1-score was the harness stopping `cat && printf && ls` (printf not on its safe list); without that item, Luna 25 vs Gem 27. Gem's clear win: naming the exact next plan item after reading it. Neither named the exact README typo.
- Status: review

## 2026-12-13 21:56 · dev (delegated) · claude sonnet · Follow the instructions at the top of the attached file and score all 20 items.
- Read: /private/tmp/claude-501/-Users-ivanbayu-code-product-workspace/dee0e274-13f6-4cc9-80dc-472b1c40db03/scratchpad/judge4-in.md
- Did: wrote → /private/tmp/claude-501/-Users-ivanbayu-code-product-workspace/dee0e274-13f6-4cc9-80dc-472b1c40db03/scratchpad/judge4-out.md (2250 bytes, 18s)
- Found: r0c0  A=5  B=5  winner=tie  Both are fine, friendly greetings.
- Decided: —
- Next: dev owner reviews /private/tmp/claude-501/-Users-ivanbayu-code-product-workspace/dee0e274-13f6-4cc9-80dc-472b1c40db03/scratchpad/judge4-out.md and continues the pipeline
- Status: done
- Round: edit claude -> /private/tmp/claude-501/-Users-ivanbayu-code-product-workspace/dee0e274-13f6-4cc9-80dc-472b1c40db03/scratchpad/judge4-out.md

## 2026-12-13 · dev · claude opus · Trials: Gem starts with Luna; Gem in front
- Ask: Ivan, "try this" (start Gem at the same time as Luna), then "build it as a trial and benchmark" (Gem answers, Luna does tool steps in the background, Gem delegates directly).
- Parallel start: no real gain (no-read median 12.6 → 12.0 s; reads 21–30 → 17–20 s). The unused Gem call on chat messages blocked the gem-app queue. Reverted, not committed.
- Gem front (GEM_BRIDGE_FRONT=1, off by default): on a fresh user message Gem and Luna start together. A Luna tool step that is not delegate goes out at once. Otherwise the user gets Gem's reply, or Gem's delegate line run directly. Later tool rounds stay Luna's. If Gem fails or is unsafe, Luna's reply is kept. New test; node --test → 31 pass, 2 fail (the same 2 hermes-refresh as main).
- Benchmark (sandbox, 10 messages × 2 runs; Luna alone vs Gem front): chat median 1.85 vs 5.6 s; questions needing a read 4.25 vs 4.15 s (Luna's read wins in both); work 2.35 vs 12.1 s (max 3.7 vs 28.1 s, queue behind dropped Gem calls). Blind quality (judge claude, 1–5): chat 40 vs 37, questions 20 vs 17, work 28 vs 21. Wins: Luna 9, Gem front 1, ties 10. Gem front lost points by delegating a simple question, long chat answers, and --out paths that would overwrite the file being edited. One chat point was lost for using "Ivan", which the Gem prompt supplies. Both had harness STOPs (commands with ; or printf).
- Status: review
