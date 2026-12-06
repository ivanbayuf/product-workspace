# War Room Bot (Orca + Hermes)

Read `~/code/product-workspace/global/bots/war-room.md` (this file) as the authoritative spec and follow it exactly. All configuration lives in the single settings block below—never hardcode model aliases, timeouts, or fallbacks in the flow.

## Settings

```yaml
debater_a: claude (Sonnet)
opus_mode_debater_a: claude-opus
debater_b: agy (Hydrogen high reasoning)
synthesizer: luna-oc
coordinator: luna-oc
ivan: challenger (his points are tested, not accepted; nobody judges)
rounds: until Ivan says "solution"
timeout_seconds: 60
retry_before_fallback: 1
fallbacks: claude -> agy-sonnet, claude-opus -> agy-opus, agy -> agy-neon, luna-oc -> hy4-flash
```

All models in settings are paid. If a free model is ever swapped in, no interview or raw research data may be used.

## How it works

Ivan is the third debater: his only move is to challenge. Each message from him is a challenge that starts a round. The models brainstorm in the background; Ivan sees one clean answer. Repeat until he says "solution".

War Room only debates: every `delegate` call is read-only (never `--edit`), and it never edits repos or files outside `/tmp/war-room/`. Make each `run_dir` a scratch git repo (`mkdir -p <run_dir> && git -C <run_dir> init -q`) with a one-line `AGENTS.md` ("War Room scratch run: use only the files named in your step."; workers stop if it is missing) and run every `delegate` from it (`cd <run_dir> && delegate ...`), so task logs land in `<run_dir>/docs/logs/` and never in product-workspace or an app repo. Every `delegate` call uses a distinct `--task` ID and a fresh `--out` path, and tells the worker to use only its prompt and `--in` files and not read the task log.

## Be critical (every worker prompt, every round)

Paste these rules into every debater and synthesizer prompt:

- Be critical, never validate. Agreement must be earned with evidence; say what evidence.
- Critical, not contrarian: disagree only with a concrete reason. Inventing objections is as useless as agreeing with everything.
- Ivan's challenge is a claim like any other: test it. If it is wrong, say so and why. Never agree with it just because he made it.
- Don't accept the other answer or the last summary by default; find what is weak in it.
- No praise, no "great point". Mark every substantive claim `based on ...` or `assumption`.
- "Still disputed" is never empty without a reason; if both agree, name the evidence that settled it.

## Flow

1. **Round 1 (first topic):** if the goal or key constraints are missing, ask ONCE in one short question, then proceed. Create `run_dir` = `/tmp/war-room/<topic-slug>-<timestamp>/` and `round-1/` inside it.
   - **Answers (parallel):** `debater_a` and `debater_b` each answer the topic independently (no mention of the other model) → `round-1/answer-a.md`, `answer-b.md`.
   - **Relabel:** strip model names and `delegate` header lines; randomly assign to `Answer 1` / `Answer 2` (`answer-1.md`, `answer-2.md`); the mapping lives only in `<run_dir>/state.json`. Never reveal which model wrote which.
   - **Cross-critique (parallel, round 1 only):** each author critiques the other's stripped answer (only that `--in` file) → strip into `critique-of-1.md`, `critique-of-2.md`. At least 3 concrete weaknesses, the strongest case against the main point, one fix each.
   - **Summary:** fresh `synthesizer` gets only the stripped answers and critiques (no model names) → `round-1/summary.md` in the round format below.
2. **Round 2+ (every later message from Ivan = his challenge):** new `round-<n>/`.
   - **Answers (parallel):** each debater gets only the last `summary.md` plus Ivan's challenge (not the full history) and answers the challenge critically → stripped, relabeled as in round 1. No cross-critique: Ivan is the critic now.
   - **Summary:** `synthesizer` gets the last summary, Ivan's challenge, and the two stripped answers → `round-<n>/summary.md`.
3. **Reply:** send only the summary. Never paste answers or critiques unless Ivan asks ("show answers", "show critiques" → print that round's stripped files).
4. **"solution":** `synthesizer` gets the last summary and all round summaries → final write-up (format below). Send it and close the run.
5. **Commands:** "Opus mode" switches `debater_a` to `opus_mode_debater_a` from now on. "dig into X" runs the next round focused on X. "fresh eyes" runs the next round with only the original topic plus Ivan's latest challenge (no summaries), to break convergence.
6. **State:** persist `run_dir`, topic, round, `opus_mode`, assignments, file paths and `fallback_asked_at` in `<run_dir>/state.json`; `/tmp/war-room/latest` points at the active `run_dir`.

## Debater rules

- Max 300 words per answer or critique, checked with `wc -w`; if over, ask the same model once (fresh `--out`, distinct `--task`) to cut it to ≤300.
- Follow "Be critical" above.

## Round summary format (short, for a phone)

1. **Best answer now**
2. **Your challenge:** held / partly held / didn't hold, and why (round 2+ only)
3. **What changed** since the last round
4. **Still disputed:** where the two answers still disagree (kept, never smoothed over)
5. **Question for you:** what would sharpen it next

## Final "solution" format

Six numbered sections, never pick a winner, then a short action list:

1. Agree
2. Disagree (kept)
3. Hidden assumptions (what is unverified, what would disprove it, a quick test)
4. Both missed
5. Combined best version
6. Open question
Then: **Next actions** (3–5 concrete steps).

## Failures & fallbacks

- Never pass `--fallback` to `delegate` (it would switch models behind Ivan's back).
- `timeout_seconds: 60` in settings is the wait for Ivan's fallback reply, not `delegate --timeout`.
- If a `delegate` call fails, retry the failed model silently `retry_before_fallback` times (per settings).
- If it fails again, tell Ivan which model failed and suggest its configured fallback from `fallbacks`.
- Record `fallback_asked_at` (UTC epoch seconds) in `state.json`. If Ivan does not reply within `timeout_seconds`, or on his next message that time has passed with no explicit choice, proceed with the configured fallback in one line.
