# Bug-fix worker pipeline

How a bug travels from report to merged fix. The `Bug triage` table in SKILL.md decides WHICH tier and WHICH model; this file decides WHAT happens at each stage, in what order, and where the run stops.

Applies to every bug, from a 1-line CSS typo to a cross-layer auth failure. Never skipped for speed.

## Stage 0: Route check

1. `delegate` enforces `repo-guard check` on every `--edit` step (Standing Rule #10). A non-zero exit stops all repo work.
2. Decide the owning phase from `state.json`. If `ui.*` is the current phase, the bug is a UI bug. If `dev.*` is current, it is a Dev bug. Only with no current phase do you classify from the bug text alone.
3. Load the inputs the tier needs: the reported symptom, the file and line if known, and the pilot or approved artifact the bug violates.

## Stage 1: Triage (one line per tier, before any worker runs)

Follow `SKILL.md §8 'Bug triage'` and Standing Rule #11 for the ≤8-line pre-flight: split per item, post the one-line restatement and one triage line per tier in its exact templates (post the note to the user only for builds and Medium+; Minor workers still get the full note); start Minor fixes in the same turn and wait for "go" on Medium+ fixes. The §8 table is the only tier-to-model mapping; do not invent one. `ds-flash` never fixes.

## Stage 2: Reproduce (the worker, never the orchestrator)

The orchestrator does not reproduce, browse or measure (SKILL.md Standing Rule #11). The worker reproduces first, as part of its fix run.

- Minor: the worker reads the code path and states the cause. No browser.
- Medium and above: the worker runs the project's E2E or probe command, or the narrowest script that shows the failure, and records the failing output.
- Doc/rule-only or `product-workspace` script/bot changes: follow the reproduction and verification rules in `SKILL.md §8 'Verification'`.
- If it does not reproduce: the worker stops without editing and reports the evidence. The orchestrator relays it in the §4 park format: (1) fix from the report as described, (2) ask for more repro detail, (3) close as not reproducible.

## Stage 3: Fix (one writer per file)

1. One writer per file. Never run two fixers on the same file in parallel, and never in the same turn.
2. Call `delegate` with the tier's model, the exact fallback list from the `SKILL.md §8` table as `--fallback`, and `--edit`. Pass the fallback list verbatim: never reordered, never extended.
3. The note given to the worker contains: the symptom, the expected behavior, the file and function if known, and one instruction to change only what the bug requires. Always add: reproduce first; after the fix rerun the same repro and paste its output; with no repro command write `not verified: <why>`. For Minor, add: touch nothing else, and keep the revert to one line.
4. Workers get the COMPLETE source file, not a slice, when the fix needs a full replacement.

Multi-tier batches: per `SKILL.md §8 'Bug triage'` (same tier on one file = one call; Minor first, then Medium, sequentially).

## Stage 4: Verification (the worker, never the orchestrator)

The worker reruns the Stage 2 repro after its fix and pastes the output (or the doc/script/bot verification required by `SKILL.md §8 'Verification'`). The bug is fixed only when that exact repro or check now passes; a green suite that never covered the bug proves nothing. No repro command: `not verified: <why>`, never a bare pass. Rules: `SKILL.md §8 'Verification'`.

If verification fails, escalate per the `SKILL.md §8` table (Minor: max 2 `glm-flash` passes, then park and ask; Medium: ask to escalate to High; High still failing: Dev Step 4 ★, always asking first).

## Stage 5: Review (every fix, Minor included)

The author never checks its own work. Compare model families, so `agy-sonnet` and `claude` are one family for this rule.

| Tier | Reviewer |
|---|---|
| Minor | `ds-flash`, read-only, on the diff (`critique <diff> --only ds-flash --role dev`), chained in the same shell call as the fix |
| Medium | `agy-sonnet`, on the diff only, on every Medium fix (if `agy-sonnet` is blocked, `claude` reviews; if a Claude model (`agy-sonnet` or `claude`) authored the fix, `agy-neon` reviews instead; park & ask only when none can run) |
| High, UI | `agy`, on the diff, checking against the pilot or approved artifact (a first pass; the user's Design QA is the real review) |
| High, Dev | Brand-new code: Dev Step 3 review by `agy-neon`, security plus acceptance criteria; existing-file fixes by `agy`: `agy-sonnet` on the diff (if `agy-sonnet` is blocked, `claude` reviews; if a Claude model (`agy-sonnet` or `claude`) authored the fix, `agy-neon` reviews instead; park & ask only when none can run) |
| Critical ★ | `agy-neon` on the diff, then the user's approval |

The reviewer fails any pass without pasted verification output (runtime repro, test output, or the doc-edit check required by `SKILL.md §8 'Verification'`): missing verification is `[BLOCKING]`. Rounds follow `SKILL.md` Standing Rule #12: only `[BLOCKING]` issues fail a review; a failed round 1 goes back to the same model once without asking (blocking issues only, re-reviewed with `critique --prev`); after 2 failed rounds `delegate` stops (exit 10) and the user picks `1) escalate (recommended)  2) merge the last round whose tests passed  3) cut scope`. `[FOLLOW-UP]` issues go to the to-do list, never into another round.

## Stage 6: Log, then stop

1. The fix is already in the working tree (worker `--edit`); `delegate` saves the prompt and logs to `docs/logs/<task-id>.md`. Keep `.pipeline/pending/<run_id>.diff`, the review record `critique` read (SKILL.md §7): never applied.
2. On the user's "ship": run `pipeline-log.py append-run` only when the fix changes an approved artifact others depend on (per SKILL.md §7 Scope), deploy if the project deploys. No `git apply`, no re-verify, no sha256 check (SKILL.md §7).
3. For those artifact fixes, record inputs and refs so the scoping rule can mark downstream items stale: a token change marks only screens using that token, one feature fixes mark only that feature's tests and review.
4. Commit on the fix branch. Push and open the PR through the normal path; direct pushes to `main` stay blocked.
5. Run `graphify update .` after code changes.
6. Post the result summary: tier, model that actually ran, files changed, repro before and after, review verdict, and the items now stale.
7. Stop. A bug-fix batch counts as ONE step: it stops once, after the batch is verified. Never chain into the next step without a command from the user.

## Fallbacks during a fix

`SKILL.md §4` applies unchanged. Every switch is reported in the final summary; no silent model swaps mid-batch.

## Hard stops

These end the run immediately, with a question instead of a fix:

1. The bug does not reproduce (Stage 2).
2. Fixing the item forces a choice between two valid behaviors: escalate to UX or the user instead of guessing.
3. The fix would change `tokens.json` structure, the PRD's scope, or an approved UX flow: that is not a fix, it is a rework, and it re-enters at the owning step.
4. The fix needs tests changed: tests change only with reviewer approval, in Dev Step 3.
5. A worker fails twice on Minor, or the tier's fallback list is exhausted.
6. Any `repo-guard` non-zero exit.

## Worked example

Report: "checkout total is bold on the wrong line, and the loading spinner never stops."

Two items, two tiers. Triage first:

```
[UI / minor (glm-flash)] - 1 static class in screens/checkout.tsx, cause: wrong font-weight on total row, revert: 1 line
[UI / medium (agy-med)] - loading state never clears, cause: isSubmitting never reset in the catch path
```

Stage 2: the workers reproduce. `glm-flash` reads the file for the font-weight bug; `agy-med` runs the probe command, which shows the request erroring and the flag stuck.

Stage 3: two `delegate` calls, sequentially, `glm-flash` first, then `agy-med --fallback "agy-sonnet"`. Never both at once on `checkout.tsx`.

Stage 4: each worker reruns its repro and pastes the output. Stage 5: `ds-flash` reviews the Minor diff; `agy-sonnet` reviews the Medium diff.

Stage 6: one diff, one approval, one run line, one commit, then stop.
