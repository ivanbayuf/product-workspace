# Bug-fix worker pipeline

Applies to every bug (1-line CSS typo to cross-layer auth failure). The SKILL.md 'Bug fixes' playbook and Model menu set size and model; this file sets stage order and hard stops.

## Fast lane: `Size: light` (Hard 1, Critical 1, Big 1)

Use this 3-step fast lane when a fix is small, has a visible cause in 1 file (typo, copy, style, wrong value/label, simple tweak), and touches **no** login/auth/session, **no** user data (storage, deletion, export, migrations), and **no** payment code:

1. **Branch/worktree + fix:** Run `delegate gem-app-hydrogen --edit --in <file> [--edit-test <cmd>] --fallback "gem-app agy-neon claude codex" --edit-pr` (or directly in place under G4 when the orchestrator is effective candidate #1). State the visible cause in code — no separate browser or repro script.
2. **Verify once:** Run the targeted check/test once (or diff check for copy/doc-only tweaks). If it fails or the change spreads past 1 file, leave the fast lane and run the full Stages 2–6 below.
3. **Open PR & stop:** Push branch and open the PR (G1/G7). **Skip:** `.pipeline/pending/<run_id>.diff`, separate Stage 5 `critique` (when tests pass or `--edit-auto` already checked it), `pipeline-log.py`, and `graphify update .` (when no symbols/structure changed). `delegate` already auto-logs to `docs/logs/<task-id>.md` (G8).

## Stage 0: Route check

1. `delegate --edit` enforces `repo-guard check` (SKILL.md Guardrail G7); non-zero exits stop repo work.
2. Owning phase from `state.json`: `ui.*` → UI, `dev.*` → Dev; only with no current phase classify from bug text alone.
3. Load symptom, file/line if known, and violated pilot or approved artifact.

## Stage 1: Triage (one line per tier, before any worker runs)

Follow SKILL.md Judgment and the 'Bug fixes' playbook (size each item, pre-flight, then start; full note for light fixes).

## Stage 2: Reproduce (worker, or orchestrator directly under G4)

The assigned executor (worker, or orchestrator directly under G4 when exact runtime matches effective candidate #1) reproduces first (SKILL.md Principle 6):

- Cause visible in the code (Hard 1 and Big 1: a typo, a wrong value or label, a style or copy slip) that touches no login, sign-in or session code, no user data and no payment code: the worker reads the code path and states the cause. No browser, no script.
- Every other bug (it shows only when the app runs, appears only sometimes, has an unknown cause, or touches login, user data or payments): the worker runs the project's E2E or probe command, or the narrowest script that shows the failure, and records the failing output.
- Doc/rule-only or `product-workspace` script/bot changes: follow the reproduction and verification rules in SKILL.md Principle 6 and the 'Changing product-workspace' playbook.
- If it does not reproduce: the worker stops without editing and reports the evidence. The orchestrator relays it to Ivan in one message with three options: (1) fix from the report as described, (2) ask for more repro detail, (3) close as not reproducible.

## Stage 3: Fix (one writer per file)

Delegate bug fixes whenever another model is effective candidate #1 (light 1-file fast lane → `gem-app-hydrogen` skipping Muse; normal/heavy → `--tier dev`; critical → `--tier star`). Run directly in place under G4 whenever the orchestrator's exact runtime model is effective candidate #1; if blocked or verification fails after one informed retry, hand off cleanly to the next model in the tier chain via `delegate` (`SKILL.md` G4).

1. One writer per file (never parallel or same-turn).
2. Light 1-file bugs: `delegate gem-app-hydrogen --edit --in <file> --fallback "gem-app agy-neon claude codex" [--edit-test …] [--edit-push|--edit-pr]`. Normal and heavy bugs: `delegate --tier dev --edit [--in <files>] [--edit-test …] [--edit-push|--edit-pr]`. Critical bugs: `delegate --tier star --edit`.
3. Note (SKILL.md Judgment): symptom, expected behavior, file/function, change only what bug requires, reproduce-first + rerun/paste (`not verified: <why>` if none); light fixes add: touch nothing else, 1-line revert.
4. Pass COMPLETE source file for full replacements. Mixed-size batches: SKILL.md 'Bug fixes' playbook.

## Stage 4: Verification (worker, or orchestrator directly under G4)

The assigned executor reruns Stage 2 repro (or the SKILL.md Principle 6 check) and pastes output; fixed only when that check passes (unrelated green suite proves nothing). On repeated critique/fix failure (2 rounds), stop and report to Ivan (`SKILL.md` G10); on execution or infra failure, fall back or hand off per `SKILL.md` §3.

## Stage 5: Review (normal and heavy fixes; light fixes unless exempt)

Light-fix exemption (Ivan, 2026-12-12): a light fix (Hard 1 and Big 1: a small, simple fix) skips this stage when the Stage 4 test run passed and its output is pasted in the log, and the diff touches no login, sign-in or session code, no user data (storage, deletion, export, migrations) and no payment code. Log `review: skipped (light fix, tests passed)`. A fix applied with `--edit-auto` skips this stage too: the check inside that call was its review by the checker rule (SKILL.md Principle 2); log `review: done inside the edit (<checker>)`. No test run, a failing run, or doubt about what the diff touches: review it.

Reviewer: a read-only model from the other family than the author (SKILL.md Guardrail G6), on the diff, by the checker rule (`CHECK_ORDER` minus the writer's family): `critique <file> --role dev --review-of <author>` (or `--role ui` for UI code-only reviews). A `gem-app` Dev code review is allowed only when the diff and required context are attached with `--in`, and its family differs from the author. UI design: user Design QA is the real review. ★: review, then user approval.

Reviewer fails any pass without pasted verification output (`[BLOCKING]`). Rounds, `[FOLLOW-UP]` to-dos, and escalations follow SKILL.md Tools (critique).

## Stage 6: Log, then stop

1. Worker edits working tree (`--edit`); `delegate` logs to `docs/logs/<task-id>.md`. Only save `.pipeline/pending/<run_id>.diff` when Stage 5 `critique` runs (record only, never applied; skip for light fixes and `--edit-auto` runs).
2. Commit on a fix branch, push it and open the PR without asking (`main` blocked); run `graphify update .` only when code structure or symbols changed (skip for copy/style/value tweaks).
3. Post summary (tier, model run, files changed, repro before/after, verdict, stale items, PR link) and stop (SKILL.md G10). On Ivan's "merge": merge the PR, and for approved-artifact fixes run `pipeline-log.py append-run` with inputs/refs (`references/run-log.md`). Deploy only on Ivan's separate release OK. No `git apply`, re-verify, or sha256 check.

## Fallbacks during a fix

SKILL.md Tools apply unchanged; report every switch in summary; no silent mid-batch swaps.

## Hard stops

End immediately with a question instead of a fix when:
1. Bug does not reproduce (Stage 2).
2. Fix forces a choice between two valid behaviors (escalate to UX/user).
3. Fix changes `tokens.json` structure, PRD scope, or approved UX flow (rework at owning step).
4. Fix needs existing tests changed (needs reviewer approval: SKILL.md Lesson 7).
5. No allowed model remains.
6. Any `repo-guard` non-zero exit.
