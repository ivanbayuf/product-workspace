# Invoking worker models headless

Practical patterns for calling worker models during a pipeline step. Use `delegate --tier <tier>` so `models.env` selects the active profile: subscriptions defaults to native Codex, Claude and agy, while legacy retains specialist and OpenCode routing. `ORCA_KIT_PROFILE` overrides `MODEL_PROFILE` for one invocation. Running tests, writing scratch tests, verifying and diffing are WORKER jobs: an orchestrator puts these requirements in the worker's note and only relays the pasted results (SKILL.md G4, G5).

## Calling pipeline workers

- All pipeline workers go through `delegate`; aliases and model IDs come from `global/config/models.env`.
- Dev failing-test fix template: `delegate --tier <tier> "Fix: <failure>" --in <log> --out docs/dev/<task-id>-fix.md --task <task-id> --edit`
- Chained fix + review diff + review (another family than the fixer, G6; skip the `critique` part for a light fix that Principle 2 exempts) in one shell call: `delegate --tier cheap "<note>" --out <summary> --task <id> --edit && mkdir -p .pipeline/pending && git add -N . && git diff > .pipeline/pending/<run>.diff && critique .pipeline/pending/<run>.diff --role dev --task <id> --review-of <author model>`
- `gem-app` is allowed only for attached-input noncritical read-only synthesis or cross-family read-only critiques (Product, UX or Dev) of a known non-Gemini author, and for edits only as controlled edit proposals (on by default, `CONSUMER_EDIT_ENABLED=0` turns them off; `--edit-auto` applies without Ivan's approval, gated by sandboxed tests and an independent review; `global/ai-connect/controlled-edit/README.md`); never a plain `--edit` worker or ★ step. `--figma` on Hermes fails fast before running any model.
- `delegate --edit` enforces `repo-guard check`: exit 2 → exit 9 with bind command and no model runs; exits 3/4/5 pass through; `--no-guard` bypasses and prints bypass. `repo-guard bind` command forms: `repo-guard bind --profile <p> --project <slug> --repo <url> --workdir <path>` (exit 2 → exit 9) and `repo-guard bind --project <repo> --repo <link> --workdir ~/code/<repo> --set-active`.
- If a worker's DIFF comes back truncated mid-hunk or malformed, do not ask it to 'continue the diff' — it repeats the same malformed hunk. Ask for the complete fixed FILE instead, and have a worker verify it compiles/behaves and produce the diff from the two versions.
- NEVER send a worker only a code SLICE when asking it to output a full corrected file: it hallucinates the unseen parts and silently drops most of the file (an 8KB response vs a 17KB original). Send the COMPLETE source and require byte-for-byte fidelity elsewhere; verify with a full-file diff before accepting.

## Headless diffs (claude example)

- To have a step PROPOSE a diff without touching files, run it read-only through `delegate` (no `--edit`) and ask for ONLY the unified diff. Never call `claude -p` or another model CLI directly (G5).
- `git status --short` afterwards shows the worker changed nothing.

## Independent test workers

- Give the test-writing worker the SOURCE file and the required coverage areas only — never your own scratch tests; seeing them defeats the independence check.
- Tests need pytest (`python3 -m pip install pytest` if absent); run with `python3 -m pytest <file> -q`.
- Verify the tests are non-trivial before trusting a green run: list test names and confirm each required area has a test that exercises it, not one that passes vacuously.

## Fix loop protocol (test failures)

- Triage each failing test as TEST BUG or CODE GAP before fixing anything: wrong CLI flag shapes, missing required args, or keys that violate the documented format are test bugs; behavior the code genuinely lacks is a code gap.
- Send test-bug failures in NEW tests back to the SAME worker that wrote them, with the exact pytest failure text and the documented interface shapes it must use. Changing existing tests needs reviewer approval (SKILL.md Lesson 8). Keep the round budget; do not widen scope.
- Delegate code-gap fixes to a profile-aware tier sized from the SKILL.md Model menu, or fix them yourself (G4); whoever fixes reruns the full suite and pastes the output before the round is closed. New-code-only specialists in the legacy profile never receive fixes on existing files and never sit in a fix fallback list.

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
- Prove tests non-vacuous before trusting green: the worker runs the suite against the
  PRE-fix file too — exactly the bug-targeting tests must fail there.
- Reviewer premise-check: a reviewer's "this will be rejected" claim may be empirically
  wrong (e.g. run-id validation exists only on park/resume, not append-run). Have a worker
  check it by running the CLI before acting on the finding.

## Standing fallbacks

- Current model limits (e.g. codex quota) are in the SKILL.md Model menu.
- Reset times that cannot be queried print as "reset time unknown".

## Implemented fixes in pipeline-log.py

- State-key ITEM component allows one dot: keys like `ui.4/tokens.json` are valid (`ITEM_COMPONENT_RE = ^[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)?$`); phase/step stay strict.
- append-run OVERWRITES run_id and time on existing state entries, so a resumed entry always carries the completing run's ID.

## Token-efficient exploration (RTK + Graphify)

- Prefix shell commands with `rtk` (`rtk xcodebuild -scheme <app>`, `rtk git diff`, `rtk cargo test`) so the worker sees compressed stdout/stderr instead of raw build/test output — this is what keeps a build-loop pass inside a sane token budget.
- For code exploration, point workers at the Graphify MCP tools instead of reading many source files: `mcp_graphify_query_graph "<question>"` for scoped subgraphs, `mcp_graphify_shortest_path "<A>" "<B>"` for relationships, `mcp_graphify_get_node "<Name>"` for one symbol.
- Keep the graph current: `graphify update .` after code changes (AST-only, no API cost).
