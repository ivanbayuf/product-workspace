# Bug-fix worker pipeline

Applies to every bug (1-line CSS typo to cross-layer auth failure); never skip. `SKILL.md §8` sets tier and model; this file sets stage order and hard stops.

## Stage 0: Route check

1. `delegate --edit` enforces `repo-guard check` (`SKILL.md §6 #10`); non-zero exits stop repo work.
2. Owning phase from `state.json`: `ui.*` → UI, `dev.*` → Dev; only with no current phase classify from bug text alone.
3. Load symptom, file/line if known, and violated pilot or approved artifact.

## Stage 1: Triage (one line per tier, before any worker runs)

Follow `SKILL.md §6 #11` and `§8 Bug triage` (split per item, restatement + triage lines, wait for "go", full note for Minor). `§8` is the only tier-to-model map; `ds-flash` never fixes.

## Stage 2: Reproduce (the worker, never the orchestrator)

Worker reproduces first (`SKILL.md §6 #11`):

- Minor: the worker reads the code path and states the cause. No browser.
- Medium and above: the worker runs the project's E2E or probe command, or the narrowest script that shows the failure, and records the failing output.
- Doc/rule-only or `product-workspace` script/bot changes: follow the reproduction and verification rules in `SKILL.md §8 'Verification'`.
- If it does not reproduce: the worker stops without editing and reports the evidence. The orchestrator relays it in the §4 park format: (1) fix from the report as described, (2) ask for more repro detail, (3) close as not reproducible.

## Stage 3: Fix (one writer per file)

1. One writer per file (never parallel or same-turn).
2. Call `delegate` with tier model, verbatim `SKILL.md §8` `--fallback`, and `--edit`.
3. Note (`SKILL.md §6 #11`): symptom, expected behavior, file/function, change only what bug requires, reproduce-first + rerun/paste (`not verified: <why>` if none); Minor adds: touch nothing else, 1-line revert.
4. Pass COMPLETE source file for full replacements. Multi-tier batches: `SKILL.md §8 Bug triage`.

## Stage 4: Verification (the worker, never the orchestrator)

Worker reruns Stage 2 repro (or `SKILL.md §8 Verification` check) and pastes output; fixed only when that check passes (unrelated green suite proves nothing). On failure, escalate per `SKILL.md §8`.

## Stage 5: Review (every fix, Minor included)

Author never checks its own work (`agy-sonnet` and `claude` = one family).

| Tier | Reviewer |
|---|---|
| Minor | `ds-flash`, read-only on diff (`critique <diff> --only ds-flash --role dev`), chained in fix call |
| Medium | `agy-sonnet` on diff (`claude` if blocked; `agy-neon` if Claude authored; ask only if none can run) |
| High, UI | `agy` on diff vs pilot/artifact (first pass; user Design QA is real review) |
| High, Dev | Brand-new code: `agy-neon` (Dev Step 3: security + criteria); existing-file fixes by `agy`: `agy-sonnet` on diff (`claude` if blocked; `agy-neon` if Claude authored; ask only if none can run) |
| Critical ★ | `agy-neon` on diff, then user approval |

Reviewer fails any pass without pasted verification output (`[BLOCKING]`). Rounds, `[FOLLOW-UP]` to-dos, and escalations follow `SKILL.md §6 #12`.

## Stage 6: Log, then stop

1. Worker edits working tree (`--edit`); `delegate` logs to `docs/logs/<task-id>.md`. Keep `.pipeline/pending/<run_id>.diff` as `critique` record (`SKILL.md §7`), never applied.
2. On "ship": `pipeline-log.py append-run` only for approved-artifact fixes (`SKILL.md §7` Scope) with inputs/refs (`SKILL.md §8`); deploy if applicable; no `git apply`, re-verify, or sha256 check (`SKILL.md §7`).
3. Commit on fix branch, push, open PR (`main` blocked); run `graphify update .` after code changes.
4. Post summary (tier, model run, files changed, repro before/after, verdict, stale items) and stop; a verified batch is one step, never chain next step.

## Fallbacks during a fix

`SKILL.md §4` applies unchanged; report every switch in summary; no silent mid-batch swaps.

## Hard stops

End immediately with a question instead of a fix when:
1. Bug does not reproduce (Stage 2).
2. Fix forces a choice between two valid behaviors (escalate to UX/user).
3. Fix changes `tokens.json` structure, PRD scope, or approved UX flow (rework at owning step).
4. Fix needs tests changed (reviewer approval in Dev Step 3).
5. No allowed model remains.
6. Any `repo-guard` non-zero exit.
