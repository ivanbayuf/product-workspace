# Invoking worker models headless

Practical patterns for calling worker models during a pipeline step. Use `delegate --tier <tier>` so `models.env` picks the models (native Codex, Claude and agy). Follow `SKILL.md` G4 and G5 for direct vs. delegated execution: when handing a step to a worker, put test/verification requirements in the worker's note; when running directly in place under G4, read, edit, and verify normally (handing off cleanly to the next model in the chain if blocked or failing verification after one informed retry).

## Calling pipeline workers

- All pipeline workers go through `delegate`; aliases and model IDs come from `global/config/models.env`.
- Tool-less consumer models can receive selected GitHub context through host-side read-only fetches: `delegate gem-app "Analyze this issue" --github-issue OWNER/REPO#42 --out /tmp/gh-review.md --task <id>`. Choose one or more `--github-repo OWNER/REPO` (metadata + README), `--github-issue OWNER/REPO#N`, `--github-pr OWNER/REPO#N` (summary, changed files, patches, recent review comments), or `--github-file OWNER/REPO:PATH`. This requires `gh` authenticated on the host. It attaches a point-in-time snapshot without host-imposed total-size truncation; the model has no live GitHub tools. Only explicit `gem-app`, `gem-app-hydrogen`, or `muse-app` calls are accepted, without tiers or fallback chains.
- Muse GitHub inputs additionally require `--github-muse-safe`, `MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1`, and an eligible personal, non-commercial task. The host allows user-owned, non-fork public repositories. For private repositories, Muse accepts explicitly selected files only under `docs/muse-safe/` or the user's own issues only when labeled `muse-safe`; full repo snapshots and PR patches are blocked. Issues available to Muse must be authored by the authenticated user, and only their own comments are included. The explicit flag attests that selected content contains no raw research or interview data, personal or sensitive data, third-party data, or proprietary material. Never send prohibited content to Muse.
- GitHub snapshots are stored in a mode-600 temporary file, passed without host-imposed total-size truncation, then removed when `delegate` exits. Muse receives the full selected snapshot inline; actual GitHub API and model-provider limits still apply. Requests use GitHub CLI `gh api --method GET`; they do not create or update GitHub content.
- Dev failing-test fix template: `delegate --tier <tier> "Fix: <failure>" --in <log> --out docs/dev/<task-id>-fix.md --task <task-id> --edit`
- Chained fix + review diff + review (for edits written without `--edit-auto`, another family than the fixer, G6; skip `critique` for a light fix that Principle 2 exempts, or when `--tier <step> --edit --in <files>` already ran `--edit-auto`'s internal check per SPEED-001) in one shell call: `delegate --tier dev "<note>" --out <summary> --task <id> --edit && mkdir -p .pipeline/pending && git add -N . && git diff > .pipeline/pending/<run>.diff && critique .pipeline/pending/<run>.diff --role dev --task <id> --review-of <author model>`
- `gem-app` / `gem-app-hydrogen` run tool-enabled repo reads and `--edit` via `gem-app-worker` by default (`DELEGATE_GEM_TOOLS=1`, requiring a post-edit review unless exempt as a 1-file Light fix) and use controlled-edit when `DELEGATE_GEM_TOOLS=0` or with explicit `--edit-files`. `muse-app` (personal repos) has no direct file tools and is allowed for attached-input noncritical read-only synthesis, cross-family read-only critiques (Product, UX, or Dev) of a known non-Muse author, and edits only via controlled-edit (`--edit --edit-files ... [--edit-auto]` or `--tier <step> --edit --in <files>` in a clean linked worktree; `CONSUMER_EDIT_ENABLED=0` turns controlled-edit off; `global/ai-connect/controlled-edit/README.md`); never a plain `--edit` worker without target files or ★ step. `--figma` on Hermes fails fast before running any model.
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

- Pass failing test output to a worker step to triage each failure as TEST BUG or CODE GAP before fixing anything (wrong CLI flag shapes, missing required args, or keys that violate the documented format are test bugs; behavior the code genuinely lacks is a code gap). For in-place G4 work, follow `SKILL.md` G4: verify normally, allow one informed retry if verification fails, and if still blocked or failing, stop cleanly (keeping known-good state) and `delegate` to the next model in the chain (never back to the orchestrator's own runtime model).
- The worker fixes code gaps in scope or returns test-bug findings in NEW tests so they can be sent back to the SAME worker that wrote them with the exact failure text and documented interface shapes. Changing existing tests needs reviewer approval (SKILL.md Lesson 7). Keep the round budget; do not widen scope.
- Whoever fixes the failure reruns the full suite and pastes the output before the round is closed.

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
