# Bug-fix worker pipeline

Applies to every bug (1-line CSS typo to cross-layer auth failure); never skip. the SKILL.md 'Bug fixes' playbook and Model menu set size and model; this file sets stage order and hard stops.

## Stage 0: Route check

1. `delegate --edit` enforces `repo-guard check` (SKILL.md Guardrail G7); non-zero exits stop repo work.
2. Owning phase from `state.json`: `ui.*` → UI, `dev.*` → Dev; only with no current phase classify from bug text alone.
3. Load symptom, file/line if known, and violated pilot or approved artifact.

## Stage 1: Triage (one line per tier, before any worker runs)

Follow SKILL.md Judgment and the 'Bug fixes' playbook (size each item, pre-flight, wait for "go", full note for light fixes). `ds-flash` never fixes.

## Stage 2: Reproduce (the worker, never the orchestrator)

Worker reproduces first (SKILL.md Principle 6):

- Light: the worker reads the code path and states the cause. No browser.
- Normal and heavy: the worker runs the project's E2E or probe command, or the narrowest script that shows the failure, and records the failing output.
- Doc/rule-only or `product-workspace` script/bot changes: follow the reproduction and verification rules in SKILL.md Principle 6 and the 'Changing product-workspace' playbook.
- If it does not reproduce: the worker stops without editing and reports the evidence. The orchestrator relays it in the SKILL.md Judgment park format: (1) fix from the report as described, (2) ask for more repro detail, (3) close as not reproducible.

## Stage 3: Fix (one writer per file)

1. One writer per file (never parallel or same-turn).
2. Call `delegate` with tier model, the tier chain (SKILL.md Model menu) as `--fallback`, and `--edit`.
3. Note (SKILL.md Judgment): symptom, expected behavior, file/function, change only what bug requires, reproduce-first + rerun/paste (`not verified: <why>` if none); light fixes add: touch nothing else, 1-line revert.
4. Pass COMPLETE source file for full replacements. Mixed-size batches: SKILL.md 'Bug fixes' playbook.

## Stage 4: Verification (the worker, never the orchestrator)

Worker reruns Stage 2 repro (or the SKILL.md Principle 6 check) and pastes output; fixed only when that check passes (unrelated green suite proves nothing). On failure, go up a tier (SKILL.md Model menu).

## Stage 5: Review (every fix, light ones included)

Reviewer: a read-only model from the other family than the author (SKILL.md Guardrail G6), on the diff, picked from the Model menu by the fix's size (light fixes: a cheap model chained in the fix call, e.g. `critique <diff> --only ds-flash --role dev`). UI: user Design QA is the real review. ★: review, then user approval.

Reviewer fails any pass without pasted verification output (`[BLOCKING]`). Rounds, `[FOLLOW-UP]` to-dos, and escalations follow SKILL.md Tools (critique).

## Stage 6: Log, then stop

1. Worker edits working tree (`--edit`); `delegate` logs to `docs/logs/<task-id>.md`. Keep `.pipeline/pending/<run_id>.diff` as `critique` record (SKILL.md Guardrail G8), never applied.
2. On "ship": `pipeline-log.py append-run` only for approved-artifact fixes (SKILL.md Guardrail G8) with inputs/refs (SKILL.md Guardrail G8); deploy if applicable; no `git apply`, re-verify, or sha256 check (SKILL.md Guardrail G8).
3. Commit on fix branch, push, open PR (`main` blocked); run `graphify update .` after code changes.
4. Post summary (tier, model run, files changed, repro before/after, verdict, stale items) and stop; a verified batch is one step, never chain next step.

## Fallbacks during a fix

SKILL.md Tools apply unchanged; report every switch in summary; no silent mid-batch swaps.

## Hard stops

End immediately with a question instead of a fix when:
1. Bug does not reproduce (Stage 2).
2. Fix forces a choice between two valid behaviors (escalate to UX/user).
3. Fix changes `tokens.json` structure, PRD scope, or approved UX flow (rework at owning step).
4. Fix needs tests changed (reviewer approval in Dev Step 3).
5. No allowed model remains.
6. Any `repo-guard` non-zero exit.
