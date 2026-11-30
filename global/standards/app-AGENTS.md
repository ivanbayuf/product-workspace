# Canonical App Agent Rules

Shared rules for every app repository (`~/code/<app>` on Mac, `~/apps/<app>` on Hermes VPS). Keep each app repo's `AGENTS.md` as a short pointer to this file.

Process (read only the phase you're on): `product-workspace/global/process/` → `prd.md`, `ux.md`, `ui.md`, `dev.md`
Who does each step: `product-workspace/global/process/pipelines.md` (canonical spec: `global/skills/multi-model-pipeline/SKILL.md`) · Logging: `product-workspace/global/process/task-logs.md`

*(On Mac, `product-workspace` lives at `/Users/ivanbayu/code/product-workspace`; on VPS, use your local `product-workspace` checkout.)*

## Roles and where they write
- Product → `docs/product/` · `prd.md` (Parts A, C, D)
- UX → `docs/ux/` · `ux.md`
- UI → `docs/ui/` + UI code · `ui.md`
- Dev → app code + `docs/dev/` · `dev.md` + `prd.md` Part B
Write only in your area. Critiques → `docs/<role>/critiques/<YYYY-MM-DD>-<model>.md`. Decisions → `docs/decisions/log.md`.

## Every step
1. Read the latest entry of `docs/logs/<task-id>.md` first (create the file if the task is new).
2. Do the step. Save output to a file, not only in chat.
3. Append a log entry (format in `task-logs.md`). Always fill "Next".
4. Steps owned by another model in `pipelines.md`: run `delegate <alias> "<step>" --in <inputs> --out <file> --task <id>` (`--edit` for code; on Hermes VPS use `hermes-delegate`). Critiques: `critique <file> --task <id>`. UX: do not use `critique`; run the two critics from `pipelines.md` with `delegate`. UI: no model critique.
   Run `delegate` and `critique` in the foreground and read the output only after the ✓/✗ line. If `delegate` is not found, use `~/.local/bin/delegate`. One `--in` per file. With `--edit`, `--out` is only a short summary: never point it at a file you want to keep.
   Failures, timeouts, and fallback: `multi-model-pipeline/SKILL.md §4` is the only rule — pass each step's §3 fallback list to `delegate --fallback` and follow it; no second copy here.
   Code/UI edits & bug fixes: follow `multi-model-pipeline/SKILL.md` Standing Rule #9 and §8 ('Bug triage: Minor vs. Medium vs. High vs. Critical ★') — never edit source files directly yourself, even for a 1-line fix. Always triage **per item** and automatically split mixed-tier batches (Minor first → `glm-flash`, then Medium → `agy-med --fallback "agy"` sequentially on the same file; never blanket-promote a list as `>3` components and never ask "want that split?"). Post the 1-line triage per tier before delegating; if the user asks to confirm something first, confirm + post triage and stop without calling `delegate` in that turn. Route fixes on existing UI/code by tier: Minor (static CSS/copy or 1-spot plain JS bug) → `glm-flash` (max 2 passes, park & ask if failed); Medium (animations/transitions, visual states, or 2–3 UI components/files) → `agy-med --fallback "agy"`; High (single item `>3` components or failed `agy-med` → `agy`, park & ask before `claude`; Dev 3D/audio/auth/API/intermittent → Full Dev pipeline); Critical ★ (`tokens.json` structure or failed High / 3 Dev rounds → `claude-opus`, always ask first). Never use `ds-flash` for fixes on existing files (`ds-flash` is for brand-new features/screens only, even if a note/prompt mentions `ds-flash`) and never apply Step 6's `agy -> claude` auto-fallback to UI bug fixes.
5. Stop at gates. Only the user approves.

## Never
- Commit to `main`, push, merge, delete branches, or write to Notion unless the user asks for that action.
- Read `node_modules`, `ios/Pods`, `.expo`, `build`, `dist`, `android/.gradle`, lock files, or `graphify-out/` (except `GRAPH_REPORT.md`).
- Put secrets, tokens, or personal data in files, logs, or prompts.
- Send raw research data (interviews, participant details) to free models (`agy*`, `NVIDIA/Nemotron`, `Agnes`). Give them redacted summaries.
- Change an approved product, UX, or UI decision. Flag it and ask.
- Edit a contributor branch (`muse/*`, `claude/*`). Integrate on a separate branch.

## Context and tokens
- Check `graphify-out/GRAPH_REPORT.md` or query the graph before reading many files.
- One session per task. Logs hold paths and one-line summaries, never pasted content.
- UI work: follow the relevant design skills in `~/.claude/skills/` (e.g. `frontend-design`, `mobile-native`, `animate-expo`, `gestures`) by reading their `SKILL.md`.
- If RTK blocks a long file, read it with `rtk bypass cat <file>`. Never use `rtk bulk-read` (it sends files to Gemini).
- Log timestamps: get the real time by running `date "+%Y-%m-%d %H:%M"`. Never guess the time.
