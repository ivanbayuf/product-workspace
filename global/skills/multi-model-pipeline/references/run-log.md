# Run log: file formats and staleness

Moved from SKILL.md (old §7; now Guardrail G8). Read before running `pipeline-log.py` by hand, changing it, or reasoning about `.pipeline/` state or staleness.

Script & subcommands: `~/code/product-workspace/global/skills/multi-model-pipeline/pipeline-log.py` (`global/skills/multi-model-pipeline/pipeline-log.py` inside `product-workspace`; subcommands: `append-run`, `set-state`, `park`, `resume`, `status`). See `references/invoking-workers.md` for calling worker CLIs and passing JSON args.

- .pipeline/state.json: latest state of every step, overwritten after each run
- .pipeline/runs.jsonl: one line per run, append-only, never edited
- .pipeline/parked/<run_id>.json: saved state of a parked step (see section 5)
- .pipeline/pending/<run_id>.diff: saved before asking approval as review diff for `critique` (record only, never applied, not sha256-checked on ship)

state.json, one entry per step, or per item where a step works per screen or per feature:

```json
{
  "ui.6/checkout-screen": {
    "status": "done",
    "approved": "full",
    "model": "codex",
    "run_id": "r-0042",
    "output": "screens/checkout.tsx",
    "output_hash": "…",
    "inputs": [
      { "file": "tokens.json", "hash": "…", "refs": { "color.primary": "#3366EE", "space.4": "16px" } },
      { "file": "ux-synthesis.md", "hash": "…", "refs": { "F3": "<finding text hash>", "FL2": "<flow text hash>" } }
    ]
  }
}
```

- status: done | parked | not_run. Stale is NEVER stored; it is computed.
- approved: full | diff | none
- refs: the parts of an input the step actually used (token names, finding IDs, flow IDs, feature names). Empty if the whole file was used.

runs.jsonl, one line per run:

```json
{ "run_id": "r-0043", "time": "…", "command": "fix tokens.json \"primary darker\"",
  "type": "touch-up", "phase": "ui", "step": "fix", "item": null,
  "model": "claude", "fallback": null, "reason": "",
  "inputs": [], "outputs": [{ "file": "tokens.json", "hash": "…" }],
  "changed_refs": ["color.primary"],
  "marked_stale": ["ui.6/checkout-screen", "ui.6/cart-screen"],
  "approval": "diff" }
```

- type: full | touch-up | rework

How staleness is computed:
1. For each step or item, compare each input's recorded hash with the file's current hash.
2. If a hash differs and the input has refs: at RUN TIME each ref's value was stored in state.json (JSON inputs: the ref's value, e.g. "refs": {"color.primary": "#3366EE"}; non-JSON files: a hash of the referenced section). Stale = any current ref value differs from the stored one. Never use git HEAD as the baseline — it breaks once files are committed after a step ran.
3. If a hash differs and the input has no refs: stale.
4. Never match refs against the whole file — a dotted ref like `color.primary` never appears literally in nested JSON (`"color": { "primary": … }`), so whole-file substring matching never fires.
5. Legacy entries whose refs are still a LIST of names (no stored values) are stale by definition (`no baseline values`); never fall back to git HEAD for them.

Rules:
- `state.json` tracks recorded pipeline state and artifact hashes for staleness computation — it does **not** grant approval. Approval authority is Ivan's explicit `"merge"` (the merged PR) for git/code or `"push"` for Notion, per `global/standards/workflow.md` and `global/standards/app-AGENTS.md`; fast-lane light fixes skip `.pipeline/` logging (`references/bug-fix-pipeline.md`).
- Every tracked approved artifact has a state entry (e.g. `ui.4/tokens.json`, `approved: "full"`).
  State keys: `<phase>.<step>/<item>`; phase and step are plain identifiers, the ITEM
  component may contain one dot so FILENAME keys like `ui.4/tokens.json` are valid
  (ITEM_COMPONENT_RE = `^[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)?$`).
- append-run OVERWRITES run_id and time on an existing state entry, so a resumed entry
  always carries the completing run's ID, not the park run's.
- Never log an output that was not produced, even in a simulation (`outputs: []`, `output_hash: null`).
- `--edit` changes are already in the working tree before `append-run` (append-run records the output file's hash, and runs.jsonl is append-only). `.pipeline/pending/<run_id>.diff` is saved before asking approval as a review record only, never applied, not sha256-checked on ship.
- Every approved artifact has its own state entry, including its own approval (full/diff) recorded at setup time.
- Run IDs are unique across BOTH runs.jsonl and state.json; a run-id generator that reads only runs.jsonl reuses IDs whenever runs.jsonl is missing or younger than state.json.
- status reads state.json and computes staleness on the fly.
- After any run: write the runs.jsonl line first, then update state.json. If they disagree, runs.jsonl wins.
- state.json is a cache: everything in it is derivable from runs.jsonl plus the artifacts.
- Screens must use token names, never raw values. UX items need stable IDs.
- Renaming a token or ID counts as a change to everything that used it: treat it as a full re-approval change.
- pipeline-log.py resolves .pipeline/ from the CURRENT WORKING DIRECTORY (or the
  PIPELINE_DIR env var), never from the script's own location. Run it from the repo root
  you want to log into — a run log must never end up inside the skill folder.
- After running pipeline-log.py or pytest inside a repo folder, delete .pytest_cache/
  and __pycache__/ from it before `git add` of that folder — a folder add sweeps the
  cache dirs into the commit.
