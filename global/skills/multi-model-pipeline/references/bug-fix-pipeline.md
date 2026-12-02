# Bug-fix worker pipeline

How a bug travels from report to merged fix. The `Bug triage` table in SKILL.md decides WHICH tier and WHICH model; this file decides WHAT happens at each stage, in what order, and where the run stops.

Applies to every bug, from a 1-line CSS typo to a cross-layer auth failure. Never skipped for speed.

## Stage 0: Route check

1. `repo-guard check` for the active project (Standing Rule #10). A non-zero exit stops all repo work.
2. Decide the owning phase from `state.json`. If `ui.*` is the current phase, the bug is a UI bug. If `dev.*` is current, it is a Dev bug. Only with no current phase do you classify from the bug text alone.
3. Load the inputs the tier needs: the reported symptom, the file and line if known, and the pilot or approved artifact the bug violates.

## Stage 1: Triage (one line per tier, before any worker runs)

Split a multi-item report per item first. Never count a list as one big ticket, and never blanket-promote a Minor list.

Post one line per tier, in this exact shape, plus a one-line restatement and the draft worker note, then wait for "go" (SKILL.md Standing Rule #11). `cause:` only when the report states it, otherwise `worker finds`. Unsure between Minor and Medium: pick Medium.

```
[<Role> / minor (glm-flash)] — <1-2 spots in file>, cause: <line/value or "worker finds">, revert: 1 line
[<Role> / medium (agy-med)] — <animation/state or 2-3 components>, cause: <module/state or "worker finds">
[<Role> / high | critical ★] — <reason>, route: <agy | Dev Step 1→3 | agy-opus ★>
```

These are the only tier to model mappings. Do not invent one:

| Tier | Model | Fallback |
|---|---|---|
| Minor | `glm-flash` | none, max 2 passes, then park and ask |
| Medium | `agy-med` | `agy-sonnet` (auto) |
| Medium, `tokens.json` values | `agy-sonnet` | `claude` |
| High, UI | `agy` | `agy-sonnet` (auto), park and ask before `claude` |
| High, Dev major | Full Dev pipeline Step 1→3, review `agy-neon` | per Dev §3 |
| Critical ★ | `agy-opus` | `claude-opus`, always ask first |

`ds-flash` never fixes. It builds new features and new screens, and reviews Minor fixes read-only.

## Stage 2: Reproduce (the worker, never the orchestrator)

The orchestrator does not reproduce, browse or measure (SKILL.md Standing Rule #11). The worker reproduces first, as part of its fix run.

- Minor: the worker reads the code path and states the cause. No browser.
- Medium and above: the worker runs the project's E2E or probe command, or the narrowest script that shows the failure, and records the failing output.
- Doc/rule-only or `product-workspace` script/bot changes: follow the reproduction and verification rules in `SKILL.md §8 'Verification'`.
- If it does not reproduce: the worker stops without editing and reports the evidence. The orchestrator relays it in the §4 park format: (1) fix from the report as described, (2) ask for more repro detail, (3) close as not reproducible.

## Stage 3: Fix (one writer per file)

1. Write the bug note to `.pipeline/plans/<task>.md` before delegating. Work from that file, not from chat.
2. One writer per file. Never run two fixers on the same file in parallel, and never in the same turn.
3. Call `hermes-delegate` with the tier's model, the exact fallback list from the table above as `--fallback`, and `--edit`. Pass the fallback list verbatim: never reordered, never extended.
4. The note given to the worker contains: the symptom, the expected behavior, the file and function if known, and one instruction to change only what the bug requires. Always add: reproduce first; after the fix rerun the same repro and paste its output; with no repro command write `not verified: <why>`. For Minor, add: touch nothing else, and keep the revert to one line.
5. Workers get the COMPLETE source file, not a slice, when the fix needs a full replacement.

Multi-tier batches: all Minor items on one file in a single `delegate` call (one cold start), then all Medium items on that file in a second call, sequentially. Never parallel writers on the same file.

## Stage 4: Verification (the worker, never the orchestrator)

The worker reruns the Stage 2 repro after its fix and pastes the output (or the doc/script/bot verification required by `SKILL.md §8 'Verification'`). The bug is fixed only when that exact repro or check now passes; a green suite that never covered the bug proves nothing. No repro command: `not verified: <why>`, never a bare pass. Rules: `SKILL.md §8 'Verification'`.

If verification fails:
- Minor: one more pass by `glm-flash`. Two passes used and still failing: park and ask before `agy-med`.
- Medium: `agy-med` completed and still missing: ask to escalate to High (`agy`). Park and ask before `claude`.
- High and still failing: escalate to Dev Step 4 ★ (`agy-opus`, fallback `claude-opus`), always asking first.

## Stage 5: Review (every fix, Minor included)

The author never checks its own work. Compare model families, so `agy-sonnet` and `claude` are one family for this rule.

| Tier | Reviewer |
|---|---|
| Minor | `ds-flash`, read-only, on the diff (`critique <diff> --only ds-flash --role dev`), chained in the same shell call as the fix |
| Medium | `agy-sonnet`, on the diff only, when the fix touched more than one file or any shared component |
| High, UI | `agy`, on the diff, checking against the pilot or approved artifact |
| High, Dev | Dev Step 3 review by `agy-neon`, security plus acceptance criteria |
| Critical ★ | `agy-neon` on the diff, then the user's approval |

The reviewer fails any pass without pasted verification output (runtime repro, test output, or the doc-edit check required by `SKILL.md §8 'Verification'`). Review findings are never auto-applied; a fail goes to the user as `1) back to same tier  2) escalate  3) leave it`. A verdict of `request-changes` becomes a NEW pending diff (section 7 rules), sent to the same tier's model, approved by the user before it is applied.

## Stage 6: Log, then stop

1. The fix is already in the working tree (worker `--edit`). `.pipeline/pending/<run_id>.diff` is the review record, never applied.
2. On the user's "ship": `pipeline-log.py append-run` with the diff's sha256, deploy if the project deploys. No `git apply`, no re-verify (SKILL.md §7).
3. Record inputs and refs so the scoping rule can mark downstream items stale: a token change marks only screens using that token, one feature fixes mark only that feature's tests and review.
4. Commit on the fix branch. Push and open the PR through the normal path; direct pushes to `main` stay blocked.
5. Run `graphify update .` after code changes.
6. Post the result summary: tier, model that actually ran, files changed, repro before and after, review verdict, and the items now stale.
7. Stop. A bug-fix batch counts as ONE step: it stops once, after the batch is verified. Never chain into the next step without a command from the user.

## Fallbacks during a fix

Section 4 applies unchanged.

- The tier's `--fallback` list may switch automatically on quota or usage limits, and retry once on transient errors. ★ steps never drop below Opus.
- Anything outside those two cases parks the step and asks, in the §4 prompt format.
- Every switch is reported in the final summary. No silent model swaps mid-batch.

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

Stage 4: each worker reruns its repro and pastes the output. Stage 5: `ds-flash` reviews the Minor diff; `agy-sonnet` reviews the Medium diff because it touched a shared submit hook.

Stage 6: one diff, one approval, one run line, one commit, then stop.
