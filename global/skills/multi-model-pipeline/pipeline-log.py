#!/usr/bin/env python3
"""pipeline-log.py — run-log tool for the multi-model pipeline (SKILL.md section 7).

All pipeline state lives in .pipeline/ of the project repo:
  .pipeline/state.json          latest state of every step/item
  .pipeline/runs.jsonl          one line per run, append-only, never edited
  .pipeline/parked/<run_id>.json saved state of a parked step

Rules enforced here:
  - Every write: runs.jsonl line FIRST, then state.json.
  - Stale is NEVER stored; `status` computes it on the fly.
  - No other code may write state.json or runs.jsonl by hand.

Subcommands:
  append-run   log a run; optionally update one or more state entries (set done)
  set-state    write/update one state entry (status done|parked|not_run)
  park         save a parked step (inputs+hashes, partial outputs, prompt, decisions)
  resume       load a parked step, compare input fingerprints, print CHANGED/unchanged
  status       list all state entries with computed staleness

Argparse passes raw strings; JSON values must be valid JSON.
"""

import argparse
import hashlib
import json
import os
import re
import sys
import time

PIPELINE_DIR = os.environ.get("PIPELINE_DIR") or os.path.join(os.getcwd(), ".pipeline")
STATE = os.path.join(PIPELINE_DIR, "state.json")
RUNS = os.path.join(PIPELINE_DIR, "runs.jsonl")
PARKED = os.path.join(PIPELINE_DIR, "parked")

# sentinel: a ref that cannot be resolved (missing key / unreadable file);
# distinct from a JSON null, which is a legitimate value
_UNAVAILABLE = object()

RUN_ID_RE = re.compile(r"^r-\d{4,}$")
KEY_COMPONENT_RE = re.compile(r"^[A-Za-z0-9_-]+$")
ITEM_COMPONENT_RE = re.compile(r"^[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)?$")


def now():
    return time.strftime("%Y-%m-%dT%H:%M:%S%z", time.localtime())


def file_hash(path):
    if not os.path.exists(path):
        return None
    with open(path, "rb") as f:
        return hashlib.sha256(f.read()).hexdigest()


def _json_ref_value(data, dotted):
    cur = data
    for part in dotted.split("."):
        if not isinstance(cur, dict) or part not in cur:
            return _UNAVAILABLE
        cur = cur[part]
    return cur


def _block_indices(lines, i):
    start = i
    while start > 0 and lines[start - 1].strip():
        start -= 1
    end = i
    while end + 1 < len(lines) and lines[end + 1].strip():
        end += 1
    return range(start, end + 1)


def _nonjson_ref_hash(path, ref):
    try:
        with open(path, encoding="utf-8", errors="replace") as f:
            lines = f.read().splitlines()
    except OSError:
        return None
    hit = [i for i, line in enumerate(lines) if ref in line]
    if not hit:
        return hashlib.sha256(b"").hexdigest()
    keep = set()
    for i in hit:
        keep.update(_block_indices(lines, i))
    body = "\n".join(lines[i] for i in sorted(keep))
    return hashlib.sha256(body.encode("utf-8")).hexdigest()


def ref_value(path, ref):
    """Returns (value, available). A parse/read failure or a missing key makes
    the reference unavailable, so is_stale can flag it instead of silently
    comparing None == None (which would look fresh)."""
    if path.endswith(".json"):
        try:
            with open(path, encoding="utf-8") as f:
                data = json.load(f)
        except (OSError, json.JSONDecodeError):
            return None, False
        cur = _json_ref_value(data, ref)
        return cur, cur is not _UNAVAILABLE
    cur = _nonjson_ref_hash(path, ref)
    return cur, cur is not None


def capture_refs(path, refs):
    return {ref: ref_value(path, ref)[0] for ref in refs}


def load_json(path, default):
    if not os.path.exists(path):
        return default
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, json.JSONDecodeError):
        return default  # corrupt file treated as absent, never a traceback


def write_json(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
    os.replace(tmp, path)


def append_runs_line(line):
    os.makedirs(PIPELINE_DIR, exist_ok=True)
    with open(RUNS, "a", encoding="utf-8") as f:
        f.write(json.dumps(line, ensure_ascii=False) + "\n")


def _iter_runs_ids():
    if not os.path.exists(RUNS):
        return
    try:
        with open(RUNS, encoding="utf-8", errors="replace") as f:
            for lineno, ln in enumerate(f, 1):
                ln = ln.strip()
                if not ln:
                    continue
                if "\ufffd" in ln:
                    print(f"warning: {RUNS}:{lineno}: invalid UTF-8 bytes", file=sys.stderr)
                try:
                    obj = json.loads(ln)
                except (json.JSONDecodeError, ValueError) as exc:
                    print(f"warning: {RUNS}:{lineno}: corrupt JSONL line skipped ({exc})", file=sys.stderr)
                    continue
                if isinstance(obj, dict) and isinstance(obj.get("run_id"), str):
                    yield obj["run_id"]
    except OSError as exc:
        print(f"warning: could not read {RUNS}: {exc}", file=sys.stderr)


def _existing_run_ids():
    ids = set(_iter_runs_ids())
    # also scan state.json and parked/: run IDs are unique across all three,
    # so a missing/young/corrupt runs.jsonl must not cause ID reuse or overwrite
    state = load_json(STATE, {})
    if isinstance(state, dict):
        for e in state.values():
            if isinstance(e, dict) and isinstance(e.get("run_id"), str):
                ids.add(e["run_id"])
    if os.path.isdir(PARKED):
        try:
            for name in os.listdir(PARKED):
                if name.endswith(".json") and os.path.isfile(os.path.join(PARKED, name)):
                    ids.add(name[:-5])
        except OSError:
            pass
    return ids


def next_run_id():
    n = 1
    for rid in _existing_run_ids():
        if rid.startswith("r-"):
            try:
                n = max(n, int(rid[2:]) + 1)
            except ValueError:
                pass
    return f"r-{n:04d}"


def array_arg(s, field):
    """Accept either a JSON array or a comma-separated list. A raw string that
    is neither is stored as a single-element list — never double-encoded."""
    if not s:
        return []
    try:
        v = json.loads(s)
        if isinstance(v, list):
            return [str(x) for x in v]
        return [str(v)]
    except (json.JSONDecodeError, ValueError):
        return [t.strip() for t in s.split(",") if t.strip()]


def parse_json_arg(raw, flag, expected_type):
    if not raw:
        return expected_type()
    try:
        val = json.loads(raw)
    except (json.JSONDecodeError, ValueError) as exc:
        print(f"invalid {flag} JSON: {exc}", file=sys.stderr)
        sys.exit(2)
    if not isinstance(val, expected_type):
        print(f"invalid {flag}: expected JSON {expected_type.__name__}", file=sys.stderr)
        sys.exit(2)
    return val


def parse_inputs(json_str):
    """--inputs '[{"file":"tokens.json","refs":["color.primary"]}]' — refs optional."""
    items = parse_json_arg(json_str, "--inputs", list)
    out = []
    for it in items:
        if not isinstance(it, dict) or not isinstance(it.get("file"), str):
            print("invalid --inputs: each item must be an object with a 'file' string", file=sys.stderr)
            sys.exit(2)
        path = it["file"]
        entry = {"file": path, "hash": file_hash(path)}
        if "refs" in it and it["refs"] is not None:
            refs = it["refs"]
            if not isinstance(refs, list) or not all(isinstance(r, str) for r in refs):
                print("invalid --inputs: 'refs' must be a list of strings", file=sys.stderr)
                sys.exit(2)
            if refs:
                entry["refs"] = capture_refs(path, refs)
        out.append(entry)
    return out


def canonical_key_ok(key):
    """<phase>.<step>/<item>; each component is a plain identifier — no
    separators, dots, traversal or empty-looking punctuation strings."""
    if not key or key.count("/") > 1:
        return False
    base, sep, item = key.partition("/")
    if sep and not item:
        return False
    if base.count(".") != 1:
        return False
    phase, step = base.split(".", 1)
    if not (KEY_COMPONENT_RE.fullmatch(phase) and KEY_COMPONENT_RE.fullmatch(step)):
        return False
    if sep and not ITEM_COMPONENT_RE.fullmatch(item):
        return False
    return True


def cmd_append_run(a):
    if a.run_id and a.run_id in _existing_run_ids():
        print(f"duplicate run_id {a.run_id!r}: already exists", file=sys.stderr)
        sys.exit(2)
    run_id = a.run_id or next_run_id()
    if not RUN_ID_RE.fullmatch(run_id):
        print(f"invalid run id {run_id!r}: expected r-\\d{{4,}}", file=sys.stderr)
        sys.exit(2)
    set_state_items = list(parse_json_arg(a.set_state, "--set-state", dict).items())
    for key, upd in set_state_items:
        if not canonical_key_ok(key):
            print(f"invalid state key {key!r}: expected <phase>.<step>/<item> "
                  f"or <phase>.<step>", file=sys.stderr)
            sys.exit(2)
        if not isinstance(upd, dict):
            print(f"invalid --set-state value for {key!r}: expected JSON object", file=sys.stderr)
            sys.exit(2)
    outputs = parse_json_arg(a.outputs, "--outputs", list)
    for o in outputs:
        if not isinstance(o, dict) or not isinstance(o.get("file"), str):
            print("invalid --outputs: each item must be an object with a 'file' string", file=sys.stderr)
            sys.exit(2)
        o.setdefault("hash", file_hash(o["file"]))
    line = {
        "run_id": run_id, "time": now(), "command": a.command,
        "type": a.type, "phase": a.phase, "step": a.step, "item": a.item,
        "model": a.model, "fallback": a.fallback, "reason": a.reason or "",
        "inputs": parse_inputs(a.inputs),
        "outputs": outputs,
        "changed_refs": array_arg(a.changed_refs, "changed_refs"),
        "marked_stale": array_arg(a.marked_stale, "marked_stale"),
        "approval": a.approval,
    }
    append_runs_line(line)  # runs.jsonl first — always

    state = load_json(STATE, {})
    if not isinstance(state, dict):
        state = {}  # corrupted state.json: treat as empty rather than crash
    # marked_stale is NOT stored in state.json — staleness is computed on the fly
    for key, upd in set_state_items:
        e = state.setdefault(key, {})
        e.update(upd)
        e["run_id"] = run_id
        e["time"] = line["time"]
        if line["inputs"]:
            e["inputs"] = line["inputs"]
        if upd.get("status") == "done":
            e["output_hash"] = (line["outputs"][0]["hash"]
                                if line["outputs"] else None)
    write_json(STATE, state)  # then state.json
    print(json.dumps({"run_id": run_id, "runs.jsonl": "appended",
                      "state.json": "updated"}, ensure_ascii=False))


def cmd_set_state(a):
    if not canonical_key_ok(a.key):
        print(f"invalid key {a.key!r}: expected <phase>.<step>/<item> "
              f"or <phase>.<step>", file=sys.stderr)
        sys.exit(2)
    state = load_json(STATE, {})
    if not isinstance(state, dict):
        state = {}
    e = state.setdefault(a.key, {})
    for k, v in (("status", a.status), ("approved", a.approved),
                 ("model", a.model), ("output", a.output)):
        if v is not None:
            e[k] = v
    if a.inputs:
        e["inputs"] = parse_inputs(a.inputs)
    write_json(STATE, state)
    print(f"state.json updated: {a.key} -> {e.get('status')}")


def is_stale(entry):
    """Section 7 staleness rules, computed on the fly against stored ref
    baselines:
    - input file missing -> stale
    - list-form refs (legacy, no stored values) -> stale, no baseline values
    - hash unchanged -> fresh
    - hash changed:
        - no refs -> stale (whole file used)
        - compare each current ref value with its stored baseline; any
          difference -> stale
    """
    for inp in entry.get("inputs", []):
        refs = inp.get("refs")
        if isinstance(refs, list):
            if refs:
                return True, "no baseline values"
            refs = None
        cur = file_hash(inp["file"])
        if cur is None:          # input file deleted/missing
            return True, f"{inp['file']} missing"
        if cur == inp.get("hash"):
            continue
        if not refs:
            return True, f"{inp['file']} changed (whole file used)"
        if isinstance(refs, dict):
            hit = []
            for ref, old in refs.items():
                cur, ok = ref_value(inp["file"], ref)
                if not ok or cur != old:
                    hit.append(ref)  # unavailable counts as changed
            if hit:
                return True, f"{inp['file']}: changed refs {hit}"
        else:
            return True, "no baseline values"
    return False, ""


def cmd_status(a):
    state = load_json(STATE, {})
    if not isinstance(state, dict):
        state = {}  # corrupted state.json: treat as empty rather than crash
    if a.key:
        state = {k: v for k, v in state.items() if k == a.key}
    if not state:
        print("no state entries")
        return
    for key, e in sorted(state.items()):
        stale, why = ("", "")
        if e.get("status") == "done":
            stale, why = is_stale(e)
        line = (f"{key}: {e.get('status')}"
                + (f" / STALE ({why})" if stale else "")
                + f" · model={e.get('model')} · run={e.get('run_id')}"
                + (f" · output={e.get('output')}" if e.get("output") else ""))
        print(line)


def cmd_park(a):
    if a.run_id and a.run_id in _existing_run_ids():
        print(f"duplicate run_id {a.run_id!r}: already exists", file=sys.stderr)
        sys.exit(2)
    run_id = a.run_id or next_run_id()
    if not RUN_ID_RE.fullmatch(run_id):
        print(f"invalid run id {run_id!r}: expected r-\\d{{4,}}", file=sys.stderr)
        sys.exit(2)
    key = f"{a.phase}.{a.step}/{a.item}" if a.item else f"{a.phase}.{a.step}"
    if not canonical_key_ok(key):
        print(f"invalid state key {key!r}: expected <phase>.<step>/<item> "
              f"or <phase>.<step>", file=sys.stderr)
        sys.exit(2)
    partial_outputs = parse_json_arg(a.partial_outputs, "--partial-outputs", list)
    for po in partial_outputs:
        if not isinstance(po, dict) or not isinstance(po.get("file"), str):
            print("invalid --partial-outputs: each item must be an object with a 'file' string", file=sys.stderr)
            sys.exit(2)
    data = {
        "run_id": run_id, "time": now(),
        "phase": a.phase, "step": a.step, "item": a.item,
        "reason": a.reason, "model": a.model,
        "inputs": parse_inputs(a.inputs),
        "partial_outputs": partial_outputs,
        "prompt": a.prompt,
        "decisions": parse_json_arg(a.decisions, "--decisions", dict),
        "state_key": f"{a.phase}.{a.step}/{a.item}" if a.item else f"{a.phase}.{a.step}",
    }
    # runs.jsonl first, then parked file, then state.json
    append_runs_line({
        "run_id": run_id, "time": data["time"], "command": "park",
        "type": "park", "phase": a.phase, "step": a.step, "item": a.item,
        "model": a.model, "fallback": None, "reason": a.reason,
        "inputs": data["inputs"], "outputs": [], "changed_refs": [],
        "marked_stale": [], "approval": "none"})
    os.makedirs(PARKED, exist_ok=True)
    write_json(os.path.join(PARKED, f"{run_id}.json"), data)
    state = load_json(STATE, {})
    if not isinstance(state, dict):
        state = {}
    state[key] = {"status": "parked", "model": a.model, "run_id": run_id,
                  "reason": a.reason, "inputs": data["inputs"]}
    write_json(STATE, state)
    print(f"parked as {run_id} ({key})")


def cmd_resume(a):
    if not RUN_ID_RE.fullmatch(a.run_id or ""):
        print(f"invalid run id {a.run_id!r}: expected r-\\d{{4,}}", file=sys.stderr)
        sys.exit(2)
    path = os.path.join(PARKED, f"{a.run_id}.json")
    if not os.path.exists(path):
        print(f"no parked file {path}")
        sys.exit(1)
    p = load_json(path, {})
    changed, unchanged = [], []
    for inp in p.get("inputs", []):
        cur = file_hash(inp["file"])
        (changed if cur != inp.get("hash") else unchanged).append(inp["file"])
    print(f"[Resume {a.run_id}] {p['phase']} step {p['step']}"
          + (f" · {p['item']}" if p.get("item") else ""))
    print(f"reason: {p.get('reason')} · model: {p.get('model')}")
    print("inputs: " + (f"CHANGED: {', '.join(changed)}" if changed else "unchanged"))
    if p.get("partial_outputs"):
        print("partial outputs: " + ", ".join(
            po.get("file", str(po)) if isinstance(po, dict) else str(po)
            for po in p["partial_outputs"]))
    if changed:
        print("Option 1: rerun from start")
    # canonical derivation first; fallback scan only for legacy parked entries
    key = (f"{p['phase']}.{p['step']}/{p['item']}" if p.get("item")
           else f"{p['phase']}.{p['step']}")
    state = load_json(STATE, {})
    e = state.get(key)
    if e is None:  # older parked entries may use a non-canonical key
        for k, v in state.items():
            if isinstance(v, dict) and v.get("run_id") == a.run_id \
                    and v.get("status") == "parked":
                key, e = k, v
                break
    if isinstance(e, dict) and e.get("status") == "parked":
        e["status"] = "not_run"
        e["resumed_from"] = a.run_id
        e["resumed_time"] = now()
        e.pop("reason", None)
        write_json(STATE, state)
        print(f"state.json updated: {key} parked -> not_run (resumed {a.run_id})")
    else:
        print(f"state.json: no parked entry for {a.run_id} (key {key})")


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    sub = ap.add_subparsers(dest="cmd", required=True)

    s = sub.add_parser("append-run")
    s.add_argument("--run-id"), s.add_argument("--command", required=True)
    s.add_argument("--type", required=True, choices=["full", "touch-up", "rework"])
    s.add_argument("--phase", required=True), s.add_argument("--step", required=True)
    s.add_argument("--item"), s.add_argument("--model"), s.add_argument("--fallback")
    s.add_argument("--reason", default="")
    s.add_argument("--inputs", help="JSON [{file, refs?}]")
    s.add_argument("--outputs", help="JSON [{file, hash?}]")
    s.add_argument("--changed-refs", default="")
    s.add_argument("--marked-stale", default="")
    s.add_argument("--approval", default="none")
    s.add_argument("--set-state", help='JSON {key: {status, model, output, ...}}')
    s.set_defaults(func=cmd_append_run)

    s = sub.add_parser("set-state")
    s.add_argument("--key", required=True)
    s.add_argument("--status", required=True, choices=["done", "parked", "not_run"])
    s.add_argument("--approved", choices=["full", "diff", "none"])
    s.add_argument("--model"), s.add_argument("--output")
    s.add_argument("--inputs", help="JSON [{file, refs?}]")
    s.set_defaults(func=cmd_set_state)

    s = sub.add_parser("status")
    s.add_argument("--key")
    s.set_defaults(func=cmd_status)

    s = sub.add_parser("park")
    s.add_argument("--run-id"), s.add_argument("--phase", required=True)
    s.add_argument("--step", required=True), s.add_argument("--item")
    s.add_argument("--model"), s.add_argument("--reason", required=True)
    s.add_argument("--inputs", help="JSON [{file, refs?}]")
    s.add_argument("--partial-outputs", help="JSON [{file, ...}]")
    s.add_argument("--prompt"), s.add_argument("--decisions", help="JSON")
    s.set_defaults(func=cmd_park)

    s = sub.add_parser("resume")
    s.add_argument("--run-id", required=True)
    s.set_defaults(func=cmd_resume)

    a = ap.parse_args()
    a.func(a)


if __name__ == "__main__":
    main()