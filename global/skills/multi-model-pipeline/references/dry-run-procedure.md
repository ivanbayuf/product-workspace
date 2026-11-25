# Dry-run procedure (observation-only, end to end)

Use when the user orders a full dry run to verify the pipeline tooling. The rule set lives in SKILL.md 'Dry runs (observation-only)' — this file is the concrete procedure.

## Setup

1. Fresh folder (never reuse the previous run's project or .pipeline). Copy the minimal project files from the original test project (PRD.md, tokens.json, screens).
2. Seed a feature with a DELIBERATE failing test so the Dev step-2 fix loop is real: e.g. dev/counter.py with a wrong operator + dev/test_counter.py — verify the test fails BEFORE the run starts.
3. Every state change in the run goes through the live pipeline-log.py (append-run, set-state, park, resume, status). Never hand-write state.json or runs.jsonl.

## Per-step loop

For each step in .pipeline/dry-run.md (saved there BEFORE acting):
- Run exactly what the step says. Steps that park a model failure use the section 4 prompt format verbatim and save the prompt in the parked file (--prompt); verify the parked file's prompt contains the required phrases before judging the step.
- A 'choose N!' step is a real resume of the parked run plus the worker's real execution (agy fix loop, real review) — simulate only the failure, never the work.
- After each step: append one observation line to .pipeline/observations.jsonl: {expected, happened, classification} where classification is 'match', 'code bug in pipeline-log.py', or 'skill-following issue'. Say pass/fail for the step in the reply, then stop if the user ordered step-by-step stops.

## After the run

1. List every observations.jsonl line split into: code bugs vs skill-following issues (matches omitted or noted as clean).
2. Never patch code or SKILL.md mid-run; fixes come only after the user approves the split.
3. End with one short summary: what was fixed this round, test counts, review verdict, and the dry run's checks as pass/fail.

## Recurrent checks worth seeding

- Run-ID uniqueness: seed state.json (in a scratch .pipeline) with used run_ids while runs.jsonl is absent — this exercises next_run_id's state.json scan.
- Park->resume cleanup: after resume, status must show no parked entry left behind.
- Ref-value staleness: change a referenced token value and confirm only the screens/items referencing it go STALE.
- Fallback standing decision: with the primary model 'at quota', the step must use the user's standing fallback without prompting and log the fallback reason verbatim.

## Known open issue (do not treat as a check failure)

- append-run uses setdefault for run_id/time on existing state entries, so a resumed entry keeps the PARK run's id instead of the completing run's. Logged as a low code bug; fix via the Dev pipeline (user approval) before relying on it.
