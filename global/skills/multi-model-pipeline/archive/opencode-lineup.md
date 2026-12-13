# OpenCode lineup (archived 2026-12-13)

Kept so Ivan can switch back to OpenCode later. The code that ran these models was removed on Ivan's word ("i just want the pipeline data and fallbacks thats it"); rebuild the runner when switching, and re-bench the models first, because names and quality will have changed.

## Models (OpenCode Go, as `opencode models` showed them)

| Alias | Model ID | Family | Used for |
|---|---|---|---|
| ds-flash | opencode-go/deepseek-v4.1-flash | deepseek | Dev code swarm, Product framing, brand-new code only (never fixes to existing files) |
| hy4-flash | opencode-go/hy4-flash | hy4 | Product/UX swarms and critiques |
| glm-flash | opencode-go/glm-5.3-flash | glm | bug fixing, tests, critiques |
| glm | opencode-go/glm-5.3 | glm | harder fixes |
| luna-oc | opencode-go/gpt-6-luna | gpt | UI screens, fast extraction, raw-data swarms and merges |
| codex-ds | codex CLI with profile ds-flash (deepseek-v4.1-flash) | deepseek | new code through Codex |
| codex-glm | codex CLI with profile glm-flash (glm-5.3-flash) | glm | fixes through Codex |

Model sheet (alias family cap effort sec g3 edit use): luna-oc, ds-flash, codex-ds, hy4-flash, glm-flash, codex-glm were cap 1, low, full, 0, 1, any; glm was cap 2, medium, full, 0, 1, any.

## Roles

Product ds-flash · UX claude · UI claude · Dev ds-flash · Codex fallback agy-neon.

## Tier chains (first model tried first)

| Tier | Read | Edit |
|---|---|---|
| Cheap | glm-flash, hy4-flash, agy | glm-flash, agy, claude |
| Cheap extract | luna-oc, glm-flash, agy | luna-oc, glm-flash, agy |
| Cheap new code | glm-flash, hy4-flash, agy | ds-flash, glm-flash, agy |
| Medium | agy, agy-neon, claude | agy, agy-sonnet, claude |
| High | agy-sonnet, agy-neon, claude | agy-sonnet, agy-neon, claude |
| Star | agy-opus, claude-opus, agy-neon | agy-opus, claude-opus, agy-neon |

Cheap models (bigger input limits): ds-flash, glm-flash, hy4-flash, luna-oc. The OpenCode profile never added extra models to a chain.

## Checkers and their fallbacks

- Product: hy4-flash, glm-flash; fallback luna-oc, agy-neon, claude.
- UX: hy4-flash, glm-flash; fallback luna-oc, agy-neon, claude.
- Dev: agy-neon; fallback glm-flash, hy4-flash, claude.
- Raw-PII UX steps fell back to luna-oc, then claude.
- War Room synthesizer in this mode: gem-app.
- Notion page writer (`notion-update-page`): glm-5.3-flash, fallback deepseek-v4.1-flash, called straight on the OpenCode Go API with `OPENCODE_API_KEY` (from `/etc/hermes/.env` on Hermes). Now it uses codex through `delegate`, fallback claude then agy.

## Rules that went with it

- ds-flash (and codex-ds) only created new files; an edit to an existing tracked file was reverted and the step failed unless `--allow-existing` was passed. Fixes went to glm-flash.
- `orca-kit-doctor` checked each model ID against the OpenCode Go model list using `OPENCODE_API_KEY`, and checked that `opencode` was installed.
- Code that ran them is in Git history before the archive PR (OPENCODE-ARCHIVE-001) (look for `legacy)` in `global/bin/orca-kit-lib.sh` and `opencode run` in `headless_cmd`).
