#!/usr/bin/env python3
"""Task registry + file-lock helper for product-workspace (Gate 4).

Locks are coordination hints only — Git remains the final conflict detector.
Single-process, no daemon: read-modify-write on indexes/tasks.yaml.

Usage:
  tasklock.py claim TASK_ID --file PATH --owner NAME [--ttl-hours N] [--registry PATH]
  tasklock.py release TASK_ID [--file PATH] [--registry PATH]
  tasklock.py status [--registry PATH]
  tasklock.py set-status TASK_ID STATUS [--registry PATH]

A claim is refused when another task holds an unexpired lock on the file.
Expired locks are reclaimed automatically (with a warning).
set-status 'done' releases that task's remaining locks.
"""
import argparse
import copy
import datetime as dt
import fcntl
import json
import os
import re
import subprocess
import sys
from contextlib import contextmanager


def _default_registry():
    # Resolve against the git root so subdirectory invocations work.
    try:
        root = subprocess.check_output(
            ["git", "rev-parse", "--show-toplevel"],
            stderr=subprocess.DEVNULL,
        ).decode().strip()
        return os.path.join(root, "indexes/tasks.yaml")
    except (OSError, subprocess.CalledProcessError):
        return "indexes/tasks.yaml"


DEFAULT_REGISTRY = _default_registry()
DEFAULT_TTL_HOURS = 24
STATUSES = ("open", "in_progress", "blocked", "in_review", "done", "paused")


def now():
    return dt.datetime.now(dt.timezone.utc)


# --- Minimal YAML (stdlib only; macOS python3 has no PyYAML) -------------
# Handles the small subset indexes/tasks.yaml uses: top-level scalars, plus
# `tasks:`/`locks:` lists of flat mappings whose values are scalars or
# scalar lists. Unknown constructs are not supported; extend _parse if the
# registry grows.

_SNAPSHOT = {}
_RAW = {}
_HEADER = {}
_AFTER = {}
_ORDER = {}
_NUM = re.compile(r"-?\d+(\.\d+)?")


def _split_kv(text):
    key, _, rest = text.partition(":")
    return key.strip(), rest


def _strip_inline_comment(text):
    # YAML comments start at " #" outside quotes; keep "#" inside quotes.
    if "#" not in text:
        return text
    out = []
    quote = None
    i, n = 0, len(text)
    while i < n:
        ch = text[i]
        if quote:
            out.append(ch)
            if ch == "\\" and quote == '"' and i + 1 < n:
                i += 1
                out.append(text[i])
            elif ch == quote:
                quote = None
        elif ch in "\"'":
            quote = ch
            out.append(ch)
        elif ch == "#" and i > 0 and text[i - 1] in " \t":
            break
        else:
            out.append(ch)
        i += 1
    return "".join(out).rstrip()


def _scalar(text):
    s = _strip_inline_comment(text).strip()
    if s in ("", "null", "~", "None"):
        return None
    if s == "[]":
        return []
    if len(s) >= 2 and s[0] == '"' and s[-1] == '"':
        try:
            return json.loads(s)
        except ValueError:
            return s[1:-1]
    if len(s) >= 2 and s[0] == "'" and s[-1] == "'":
        return s[1:-1].replace("''", "'")
    if s in ("true", "True"):
        return True
    if s in ("false", "False"):
        return False
    if _NUM.fullmatch(s):
        return float(s) if "." in s else int(s)
    return s


def _parse(text):
    data = {}
    header = []
    after = {}
    order = []
    started = False
    section = None
    item = None
    last_key = None
    top = None
    for line in text.splitlines():
        stripped = line.strip()
        is_blank = stripped == ""
        is_comment = stripped.startswith("#")
        if not started:
            if is_blank or is_comment:
                header.append(line)
                continue
            started = True
        if is_blank or is_comment:
            after.setdefault(top, []).append(line)
            continue
        indent = len(line) - len(line.lstrip(" "))
        if indent == 0:
            key, rest = _split_kv(stripped)
            if key not in ("schema_version", "tasks", "locks"):
                raise ValueError(f"unsupported YAML key: {key}")
            order.append(key)
            top = key
            after.setdefault(key, [])
            if key == "schema_version":
                data[key] = _scalar(rest)
                section = None
            else:
                if rest.strip() not in ("", "[]"):
                    raise ValueError(f"unsupported inline value for {key}: {rest.strip()}")
                section = key
                data.setdefault(key, [])
                item = last_key = None
            continue
        if section is None:
            raise ValueError(f"unsupported YAML line: {stripped}")
        if stripped.startswith("- "):
            rest = stripped[2:].strip()
            if indent <= 2:
                item = {}
                data[section].append(item)
                if ":" in rest:
                    key, val = _split_kv(rest)
                    item[key] = _scalar(val)
                    last_key = key
            elif item is not None and last_key:
                if not isinstance(item.get(last_key), list):
                    item[last_key] = []
                item[last_key].append(_scalar(rest))
            else:
                raise ValueError(f"unsupported YAML line: {stripped}")
        elif item is not None and ":" in stripped and indent == 4:
            key, val = _split_kv(stripped)
            item[key] = _scalar(val) if val.strip() else []
            last_key = key
        else:
            raise ValueError(f"unsupported YAML line: {stripped}")
    return data, header, after, order


def _needs_quote(s):
    if s == "" or s != s.strip():
        return True
    if s.lower() in ("null", "true", "false", "~"):
        return True
    if _NUM.fullmatch(s):
        return True
    if s[0] in "-?:,[]{}#&*!|>'\"%@`":
        return True
    return ": " in s or " #" in s


def _fmt(value):
    if value is None:
        return "null"
    if value is True:
        return "true"
    if value is False:
        return "false"
    if isinstance(value, (int, float)):
        return str(value)
    s = str(value)
    return json.dumps(s) if _needs_quote(s) else s


def _dump(data, header, after, order):
    out = list(header)
    keys = [k for k in order if k in data]
    if "schema_version" not in keys:
        keys.insert(0, "schema_version")
    for k in ("tasks", "locks"):
        if k not in keys:
            keys.append(k)
    for key in keys:
        value = data.get(key)
        if key in ("tasks", "locks"):
            items = value or []
            if not items:
                out.append(f"{key}: []")
            else:
                out.append(f"{key}:")
                for item in items:
                    first = True
                    for k, v in item.items():
                        prefix = "  - " if first else "    "
                        first = False
                        if isinstance(v, list):
                            if v:
                                out.append(f"{prefix}{k}:")
                                out.extend(f"      - {_fmt(x)}" for x in v)
                            else:
                                out.append(f"{prefix}{k}: []")
                        else:
                            out.append(f"{prefix}{k}: {_fmt(v)}")
        else:
            out.append(f"{key}: {_fmt(value)}")
        out.extend(after.get(key, []))
    return "\n".join(out) + "\n"


def load(path):
    try:
        with open(path) as f:
            text = f.read()
    except FileNotFoundError:
        sys.exit(f"ERROR: registry not found: {path}")
    try:
        data, header, after, order = _parse(text)
    except ValueError as exc:
        sys.exit(f"ERROR: {exc} (in {path})")
    data.setdefault("tasks", [])
    data.setdefault("locks", [])
    _SNAPSHOT[path] = copy.deepcopy(data)
    _RAW[path] = text
    _HEADER[path] = header
    _AFTER[path] = after
    _ORDER[path] = order
    return data


def save(path, data):
    # Unchanged data is written back verbatim, so a load/save round-trip is
    # byte-identical. On rewrite, leading comments and each section's
    # commented example block are preserved.
    if path in _RAW and data == _SNAPSHOT.get(path):
        text = _RAW[path]
    else:
        text = _dump(data, _HEADER.get(path, []), _AFTER.get(path, {}),
                     _ORDER.get(path, []))
    # Atomic replace: readers never observe a half-written registry.
    tmp = path + ".tmp"
    with open(tmp, "w") as f:
        f.write(text)
    os.replace(tmp, path)
    _SNAPSHOT[path] = copy.deepcopy(data)
    _RAW[path] = text


@contextmanager
def write_lock(path):
    """Inter-process exclusion: serializes load -> check -> save across
    claim/release/set-status, so two simultaneous claims cannot both pass
    the conflict check. flock is released by the OS if the process dies."""
    try:
        f = open(path + ".lock", "w")
    except FileNotFoundError:
        sys.exit(f"ERROR: registry not found: {path}")
    with f:
        fcntl.flock(f, fcntl.LOCK_EX)
        yield


def unexpired(lock, t):
    return dt.datetime.fromisoformat(lock["expires"]) > t


def cmd_claim(args):
    with write_lock(args.registry):
        return _claim(args)


def _claim(args):
    data = load(args.registry)
    t = now()
    expires = t + dt.timedelta(hours=args.ttl_hours)

    # Phase 1: check ALL requested files before writing anything (all-or-nothing).
    conflicts = []
    for path in args.file:
        for lock in data["locks"]:
            if lock["path"] == path and lock["task"] != args.task_id and unexpired(lock, t):
                conflicts.append(lock)
    if conflicts:
        print("CLAIM REFUSED:")
        for c in conflicts:
            print(f"  {c['path']}")
            print(f"    held by task {c['task']} (owner {c['owner']}), expires {c['expires']}")
        print("  One active editor per file — request changes from the owner"
              " or wait for expiry (global/workflows/handoffs.md).")
        return 1

    # Phase 2: drop expired locks on these paths, then write our locks.
    data["locks"] = [l for l in data["locks"]
                     if not (l["path"] in args.file and not unexpired(l, t))]
    for path in args.file:
        if any(l["path"] == path and l["task"] == args.task_id for l in data["locks"]):
            data["locks"] = [l for l in data["locks"] if l["path"] != path]  # refresh
        data["locks"].append({
            "path": path, "task": args.task_id, "owner": args.owner,
            "acquired": t.isoformat(timespec="seconds"),
            "expires": expires.isoformat(timespec="seconds"),
        })
        print(f"LOCKED  {path}  (task {args.task_id}, expires {expires.isoformat(timespec='seconds')})")

    task = next((x for x in data["tasks"] if x["id"] == args.task_id), None)
    if task is None:
        data["tasks"].append({
            "id": args.task_id, "project": None, "role": None, "owner": args.owner,
            "contributors": [], "scope": "", "files": list(args.file),
            "status": "in_progress",
            "created": t.isoformat(timespec="seconds"),
            "updated": t.isoformat(timespec="seconds"),
        })
    else:
        for path in args.file:
            if path not in task["files"]:
                task["files"].append(path)
        task["owner"] = args.owner
        task["updated"] = t.isoformat(timespec="seconds")
    save(args.registry, data)
    print(f"OK: claim recorded for task {args.task_id}")
    return 0


def cmd_release(args):
    with write_lock(args.registry):
        return _release(args)


def _release(args):
    data = load(args.registry)
    before = len(data["locks"])
    data["locks"] = [
        l for l in data["locks"]
        if not (l["task"] == args.task_id and (args.file is None or l["path"] in args.file))
    ]
    released = before - len(data["locks"])
    task = next((x for x in data["tasks"] if x["id"] == args.task_id), None)
    if task:
        task["updated"] = now().isoformat(timespec="seconds")
    save(args.registry, data)
    if released:
        print(f"RELEASED {released} lock(s) for task {args.task_id}")
    else:
        print(f"NOTE: no locks held by task {args.task_id} (idempotent)")
    return 0


def cmd_status(args):
    data = load(args.registry)
    t = now()
    print(f"Tasks ({len(data['tasks'])}):")
    if not data["tasks"]:
        print("  (none)")
    for x in data["tasks"]:
        print(f"  {x['id']:<12} {x['status']:<12} owner={x['owner']}  files={len(x['files'])}")
    print(f"Locks ({len(data['locks'])}):")
    if not data["locks"]:
        print("  (none)")
    for l in data["locks"]:
        state = "active" if unexpired(l, t) else "EXPIRED"
        print(f"  {l['path']:<60} {l['task']} ({l['owner']}) {state} until {l['expires']}")
    return 0


def cmd_set_status(args):
    with write_lock(args.registry):
        return _set_status(args)


def _set_status(args):
    if args.status not in STATUSES:
        print(f"ERROR: status must be one of {', '.join(STATUSES)}")
        return 1
    data = load(args.registry)
    task = next((x for x in data["tasks"] if x["id"] == args.task_id), None)
    if task is None:
        print(f"ERROR: unknown task {args.task_id}")
        return 1
    task["status"] = args.status
    task["updated"] = now().isoformat(timespec="seconds")
    if args.status == "done":
        n = len([l for l in data["locks"] if l["task"] == args.task_id])
        data["locks"] = [l for l in data["locks"] if l["task"] != args.task_id]
        print(f"RELEASED {n} lock(s): task marked done")
    save(args.registry, data)
    print(f"OK: {args.task_id} -> {args.status}")
    return 0


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--registry", default=DEFAULT_REGISTRY, help="path to tasks.yaml")
    sub = p.add_subparsers(dest="cmd", required=True)

    c = sub.add_parser("claim", help="claim file lock(s) for a task")
    c.add_argument("task_id")
    c.add_argument("--file", action="append", required=True, help="repo-relative path (repeatable)")
    c.add_argument("--owner", required=True)
    c.add_argument("--ttl-hours", type=float, default=DEFAULT_TTL_HOURS)
    c.set_defaults(func=cmd_claim)

    r = sub.add_parser("release", help="release a task's lock(s)")
    r.add_argument("task_id")
    r.add_argument("--file", action="append", help="release only these files (default: all)")
    r.set_defaults(func=cmd_release)

    s = sub.add_parser("status", help="show tasks and locks")
    s.set_defaults(func=cmd_status)

    st = sub.add_parser("set-status", help="update task status")
    st.add_argument("task_id")
    st.add_argument("status", choices=STATUSES)
    st.set_defaults(func=cmd_set_status)

    args = p.parse_args()
    sys.exit(args.func(args))


if __name__ == "__main__":
    main()
