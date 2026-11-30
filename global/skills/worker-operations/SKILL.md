---
name: worker-operations
description: "Operational rules for running coding workers: macOS builds, CLI invocation quirks, RTK/Graphify token optimization, parallel-work and file-ownership rules, GitHub push policy."
version: 1.0.0
author: Ivan Bayu
license: MIT
metadata:
  hermes:
    tags: [workers, operations, macos, rtk, graphify]
    category: worker-operations
---

# Worker operations (build loop, CLI quirks, environments)

Operational content moved from the old worker-routing skill (Variant A, general profile). Lines that name a model or a chain were flagged in the routing audit, not moved here. Which model does which step is decided only by multi-model-pipeline.

## Parallel work while a long worker pass is running

- While a long worker pass is running on shared files, ship parallel work ONLY as NEW standalone files (new views, client extensions in their own file) — never edit files the pass is modifying; wire those new files into the in-flight files only after the pass lands, right before the build. An extension can reach another class's internal (non-private) members but not its private constants: re-declare the needed constants file-locally instead of editing the original file.
- **File-ownership batches (Ivan's "I want quality" call, 2026-11-18):** for revision batches spanning 2+ workers, assign END-TO-END file ownership instead of step-wise collaboration: each worker owns specific files and writes them whole; workers run in PARALLEL on disjoint files; a file two workers need gets ONE designated writer plus an orchestrator glue pass after all writers land (workers mark cross-owner symbols they must reference with `// ORCHESTRATOR-GLUE:` so the orchestrator adds them before the build). One owner per file keeps each worker's context small and its quality high — this beats a step-by-step handoff chain for batch work.

## GitHub push policy

- **GitHub push policy**: private repo `ivanbayuf/meeting-recorder` (commercial app; history verified key-free). Push ONLY on Ivan's explicit word — his default gate is 'the app is workable', which he can override himself ('just push, I want to fix it myself'); never push on a timer or every commit. The repo lives in the **SERVER mirror** (`/home/ubuntu/.hermes/profiles/general/cache/scratch/meetingrecorder`, branch `master`) — push from the server via `gh` (logged in as ivanbayuf, https protocol, no token file needed): commit → `git push origin master`. The Mac copy has **no** git (rsync excludes .git) — never attempt to push from the Mac; a fresh clone there is the sync method. Re-run the key-free scan (`grep -rn 'gsk_\|ntn_' Sources/`) before every push.

## Native macOS builds (Swift apps on Ivan's Mac)

- Ivan's Mac (M1 Pro 14", macOS Tahoe 26.x) is the only machine that can compile/run/test a native macOS app; this Linux server cannot. Code is text; only the build/test step needs the Mac.
- Loop: worker pass → push the project to the Mac (git or rsync) → compile/test there over SSH (Tailscale tailnet + Remote Login) → feed real xcodebuild errors back into the next worker pass. Never report a macOS build as done on the strength of server-side syntax checks — only a real xcodebuild run on the Mac counts.
- First connection: Ivan's Mac has Tailscale (his account) and Remote Login enabled; the server must join the same tailnet before the Mac is reachable. If Tailscale on the server isn't set up, that is step 1 of the session.
- After a fresh Xcode install on the Mac: run `sudo xcodebuild -license` (⌘+A, Return, twice) before the first build, or xcodebuild fails on licensing.
- Unsigned personal-use app: macOS TCC grants (microphone, screen recording, audio input) can be reset when the binary changes — if a media feature silently stops working after a rebuild, re-grant the permissions before suspecting the code.

## Worker invocation quirks (this server)

- **DeepSeek whole-file rewrites:** assemble the prompt in Python from disk (embed the FULL current file(s) + spec — never transcribe by hand), demand a strict output format (one fenced block per whole file; a second file as numbered blocks of EXACT current code followed by its replacement), save the raw response to a file, parse the fences with a regex, and grep every "exact current code" snippet against the file on disk before applying — the model sometimes quotes slightly stale code; apply verbatim-matching blocks, reconcile the rest by hand.
- Ivan's Claude Code has Emil Kowalski's skill pack installed at `~/.claude/skills/`; Claude Code sessions pick up user-level skills automatically, so design/motion finishing passes get Emil's rules without pasting them into the prompt. The pack differs per machine and gets renamed/updated over time (server had: animate, apple-design, write-swift, choreograph, review-animations, ui-ux-pro-max, impeccable; Mac had: animate-expo, choreograph, review-animations, accessibility-review, ponytail, ui-ux-pro-max — no write-swift). Run `ls ~/.claude/skills/` on the machine Claude actually runs on before naming skills in a prompt, and reference only names that exist there.

## Codex sandbox & pipeline-codex wrapper (this server)

- **`pipeline-codex` wrapper** (`/usr/local/bin/pipeline-codex <codex exec args...>`): sources `/etc/hermes/.env` (shared managed API keys, e.g. `OPENCODE_API_KEY` for provider fallbacks), then runs codex as the dedicated `codexrun` user (`sudo -u codexrun`, HOME=/home/codexrun) with cwd `/home/pipeline-work`. Pipeline Codex work goes through this wrapper, never as the ubuntu user.
- **Sandbox quirk**: `codex exec --sandbox read-only` FAILS on this server — the bundled bwrap cannot set up loopback networking. Do not fight it, do not install bubblewrap. Use `--sandbox danger-full-access` with the guard moved into the prompt: `codex exec --sandbox danger-full-access "STRICT REVIEW-ONLY..."` (review-only instruction is the guard). For WRITER passes (file-ownership model) the guard becomes the prompt's file scope — "you may ONLY modify <owned files>; do not touch the rest". Do NOT pass `-m gpt-5.1-codex` — ChatGPT-account Codex rejects it with 'model is not supported'; use the account default.

## Artifact handoff contract (preserved from pipeline-roles)

Artifacts are FILES, not context: downstream pipelines read them via `read_file`, never rely on conversational context from upstream. Absolute paths under `~/`, pattern `~/pipeline_<role>_<name>.<ext>`. Missing artifact = pipeline failure (verify with `ls -la ~/pipeline_*.md` after the run).

| Pipeline | Inputs (upstream) | Outputs (downstream) |
|----------|-------------------|----------------------|
| Product | — | `pipeline_product_spec.md`, `pipeline_user_stories.md`, `pipeline_acceptance_criteria.md` → Designer, Developer, QA |
| Designer | Product's 3 | `pipeline_design_spec.md`, `pipeline_design_tokens.json`, `pipeline_prototype.html` → Developer, QA |
| Developer | Designer's 3 + Product's 2 | `pipeline_implementation.py`, `pipeline_test_results.json`, `pipeline_implementation_report.md` → QA |
| QA | Developer's 3 + Product's 2 + Designer's 1 | `pipeline_test_plan.md`, `pipeline_test_report.md`, `pipeline_regression_findings.md` → Developer, Release |

Run/stage/attempt provenance for these handoffs is in `references/pipeline-execution-identity.md`.

## RTK + Graphify MCP Integration (Token Optimization)

**Every worker pass should use both RTK (command output compression) and Graphify MCP (code exploration) for ~90% token reduction.**

### RTK wiring per worker (verified 2026-11-30 on this server)

rtk 1.2.1 is installed for all four workers via `rtk init`. The binary lives at `/home/ubuntu/.local/bin/rtk` and is also copied to `/usr/local/bin/rtk` (root, 755) so a bare `rtk` resolves even under a minimal PATH like `/usr/bin:/bin`.

- **Claude Code** (`ubuntu`): `rtk init -g --opencode --auto-patch` registered the PreToolUse hook in `~/.claude/settings.json` (`rtk hook claude`), wrote `~/.claude/RTK.md`, and added the `@RTK.md` import to `~/.claude/CLAUDE.md`.
- **OpenCode** (`ubuntu`): the same run installed `~/.config/opencode/plugins/rtk.ts`. Confirm the load with `opencode debug config` (the plugin must appear under `plugin`); the rewrite path is argv, not JSON: `rtk hook opencode "git status"` → `{"command":"rtk git status"}`.
- **Antigravity / `agy`** (`ubuntu`): `rtk init -g --agent antigravity --auto-patch` → `~/.gemini/config/plugins/rtk/{hooks.json,plugin.json,rules/AGENTS.md}`. The real payload is `{"toolCall":{"name":"run_command","args":{"CommandLine":"..."}}}` and the answer is `{"decision":"allow","overwrite":{"CommandLine":"rtk ..."}}`; a `tool_input`-shaped payload returns a bare allow, so test with the toolCall shape.
- **Codex** (`codexrun`): `sudo -u codexrun env HOME=/home/codexrun rtk init -g --codex` writes `/home/codexrun/.codex/{hooks.json,RTK.md,AGENTS.md}`; `/usr/local/bin` was added to `pipeline-codex`'s PATH for this. The hook fires only when the payload carries `permission_mode`, otherwise the audit log records `skip:unsupported_permission_mode`. Codex does not resolve the `@RTK.md` include, so the RTK.md body is also appended to AGENTS.md inline.
- Skill awareness is separate from hooks: worker skill dirs get real copies, because `codexrun` cannot traverse `~/.hermes` (0700). Symlinks are fine for `~/.claude/skills/`; use `cp -r` plus `chown -R codexrun:codexrun` into `/home/codexrun/.codex/skills/`.
- Verify installs non-destructively with `rtk init --show` and `rtk init ... --dry-run`; `rtk hook check <cmd>` shows the intended rewrite. `RTK_HOOK_AUDIT=1` writes `~/.local/share/rtk/hook-audit.log` and is the fastest way to see why a hook skipped.

### Graphify MCP for Code Exploration

Workers should query the graph instead of reading files:

```
# Instead of reading 30 files:
# Use mcp_graphify_query_graph "How does AudioRecorder connect to NotionClient?"
# Use mcp_graphify_shortest_path "AudioRecorder" "NotionClient"
# Use mcp_graphify_get_node "AudioRecorder"
```

### Combined Worker Prompt Template

```
Fix the issues in AudioRecorder.swift:
1. Use `rtk xcodebuild -scheme MeetingRecorder` to verify build
2. Use `rtk git diff` to see changes
3. Use `mcp_graphify_query_graph` to understand related code
4. Use `mcp_graphify_shortest_path` to trace connections
```

### Token Impact

| Without Optimization | With RTK + Graphify |
|----------------------|---------------------|
| Read 30 files: ~40K tokens | Graphify queries: ~2K tokens |
| `cargo test` output: ~20K tokens | `rtk cargo test`: ~4K tokens |
| **Total: ~60K+** | **Total: ~6K** |
| **Savings: ~90%** |

### Pitfalls

- **Hook mode only for supported agents** — DeepSeek API, custom scripts, `delegate_task` need manual `rtk` prefix
- **RTK compresses stdout/stderr only** — not file reads, HTTP responses, or internal reasoning
- **Graphify MCP requires gateway restart** to discover tools — configure `mcp_servers` in all profiles, then restart
- **Graph path must be absolute** in MCP config — relative paths resolve from Hermes working directory
- **Incremental updates** — `graphify update .` after code changes; MCP auto-reloads on next tool call
