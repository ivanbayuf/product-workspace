# Invoking worker models headless

Practical patterns for calling the worker models (claude, codex, agy, OpenCode Go models) from the orchestrator during a pipeline step.

## OpenCode Go models (ds-flash, glm-flash, luna-oc) via HTTP API

- Endpoint `https://opencode.ai/zen/go/v1/chat/completions`, header `Authorization: Bearer $OPENCODE_API_KEY` plus `x-opencode-session: hermes-pipeline`. Model IDs are UNPREFIXED: `deepseek-v4.1-flash`, `glm-5.3-flash`, `gpt-5.6-luna`.
- Send `"reasoning_effort": "low"` and `"max_tokens": 32768` — without them reasoning models exhaust the token budget and return empty content.
- Invoke with a generated payload FILE fed to curl via `<<EOF` heredoc, not by quoting the prompt inline — long prompts with JSON/code inside break shell quoting.
- Retry on `ConnectionResetError` / connection reset: one reset on a large response is transient, a retry succeeded every time so far.
- If a worker's DIFF comes back truncated mid-hunk or malformed, do not ask it to 'continue the diff' — it repeats the same malformed hunk. Ask for the complete fixed FILE instead, verify it compiles/behaves, then generate the pending diff yourself from the two versions. The worker still authors the change; the diff is presentation.
- NEVER send a worker only a code SLICE when asking it to output a full corrected file: it hallucinates the unseen parts and silently drops most of the file (an 8KB response vs a 17KB original). Send the COMPLETE source and require byte-for-byte fidelity elsewhere; verify with a full-file diff before accepting.

## Headless diffs (claude example)

- `claude -p "<task>" --permission-mode plan` runs read-only: good when a step must PROPOSE a diff without touching files. State in the prompt: output ONLY the unified diff, do not write/edit files.
- Verify afterwards with `git status --short` that the worker changed nothing.

## Independent test workers

- Give the test-writing worker the SOURCE file and the required coverage areas only — never your own scratch tests; seeing them defeats the independence check.
- Tests need pytest (`python3 -m pip install pytest` if absent); run with `python3 -m pytest <file> -q`.
- Verify the tests are non-trivial before trusting a green run: list test names and confirm each required area has a test that exercises it, not one that passes vacuously.

## agy headless invocation

- `agy --model <gemini-4-hydrogen-medium|gemini-4-hydrogen-high> -p "<task>" --mode accept-edits --dangerously-skip-permissions --output-format text` for any step where `agy-med` (Medium UI fixes) or `agy` (High UI fixes, UI #6 complex screens, Dev #1/#2 fallback) must EDIT files. Without `--dangerously-skip-permissions`, headless mode auto-denies the command/tool permission and agy silently produces no output — the run looks like an empty result, not an error.
- Read-only `agy` steps (`agy-med` research, `agy` read-only, `agy-neon` = `gemini-4-neon-high`, `agy-carbon` = `gemini-4-carbon-high`) run with `agy --model <id> --mode plan --dangerously-skip-permissions --print "<prompt>"` so `read_file` succeeds headlessly while keeping files read-only.
- Call HTTP workers through `curl` from a subprocess, not python `urllib` — urllib to the same endpoint has been rejected with HTTP 403 while curl with identical headers succeeded.

## Fix loop protocol (test failures)

- Triage each failing test as TEST BUG or CODE GAP before fixing anything: wrong CLI flag shapes, missing required args, or keys that violate the documented format are test bugs; behavior the code genuinely lacks is a code gap.
- Send test-bug failures back to the SAME worker that wrote them, with the exact pytest failure text and the documented interface shapes it must use — it corrects its own helper/format mistakes far faster than rewriting the tests yourself. Keep the round budget; do not widen scope.
- Delegate code-gap fixes to `glm-flash` (the fixer per Standing Rule #9 — never edit source files directly as the orchestrator), then rerun the full suite (worker tests + your scratch tests) before declaring the round closed. `ds-flash` builds new features and screens only; it never receives fixes on existing files and never sits in a fix fallback list.

## Passing JSON arguments to pipeline-log.py

- Invoke via subprocess with a LIST of args (`subprocess.run([...])`), never a shell one-liner: shell quoting strips inner double quotes and JSON args arrive mangled (`Expecting property name enclosed in double quotes`).
- `--inputs`, `--outputs`, `--set-state` take JSON; `--changed-refs` / `--marked-stale` accept JSON arrays or comma lists.

## Simulation hygiene

- In a dry run or simulation, park/resume/append-run calls are still real tool calls against a scratch `.pipeline` (temp dir), never the project's `.pipeline`.
- Keep the scratch run's state/runs separate: state.json seeded with used run_ids is what exercises the id-uniqueness path.

## Test-worker hygiene
- Never let a worker hard-code an absolute scratch path (e.g. /tmp/fixcand/...) as the
  script source in tests: the suite then passes against the WRONG file and both fix and
  original "pass" (vacuous). Require `Path(__file__).with_name("pipeline-log.py")`.
- Prove tests non-vacuous before trusting green: run the suite against the PRE-fix file
  too — exactly the bug-targeting tests must fail there.
- Reviewer premise-check: a reviewer's "this will be rejected" claim may be empirically
  wrong (e.g. run-id validation exists only on park/resume, not append-run). Verify by
  running the CLI before acting on the finding; fix the hygiene, downgrade the finding.

## Worker smoke test (aliased workers, one prompt each)

- For each alias in SKILL.md section 1, send one tiny prompt (`Reply with the word OK`), record call works / fails / skipped plus duration, and log every call with pipeline-log.py append-run (state key `smoke.call/<alias>`).
- OPENCODE_API_KEY is in /etc/hermes/.env, NOT in the subprocess environment — extract it (regex over the file) before any curl call or the request is sent with a Bearer of 'None'.
- agnes and nemotron are logged as `skipped (not set up)`, never called.
- claude headless needs stdin closed (STDIN.DEVNULL) or it prints a 3s 'no stdin data' warning; codex needs `exec --skip-git-repo-check` or it fails on untrusted directory before reaching the API.

## Standing fallbacks (Ivan, updated 2026-11-29)

- Until `codex` resets (~2026-12-15 15:24):
  - Non-PII / redacted `codex` steps (`Product #4` PRD merge, `Dev #3` review, `UX #5` Big `--redacted`) use `agy-neon` (`gemini-4-neon-high`), and standard `--redacted` `UX #5` uses `agy` (`gemini-4-hydrogen-high`).
  - Raw-PII `UX #5` merges and `Path B` / `fix` on unredacted PRD/UX docs use `luna-oc`. Log: `fallback: <alias> (standing, codex quota)`. No park, no ask. After the reset, try `codex` first again (and split Product #4 / Dev #3 with `agy-neon`) and tell Ivan it is back.
- `agnes` and `nemotron` are NOT SET UP — never recommend them until Ivan provides a call path.
- Reset times that cannot be queried print as "reset time unknown".

## Implemented fixes in pipeline-log.py

- State-key ITEM component allows one dot: keys like `ui.4/tokens.json` are valid (`ITEM_COMPONENT_RE = ^[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)?$`); phase/step stay strict.
- append-run OVERWRITES run_id and time on existing state entries, so a resumed entry always carries the completing run's ID.

## Token-efficient exploration (RTK + Graphify)

- Prefix shell commands with `rtk` (`rtk xcodebuild -scheme <app>`, `rtk git diff`, `rtk cargo test`) so the worker sees compressed stdout/stderr instead of raw build/test output — this is what keeps a build-loop pass inside a sane token budget.
- For code exploration, point workers at the Graphify MCP tools instead of reading many source files: `mcp_graphify_query_graph "<question>"` for scoped subgraphs, `mcp_graphify_shortest_path "<A>" "<B>"` for relationships, `mcp_graphify_get_node "<Name>"` for one symbol.
- Keep the graph current: `graphify update .` after code changes (AST-only, no API cost).
