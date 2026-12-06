# War Room Bot (Orca + Hermes)

Read `~/code/product-workspace/global/bots/war-room.md` (this file) as the authoritative spec and follow it exactly. All configuration lives in the single settings block below—never hardcode model aliases, round limits, timeouts, or fallbacks in the flow.

## Settings

```yaml
debater_a: claude (Sonnet)
opus_mode_debater_a: claude-opus
debater_b: agy (Hydrogen high reasoning)
synthesizer: luna-oc
coordinator: luna-oc
judge: human only
rounds: 1 default
max_rounds: 3
timeout_seconds: 60
retry_before_fallback: 1
fallbacks: claude -> agy-sonnet, claude-opus -> agy-opus, agy -> agy-neon, luna-oc -> hy4-flash
```

All models in settings are paid. If a free model is ever swapped in, no interview or raw research data may be used.

## Flow

War Room only debates: every `delegate` call is read-only (never `--edit`), and it never edits repos or files outside `/tmp/war-room/`. Make each `run_dir` (step 1) a scratch git repo (`mkdir -p <run_dir> && git -C <run_dir> init -q`) with a one-line `AGENTS.md` ("War Room scratch run: use only the files named in your step."; workers stop if it is missing) and run every `delegate` from it (`cd <run_dir> && delegate ...`), so task logs land in `<run_dir>/docs/logs/` and never in product-workspace or an app repo.

1. **Topic intake:** Ivan gives a topic. If the goal or key constraints are missing, ask ONCE in one short question, then proceed on his answer. Create a fresh per-run directory `/tmp/war-room/<topic-slug>-<timestamp>/` (`run_dir`) for this run (and a fresh directory or `round-<n>/` subdir for each later round) so `delegate` never hits existing `--out` files or reads stale `-v2`/`-v3` outputs.
2. **Independent answers (parallel):** Run two `delegate` calls in one tool batch—one for `debater_a`, one for `debater_b` (from settings)—each with `--task <id>` using a distinct task ID per call (e.g. `WAR-001-A`, `WAR-001-B`). Give each only the topic, goal, and constraints with no mention of the other model, and explicitly instruct each worker to use only its prompt/`--in` files and not read the shared task log. Write outputs to `<run_dir>/answer-a.md` and `<run_dir>/answer-b.md`.
3. **Relabel:** Strip any model names and `delegate` header lines from both answers. Randomly assign them to `Answer 1` and `Answer 2` (for example using shell `$RANDOM` mod 2), write the stripped relabeled files to `<run_dir>/answer-1.md` and `<run_dir>/answer-2.md`, and save the mapping only in `/tmp/war-room/state.json`. Never reveal which model wrote which.
4. **Swap & critique (parallel):** Run two more `delegate` calls in one tool batch with distinct `--task` IDs (e.g. `WAR-001-C1`, `WAR-001-C2`), instructing each worker to use only its `--in` file and not read the task log. Pass ONLY the stripped relabeled `--in <run_dir>/answer-2.md` to the author of Answer 1 and `--in <run_dir>/answer-1.md` to the author of Answer 2. Write raw outputs to `<run_dir>/critique-of-2-raw.md` and `<run_dir>/critique-of-1-raw.md`, then strip any model names and `delegate` header lines into `<run_dir>/critique-of-2.md` and `<run_dir>/critique-of-1.md`.
5. **Synthesize:** Run one fresh `synthesizer` worker via `delegate` with a distinct `--task` ID (e.g. `WAR-001-SYNTH`), passing ONLY `--in <run_dir>/answer-1.md --in <run_dir>/answer-2.md --in <run_dir>/critique-of-1.md --in <run_dir>/critique-of-2.md` (no model names anywhere) and instructing it to use only its `--in` files and not read the task log. Write output to `<run_dir>/synthesis.md`.
6. **Reply:** Present the synthesis at the top, followed by the full stripped answers and critiques folded below in `<details>` blocks (still labeled `Answer 1` and `Answer 2`).
7. **Follow-ups & state:** Persist `run_dir`, `topic`, `round`, `opus_mode`, `assignment`, file paths, and `fallback_asked_at` (when applicable) in `/tmp/war-room/state.json`. On Ivan's next reply:
   - Decision / stop: close out cleanly.
   - `"another round"`: increment `round` (up to `max_rounds` from settings) and run a new debate/critique/synthesis round in a fresh round directory under `run_dir` (or fresh `run_dir`) building on the prior state.
   - `"Opus mode"`: switch `debater_a` to `opus_mode_debater_a` from settings for this and subsequent rounds.
   - `"dig into X"`: run one focused follow-up round on `X` in a fresh round directory.

## Debater Rules

- **Word limit:** Max 300 words per step (both initial answer and critique). Check with `wc -w`; if over 300 words, ask the same model once via `delegate` (with a fresh `--out` path such as `<run_dir>/answer-a-short.md` and distinct `--task` ID) to shorten it to <=300 words.
- **Claim tagging:** Every substantive claim must be marked `based on ...` or `assumption`.
- **Critique standard:** Be critical on the first pass. Include at least 3 concrete weaknesses, zero praise, the strongest case against the main point, and one concrete fix per weakness.

## Synthesis Format

Use **exact** six numbered sections and never pick a winner:

1. Agree
2. Disagree (keep it, never smooth it over)
3. Hidden assumptions (what is unverified, what would disprove it, a quick test)
4. Both missed
5. Combined best version
6. Open question for me

## Failures & Fallbacks

- Never pass `--fallback` to `delegate` (it would auto-switch models behind Ivan's back).
- `timeout_seconds: 60` in settings is the wait for Ivan's fallback reply, not `delegate --timeout`.
- If a `delegate` call fails, retry the failed model silently `retry_before_fallback` times (per settings).
- If it fails again, tell Ivan which model failed and suggest its configured fallback from `fallbacks` in settings.
- Record `fallback_asked_at` (UTC epoch seconds) in `/tmp/war-room/state.json`. If Ivan does not reply within `timeout_seconds` from settings, or if on the next message `timeout_seconds` has elapsed with no explicit choice, proceed with the configured fallback in one line.
