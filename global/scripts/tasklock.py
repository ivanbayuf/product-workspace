#!/usr/bin/env python3
"""Task lock/claim helper for product-workspace (Gate 4).

Locks are coordination hints only — Git remains the final conflict detector.
Single-process, no daemon: read-modify-write on <git-common-dir>/tasklocks.json
by default (untracked; coordinates file locks on the same host/clone only —
cross-machine conflicts are caught by Git merge detection and docs/logs/<TASK-ID>.md;
tasklocks.json status is local to that clone, while docs/logs/<TASK-ID>.md is the
synced task-status source for todo.py), merging/seeding task metadata read-only
from tracked indexes/tasks.json, or an isolated --registry PATH.

Usage:
  tasklock.py claim TASK_ID --file PATH --owner NAME [--ttl-hours N] [--registry PATH]
  tasklock.py release TASK_ID [--file PATH] [--registry PATH]
  tasklock.py status [--registry PATH]
  tasklock.py set-status TASK_ID STATUS [--registry PATH]

A claim is refused when another task holds an unexpired lock on the file.
Expired locks are reclaimed automatically.
set-status 'done' releases that task's remaining locks.
"""
import argparse
import copy
import datetime as dt
import fcntl
import json
import math
import os
import subprocess
import sys
from contextlib import contextmanager


def _default_registry():
    # Resolve against the shared git common dir so linked worktrees share locks
    # without modifying tracked indexes/tasks.json.
    try:
        common_dir = subprocess.check_output(
            ["git", "rev-parse", "--git-common-dir"],
            stderr=subprocess.DEVNULL,
        ).decode().strip()
        if common_dir:
            return os.path.abspath(os.path.join(common_dir, "tasklocks.json"))
    except (OSError, subprocess.CalledProcessError):
        pass
    if os.path.isdir(".git"):
        return os.path.abspath(os.path.join(".git", "tasklocks.json"))
    return os.path.abspath("tasklocks.json")


def _tracked_tasks_path():
    try:
        top = subprocess.check_output(
            ["git", "rev-parse", "--show-toplevel"],
            stderr=subprocess.DEVNULL,
        ).decode().strip()
        if top:
            p = os.path.join(top, "indexes", "tasks.json")
            if os.path.isfile(p):
                return p
    except (OSError, subprocess.CalledProcessError):
        pass
    return None


DEFAULT_TTL_HOURS = 24
STATUSES = ("open", "in_progress", "blocked", "in_review", "done", "paused")

# Last loaded state per registry path, for no-op saves.
_SNAPSHOT = {}


def now():
    return dt.datetime.now(dt.timezone.utc)


# --- Registry I/O ---------------------------------------------------------

def _write(path, data):
    tmp = path + ".tmp"
    with open(tmp, "w") as f:
        json.dump(data, f, indent=2, ensure_ascii=False, allow_nan=False)
        f.write("\n")
    os.replace(tmp, path)


def _reject_constant(value):
    raise ValueError(f"non-standard JSON constant {value}")


def _parse_float(value):
    number = float(value)
    if not math.isfinite(number):
        raise ValueError(f"non-finite JSON number {value}")
    return number


TASK_FIELDS = ("id", "status", "owner", "files")
LOCK_FIELDS = ("path", "task", "owner", "expires")


def load(path):
    if os.path.isdir(path):
        sys.exit(f"ERROR: registry not found: {path}")
    try:
        with open(path) as f:
            text = f.read()
    except FileNotFoundError:
        sys.exit(f"ERROR: registry not found: {path}")
    try:
        data = json.loads(text, parse_float=_parse_float,
                          parse_constant=_reject_constant)
    except json.JSONDecodeError as exc:
        sys.exit(f"ERROR: invalid JSON in {path}: {exc.msg} "
                 f"(line {exc.lineno}, column {exc.colno})")
    except ValueError as exc:
        sys.exit(f"ERROR: invalid JSON in {path}: {exc}")
    if not isinstance(data, dict):
        sys.exit(f"ERROR: invalid registry {path}: expected a JSON object")
    tasks = data.setdefault("tasks", [])
    locks = data.setdefault("locks", [])
    if not isinstance(tasks, list):
        sys.exit(f"ERROR: invalid registry {path}: tasks must be a list")
    if not isinstance(locks, list):
        sys.exit(f"ERROR: invalid registry {path}: locks must be a list")
    for task in tasks:
        if not isinstance(task, dict) or any(k not in task for k in TASK_FIELDS):
            sys.exit(f"ERROR: invalid registry {path}: each task needs "
                     f"{', '.join(TASK_FIELDS)}")
        if not isinstance(task["files"], list):
            sys.exit(f"ERROR: invalid registry {path}: task {task['id']} files must be a list")
    for lock in locks:
        if not isinstance(lock, dict) or any(k not in lock for k in LOCK_FIELDS):
            sys.exit(f"ERROR: invalid registry {path}: each lock needs "
                     f"{', '.join(LOCK_FIELDS)}")
        try:
            exp = dt.datetime.fromisoformat(lock["expires"])
        except (TypeError, ValueError):
            sys.exit(f"ERROR: invalid registry {path}: invalid expires timestamp {lock['expires']!r}")
        if exp.tzinfo is None or exp.utcoffset() is None:
            sys.exit(f"ERROR: invalid registry {path}: expires must include timezone: {lock['expires']!r}")
    _SNAPSHOT[path] = copy.deepcopy(data)
    return data


def save(path, data):
    # Unchanged data is not rewritten, so a load/save round-trip is a no-op.
    if path in _SNAPSHOT and data == _SNAPSHOT[path]:
        return
    _write(path, data)
    _SNAPSHOT[path] = copy.deepcopy(data)


@contextmanager
def write_lock(path, create=False):
    """Inter-process exclusion: serializes load -> check -> save across
    claim/release/set-status, so two simultaneous claims cannot both pass
    the conflict check. flock is released by the OS if the process dies."""
    if os.path.exists(path):
        if not os.path.isfile(path):
            sys.exit(f"ERROR: registry not found: {path}")
    elif not create:
        sys.exit(f"ERROR: registry not found: {path}")
    else:
        parent = os.path.dirname(path)
        if parent:
            os.makedirs(parent, exist_ok=True)
    try:
        f = open(path + ".lock", "w")
    except FileNotFoundError:
        sys.exit(f"ERROR: registry not found: {path}")
    with f:
        fcntl.flock(f, fcntl.LOCK_EX)
        if create and not os.path.exists(path):
            _write(path, {"tasks": [], "locks": []})
        yield


def _find_tracked_task(task_id):
    tracked_path = _tracked_tasks_path()
    if not tracked_path:
        return None
    tracked = load(tracked_path)
    match = next((x for x in tracked["tasks"] if x["id"] == task_id), None)
    return copy.deepcopy(match) if match is not None else None


def _parse_updated(task):
    val = task.get("updated")
    if not isinstance(val, str):
        return None
    try:
        return dt.datetime.fromisoformat(val)
    except ValueError:
        return None


def _tracked_is_newer(tracked_task, overlay_task):
    t_ts = _parse_updated(tracked_task)
    o_ts = _parse_updated(overlay_task)
    if t_ts is None or o_ts is None:
        return False
    try:
        return t_ts > o_ts
    except TypeError:
        return False


def _get_or_seed_task(data, task_id, auto_seed):
    idx = next((i for i, x in enumerate(data["tasks"]) if x["id"] == task_id), None)
    if not auto_seed:
        return data["tasks"][idx] if idx is not None else None
    tracked = _find_tracked_task(task_id)
    if idx is None:
        if tracked is not None:
            data["tasks"].append(tracked)
        return tracked
    if tracked is not None and _tracked_is_newer(tracked, data["tasks"][idx]):
        data["tasks"][idx] = tracked
    return data["tasks"][idx]


def unexpired(lock, t):
    return dt.datetime.fromisoformat(lock["expires"]) > t


def cmd_claim(args):
    with write_lock(args.registry, create=getattr(args, "auto_create", False)):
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
              " or wait for expiry (global/standards/handoffs.md).")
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

    task = _get_or_seed_task(data, args.task_id, getattr(args, "auto_create", False))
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
    with write_lock(args.registry, create=getattr(args, "auto_create", False)):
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
    if getattr(args, "auto_create", False):
        overlay = load(args.registry) if os.path.lexists(args.registry) else {"tasks": [], "locks": []}
        tracked_path = _tracked_tasks_path()
        if tracked_path:
            tracked = load(tracked_path)
            merged = {x["id"]: x for x in tracked["tasks"]}
            for x in overlay["tasks"]:
                if x["id"] not in merged or not _tracked_is_newer(merged[x["id"]], x):
                    merged[x["id"]] = x
            tasks = list(merged.values())
        else:
            tasks = overlay["tasks"]
        data = {"tasks": tasks, "locks": overlay["locks"]}
    else:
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
    with write_lock(args.registry, create=getattr(args, "auto_create", False)):
        return _set_status(args)


def _set_status(args):
    if args.status not in STATUSES:
        print(f"ERROR: status must be one of {', '.join(STATUSES)}")
        return 1
    data = load(args.registry)
    task = _get_or_seed_task(data, args.task_id, getattr(args, "auto_create", False))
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
    p.add_argument("--registry", default=None, help="path to lock store (default: <git-common-dir>/tasklocks.json)")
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
    args.auto_create = args.registry is None
    if args.registry is None:
        args.registry = _default_registry()
    sys.exit(args.func(args))


if __name__ == "__main__":
    main()
