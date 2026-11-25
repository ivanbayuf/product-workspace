# PIPE-007 brief: automatic fallback + automatic return in the delegate path

You (ds-flash) implement this. Approved requirement from Ivan, verbatim:

1. Each model's fallback order comes from the step's list in SKILL.md §3. Never invent one.
2. Quota or usage-limit failure: parse the reset time from the error, save a "blocked until" note per model, use the next model in the list until the date passes, then try the original again and clear the note. If no reset time can be parsed, the note expires in 6 hours.
3. Temporary error (timeout, overload, 5xx): retry once, then use the next model for that call only. No note.
4. GUARDS, never violated: (a) never auto-switch a step that handles raw research data to a free model (agy, nemotron, agnes), per AGENTS.md rule 7; (b) never auto-drop claude-opus on a ★ step to a lower model; (c) if no allowed model is left in the list, park and ask me.
5. Every switch, in either direction, is logged in the task log and reported to me in the reply. No asking.
6. Update SKILL.md line 105 accordingly (the codex-only exception becomes this general rule with the guards), as a separate reviewed change I approve.
7. Test with fake errors and fake dates (no real quota used). Report a table of cases, including the guard cases. Then write the same requirement as a short spec for Hermes's worker launcher.

## Implementation constraints

- Files: extend `global/bin/delegate` and, if needed, `global/bin/orca-kit-lib.sh`. Match their existing style and helpers (task_log, append_log, die, alias tables). No new dependencies; bash only.
- The fallback ORDER is caller-supplied: add a flag like `--fallback "<alias alias ...>"` (ordered, first = first fallback). The caller (bot SOULs, orchestrator) copies the order from the step's §3 table. delegate NEVER hardcodes or invents an order.
- Failure classes:
  - Quota/usage limit: parse the reset time from the model's error text (e.g. "resets 2026-12-15", "try again after 03:00 UTC"). Persist per model, e.g. `$KIT_HOME/model-blocks.env` (runtime state, NOT in the repo). While the note is active, skip that model. When the date passes: try the ORIGINAL model first again, and clear the note on success (automatic return). Unparseable reset time -> note expires in 6 hours.
  - Temporary (timeout, overload, 5xx): retry the SAME model once; if it fails again, use the next model for THIS CALL ONLY, write no note.
  - Anything else (unknown error): treat as temporary (retry once, then next, no note) unless it matches the quota patterns.
- Guards, hard:
  - (a) If the inputs are not redacted (--redacted absent) exclude free models (agy, nemotron, agnes) from every automatic switch — consistent with the existing free-model refusal in delegate.
  - (b) With `--star`, if the primary is claude-opus: no automatic switch at all — park and ask.
  - (c) If every remaining list entry is blocked/excluded: park and ask (print the §4 prompt-style message and exit non-zero; never silently degrade).
- Logging/reporting: every switch, both directions (switch-away and automatic return), appended to the task log via append_log and echoed to stdout, e.g. "fallback: codex -> luna-oc (quota, blocked until 2026-12-15T09:00Z)" and "return: luna-oc -> codex (block expired, note cleared)". No approval prompts anywhere in the automatic path.
- Without `--fallback`, behavior is unchanged (fail with the current message) — no auto-switch without a caller-supplied list.

## Tests (fake errors and fake dates only, no real model calls)

Write a standalone test script `global/bin/tests/test-delegate-fallback.sh` (bash, no network, no real delegate calls to models): inject fake failures by stubbing the model-invocation layer (e.g. a test double for the run command or a DELEGATE_TEST_STUB env hook you add). Cover at least:

| # | Case | Expected |
|---|------|----------|
| 1 | quota error with parseable reset time | note saved with that date; next model used; switch logged |
| 2 | same call after reset date passes (fake clock) | original model tried first; note cleared; return logged |
| 3 | quota error, unparseable reset | note expires in 6h |
| 4 | temporary 5xx/timeout | one retry of same model, then next for this call only, no note written |
| 5 | unknown error | treated as temporary (same as 4) |
| 6 | guard (a): raw data, next in list is a free model | free model skipped; continue list or park |
| 7 | guard (b): --star, primary claude-opus fails | no auto-switch; park and ask |
| 8 | guard (c): all list entries blocked/excluded | park and ask, non-zero exit |
| 9 | no --fallback flag | unchanged behavior (fail as before) |
| 10 | blocked model skipped at call start (note active) | next model used without a failed attempt |

Run the suite, make it pass, and paste the case table (case, injected error, result, pass/fail) into your summary file docs/dev/PIPE-007-summary.md.

## Deliverables

1. `global/bin/delegate` (+ lib if needed) implementing the above.
2. `global/bin/tests/test-delegate-fallback.sh` passing.
3. `docs/dev/PIPE-007-summary.md`: what changed, the test case table with results, and design notes (note file format, parse patterns).
4. `docs/dev/PIPE-007-hermes-launcher-spec.md`: the same requirement as a short spec for Hermes's worker launcher (inputs: step, ordered fallback list, star flag, redaction flag; failure classes; blocked-until store; return rule; guards; logging; park condition). Plain spec prose, no code.
5. Log your work in docs/logs/PIPE-007.md (entry: did/found/next).

Do NOT touch SKILL.md — the orchestrator handles that as a separate commit. Do not commit.

## SKILL.md line 105 replacement (applied later as a separate commit, do not edit now)

Current line 105:
- Never switch models automatically. When a model fails, PARK the step and ask. One exception: when codex fails (quota, error, timeout), switch to luna-oc automatically without asking, and report the switch afterwards.

Replacement draft (verbatim, for the separate commit):
- Never switch models automatically. When a model fails, PARK the step and ask. One exception: when the step's §3 fallback list was provided to the runner, it may switch automatically without asking, by failure class: quota or usage limit -> save a "blocked until" note per model (parsed reset time, else 6 hours), use the next model in the list, and when the date passes try the original again and clear the note; temporary errors (timeout, overload, 5xx) -> retry once, then use the next model for that call only. Guards, never violated: raw-research steps never auto-switch to free models (agy, nemotron, agnes); claude-opus is never auto-dropped on a ★ step; if no allowed model remains in the list, park and ask. Every switch, in either direction, is logged in the task log and reported; no asking.

## Hard environment rules (attempt 1 died on this)

- Stay inside the worktree root for EVERY command. Never cd to /tmp or any directory outside it — headless permission auto-reject kills the run. Use a scratch dir like ./.scratch/ inside the worktree for date experiments, and delete it when done.
- This is macOS: BSD date only (no GNU date). Verify date parsing with `date -j -f` forms, inside ./.scratch/.
- docs/logs/PIPE-007.md now exists; read it before your step.

## Resume notes (attempt 2 died at 324s; your delegate + lib edits survived — verify with git diff, do not redo them)

- The scratch block_set run WROTE A FAKE NOTE into the real ~/.config/orca-kit/model-blocks.env. The orchestrator already deleted that file. Your tests MUST NEVER touch ~/.config/orca-kit: set KIT_HOME to a directory INSIDE the worktree (e.g. ./.scratch/kit) and FIRST verify the lib honors a pre-set KIT_HOME — if orca-kit-lib.sh overrides a caller-provided KIT_HOME, fix it to respect the caller's value (tests depend on it).
- Remaining work: 1) verify your delegate + lib edits (bash -n, git diff); 2) write global/bin/tests/test-delegate-fallback.sh (10 cases from the brief) and make it pass; 3) write docs/dev/PIPE-007-summary.md (what changed + test table with results + design notes incl. how KIT_HOME override works); 4) write docs/dev/PIPE-007-hermes-launcher-spec.md; 5) append your entry to docs/logs/PIPE-007.md. 6) rm -rf ./.scratch when done (it is inside the worktree — allowed). 7) No SKILL.md, no commits, stay in the worktree, never touch ~/.config.
