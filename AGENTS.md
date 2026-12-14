# product-workspace — agent rules

Shared Git-centered documentation workspace for multi-product dev via Orca bots (`~/.orca/bots`), Hermes workers (Product → UX → UI → Dev), and independent Claude Code contributions. Muse is a worker model with no tools: it answers through `delegate`, never on its own branch. Context: `README.md`.

## Layout

- `global/` (process docs, standards, bots, scripts): `bots/` (`todo.md` To-Do spec; `soul-template.md`, `souls.json` SOUL generator); `standards/` (`workflow.md`: approvals, branches, commits, parallel work, where docs live; `replies.md`; `app-AGENTS.md` canonical app rules); `scripts/` (`todo.py`, `soulgen.py`: shared to-dos, SOUL sync; `tasklock.py`: optional file locks); `skills-vendor/` (worker skills for every model, linked by `bin/skills-link`); `skills/multi-model-pipeline/SKILL.md` (canonical model-pipeline spec, step owners); `process/` (worker role inputs: `prd.md`, `ux.md`, `ui.md`, `dev.md`, `task-logs.md`).
- `indexes/tasks.json` — historical task registry (read-only).
- `docs/logs/` — append-only log per task id (`docs/logs/<task-id>.md`).
- Apps: own repos (`~/code/<app>`), docs under `<app>/docs/` per `global/standards/app-AGENTS.md`.

## Branches

- `main` — canonical approved state; merged only with explicit user approval.
  - **On Ivan's "merge" (one step):** add the closing task-log entry (`Status: done`) to the PR branch, then `gh pr merge`; nothing is pushed to `main` by hand. Both machines then update themselves: the Mac pulls main every 30s and its post-merge hook runs `global/bin/orca-after-pull` (refreshes `~/.orca/bin` copies, runs `soulgen.py --platform orca` + `--check`, runs `skills-link`); Hermes does the same via `hermes-refresh.sh`. Run `global/bin/orca-after-pull` by hand only if a Mac banner says it failed.
  - **To-Do Bot exception:** `indexes/todos.md` may be committed/pushed directly to `main` via `python3 global/scripts/todo.py ... --sync` so Orca (laptop) and Hermes (mobile) stay synced without approval prompts.
- `hermes/work` — shared Hermes worker branch; task-scoped commits only, never force-pushed.
- `claude/<topic>` — independent Claude Code work; direct `main` changes only with explicit user authorization.

## Checkout and worktrees

Main checkout (`~/code/product-workspace`) stays on `main`; new work branches start from current `main`. Do branch work in a separate git worktree, never by switching main checkout, because `global/bin/` and `global/config/models.env` are symlinked into it from `~/.local/bin` and `~/.config/orca-kit`.

## Changing product-workspace (Dev triage)

Moved from SKILL.md (PIPE-040).
- Any change to `product-workspace` (pipeline rules, skills, `global/bots/`, `global/scripts/`, `global/bin/`, `AGENTS.md`) is made in a separate git worktree off `main`, following `SKILL.md` G4 (delegate when another model is candidate #1; run in place only when your exact runtime model is candidate #1; verify `git branch --show-current` is not `main` and `git rev-parse --git-dir` != `git rev-parse --git-common-dir`, per `AGENTS.md` "Checkout and worktrees").
- Steps and models: SKILL.md 'Changing product-workspace' playbook and Model menu.
- Narrow exemptions (routine state/ops only): `docs/logs/<task-id>.md` (per `task-logs.md`), `indexes/todos.md` (only via `todo.py --sync`), `.pipeline/` generated outputs via `pipeline-log.py` / `pending/` diff capture (never hand-edit `state.json`, `runs.jsonl`, or review diffs).

## Rules

1. Git (each repo's default branch) is canonical for all documentation, decisions, code, and change history — including app Product/UX docs. Notion is just Ivan's read-only reading surface: any mention of Notion (e.g. "check my notion", "read notion", or a Notion link) refers to the Git repo (`docs/product/`, `docs/ux/`, `docs/notion-mirror-map.md`), and Notion is updated from GitHub only on Ivan's `"push"` / `"push notion"` / `"push to Notion"` per `global/standards/app-AGENTS.md`.
2. Workers own execution/quality; user alone approves stages, default-branch merges (`"merge"`), Notion mirror pushes (`"push"` / `"push notion"` / `"push to Notion"`), and public releases. No agent approves anything.
3. No agent may fabricate outcomes/evidence, discard another contributor's work, or silently overwrite approved content.
4. Log each finished step with one short entry in `docs/logs/<task-id>.md` per `global/process/task-logs.md`.
5. Never put secrets, tokens, credentials, or personal data in files, logs, or prompts.
6. Data rule: raw research (interviews, participant details) goes only to paid models (Claude, Codex, all `agy*` Google AI Pro models, and `gem-app` on the Gemini bot accounts; Ivan accepted 2026-12-08 that their Gemini history and training setting stay on). `muse-app` is not paid and never gets raw research. Ivan accepted Muse for other personal work on 2026-12-12 on the condition that its "improve" data setting stays off; if that setting is turned on, stop using Muse until Ivan decides again (limits: Default Muse planning below, and the `MUSE_NO_THIRD_PARTY_DATA=1` attestation `delegate` requires). Every other pipeline model is paid; do not add a free model without updating this rule.
7. Public portfolio deployment is User-gated; Notion mirror updates for app-repo Product/UX follow `global/standards/app-AGENTS.md` (separate from portfolio deployment).
8. **To-Do requests:** To view, add, complete, or remove to-dos, follow `global/bots/todo.md`, use `python3 global/scripts/todo.py ...`, and return `todo.py digest` verbatim (no custom Markdown headings/lists) so Orca and Hermes match.
9. **Code edits (Orca & Hermes):** Delegate when another model is candidate #1; run in place only when your exact runtime model is candidate #1, per `global/skills/multi-model-pipeline/SKILL.md` Guardrail G4 (no copy here, prevents drift). `product-workspace` changes still go in a separate worktree off `main` (see "Changing product-workspace" and "Checkout and worktrees").
10. **Reply style (all bots):** Follow `global/standards/replies.md`: detailed with context, focused on the question, plain words, no jargon/filler.
11. A chat started directly by the user (any Orca chat or bot, or any Hermes bot) is the orchestrator; only a step handed over by `delegate` is a worker.

## Default Muse planning

- **Scope.** Apply this only to direct orchestrator chats Ivan starts in this repo's default Orca chat (no role bot) or in the default Hermes profile. Use Ivan's own Muse account through the configured owner gateway. Delegated workers follow their assigned step and never redelegate.
- **Default route.** Propose `delegate muse-app` for eligible text-only planning even if Ivan does not name Muse. Include Muse and the text to be sent in the pre-flight, then start (no "go" needed, G1). Use read-only mode with executable tools disabled. For the lean personal Muse path, use Sol 6.2 High (a Codex model) for eligible Dev work and `gem-app` only for its permitted read-only steps and controlled edit proposals Ivan approves, through the existing host routing and approval gates. G3 critical steps and G6 formal reviews follow their existing routes.
- **Eligibility** requires personal, non-commercial work and only the minimum text needed. Exclude third-party, private, sensitive or proprietary data, including raw research and secrets. Keep specialized, critical, ineligible or uncertain requests on existing host routing. Never auto-attach chat history or repo context, or take Muse output as permission to act.
- **Per-call opt-in.** Prefix each `delegate muse-app` planning call with `MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1`. Keep these settings local to that call. In every repo except those matching `MUSE_NOT_PERSONAL` (models.env: the whiteboard practice app, which is for sale) and in War Room this opt-in is automatic. Only Ivan changes those lists.
- **Host bindings.** `delegate` invokes the repo launcher directly. On Orca, `MUSE_GATEWAY_SSH` comes from `~/.config/orca-kit/keys.env`, which `delegate` loads. On Hermes, pass `MUSE_GATEWAY_OWNER=1` and `MUSE_CREDENTIALS_DIR` from the existing local owner gateway configuration with `MUSE_GATEWAY_SSH` unset. Keep these bindings per call and out of prompts and logs. Leave credentials and services untouched.
- **Failures.** `delegate` never retries Muse (one call per step, to protect Ivan's Muse account). A failed Muse call moves the step to the next model in its list (Muse > Gem app > luna on step tiers); an account problem (quota, revoked, auth, policy) also blocks Muse until the quota resets or for 7 days, while a setup problem on the machine, or Muse refusing one request under its usage policy, blocks nothing. When Muse is the only model left, the step stops. In War Room a failed debater (Muse or any other) is dropped for that step and the debate goes on with the others. Report the actual error code or message with sensitive details omitted.
