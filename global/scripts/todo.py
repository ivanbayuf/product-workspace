#!/usr/bin/env python3
"""Shared To-Do ledger and daily digest across Orca (laptop) and Hermes (mobile).

Reads:
  - indexes/todos.md           (personal / ad-hoc to-dos)
  - indexes/tasks.json         (active / in_review / blocked tasks)
  - docs/logs/<TASK-ID>.md     (latest Next: line per active task)
  - .pipeline/plans/backlog.md (open parked backlog items)

Usage:
  todo.py add "<text>" [--due YYYY-MM-DD] [--source orca|hermes|cli] [--sync]
  todo.py done <id> [--sync]
  todo.py rm <id> [--sync]
  todo.py list
  todo.py digest [--mode morning|evening] [--pull]
  todo.py sync
"""
import argparse
import datetime as dt
import json
import re
import subprocess
import sys
from pathlib import Path

ITEM_RE = re.compile(r"^- \[( |x)\] #(\d+)\s+(.+)$")
BACKLOG_ITEM_RE = re.compile(r"^(\d+)\.\s+\*\*(.+?)\*\*")
TASK_ID_RE = re.compile(r"\b([A-Z]+-\d+)\b")
BACKLOG_REF_RE = re.compile(r"\bBacklog\s+#(\d+)\b", re.IGNORECASE)


def repo_root(override=None):
    if override:
        return Path(override).resolve()
    script_root = Path(__file__).resolve().parents[2]
    if (script_root / "indexes").is_dir():
        return script_root
    try:
        out = subprocess.check_output(
            ["git", "rev-parse", "--show-toplevel"],
            stderr=subprocess.DEVNULL,
        ).decode().strip()
        return Path(out)
    except (OSError, subprocess.CalledProcessError):
        return script_root


def today_str(today=None):
    return (today or dt.date.today()).isoformat()


def _run_git(root, args, check=True):
    return subprocess.run(
        ["git", "-C", str(root), *args],
        capture_output=True,
        text=True,
        check=check,
    )


def parse_todos(path):
    """Parse indexes/todos.md into open and done item dicts."""
    if not path.exists():
        return [], []
    open_items, done_items = [], []
    section = None
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if line == "## Open":
            section = "open"
            continue
        if line == "## Done":
            section = "done"
            continue
        m = ITEM_RE.match(line)
        if not m:
            continue
        checked, num, rest = m.group(1) == "x", int(m.group(2)), m.group(3)
        due_m = re.search(r"due:(\d{4}-\d{2}-\d{2})", rest)
        item = {
            "id": num,
            "done": checked,
            "raw": line,
            "text": rest.split(" · ")[0].strip(),
            "meta": rest,
            "due": due_m.group(1) if due_m else None,
        }
        if section == "done" or checked:
            done_items.append(item)
        else:
            open_items.append(item)
    return open_items, done_items


def write_todos(path, open_items, done_items):
    path.parent.mkdir(parents=True, exist_ok=True)
    lines = [
        "# Shared To-Do List",
        "",
        "Managed by `global/scripts/todo.py` (auto-synced across Orca and Hermes).",
        "",
        "## Open",
    ]
    for it in open_items:
        lines.append(it["raw"])
    lines.extend(["", "## Done"])
    for it in done_items:
        lines.append(it["raw"])
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def next_id(open_items, done_items):
    ids = [i["id"] for i in open_items + done_items]
    return (max(ids) + 1) if ids else 1


def _strip_meta(meta):
    return meta.split(" · ")[0].strip()


def cmd_add(root, text, due=None, source="cli", today=None):
    if due:
        dt.date.fromisoformat(due)
    todos_path = root / "indexes" / "todos.md"
    open_items, done_items = parse_todos(todos_path)
    tid = next_id(open_items, done_items)
    parts = [text.strip()]
    if due:
        parts.append(f"due:{due}")
    parts.append(f"added:{today_str(today)}")
    parts.append(f"via:{source}")
    raw = f"- [ ] #{tid} " + " · ".join(parts)
    open_items.append({"id": tid, "done": False, "raw": raw, "text": text.strip(), "meta": raw, "due": due})
    write_todos(todos_path, open_items, done_items)
    print(f"Added #{tid}: {text.strip()}")


def cmd_done(root, tid, today=None):
    todos_path = root / "indexes" / "todos.md"
    open_items, done_items = parse_todos(todos_path)
    target = next((i for i in open_items if i["id"] == tid), None)
    if not target:
        sys.exit(f"error: open to-do #{tid} not found")
    open_items = [i for i in open_items if i["id"] != tid]
    new_raw = target["raw"].replace("- [ ] ", "- [x] ", 1) + f" · done:{today_str(today)}"
    done_items.insert(0, {**target, "done": True, "raw": new_raw})
    write_todos(todos_path, open_items, done_items)
    print(f"Done #{tid}: {_strip_meta(target['text'])}")


def cmd_rm(root, tid):
    todos_path = root / "indexes" / "todos.md"
    open_items, done_items = parse_todos(todos_path)
    before = len(open_items) + len(done_items)
    open_items = [i for i in open_items if i["id"] != tid]
    done_items = [i for i in done_items if i["id"] != tid]
    if len(open_items) + len(done_items) == before:
        sys.exit(f"error: to-do #{tid} not found")
    write_todos(todos_path, open_items, done_items)
    print(f"Removed #{tid}")


def cmd_list(root):
    open_items, _ = parse_todos(root / "indexes" / "todos.md")
    if not open_items:
        print("No open personal to-dos.")
        return
    for it in open_items:
        due = f" (due {it['due']})" if it["due"] else ""
        print(f"#{it['id']} {it['text']}{due}")


def latest_log_info(log_path):
    """Return (next_line, status_line) from the most recent entry in a task log."""
    if not log_path.exists():
        return None, None
    next_line, status_line = None, None
    for line in log_path.read_text(encoding="utf-8").splitlines():
        if line.startswith("## "):
            next_line, status_line = None, None
        elif line.startswith("- Next:"):
            next_line = line[len("- Next:"):].strip()
        elif line.startswith("- Status:"):
            status_line = line[len("- Status:"):].strip().lower()
    return next_line, status_line


def done_task_ids(root):
    """Return set of task IDs marked done in tasks.json or their latest log."""
    done = set()
    tasks_path = root / "indexes" / "tasks.json"
    if tasks_path.exists():
        data = json.loads(tasks_path.read_text(encoding="utf-8"))
        for t in data.get("tasks", []):
            if t.get("status") == "done":
                done.add(t["id"])
    logs_dir = root / "docs" / "logs"
    if logs_dir.is_dir():
        for lp in logs_dir.glob("*.md"):
            _, log_status = latest_log_info(lp)
            if log_status == "done":
                done.add(lp.stem)
    return done


def closed_backlog_ids(root):
    """Return set of backlog item numbers marked CLOSED in backlog.md."""
    backlog_path = root / ".pipeline" / "plans" / "backlog.md"
    if not backlog_path.exists():
        return set()
    closed_ids = set()
    lines = backlog_path.read_text(encoding="utf-8").splitlines()
    for idx, line in enumerate(lines):
        m = BACKLOG_ITEM_RE.match(line.strip())
        if not m:
            continue
        for look in lines[idx + 1:]:
            if BACKLOG_ITEM_RE.match(look.strip()):
                break
            if "CLOSED" in look:
                closed_ids.add(m.group(1))
                break
    return closed_ids


def reconcile_completed(root, today=None):
    """Auto-mark open personal to-dos done when their linked task or backlog item is finished."""
    todos_path = root / "indexes" / "todos.md"
    open_items, done_items = parse_todos(todos_path)
    if not open_items:
        return []
    done_tasks = done_task_ids(root)
    closed_backlog = closed_backlog_ids(root)
    kept, auto_done = [], []
    for it in open_items:
        t_match = TASK_ID_RE.search(it["text"])
        b_match = BACKLOG_REF_RE.search(it["text"])
        is_done = (t_match and t_match.group(1) in done_tasks) or (
            b_match and b_match.group(1) in closed_backlog
        )
        if is_done:
            new_raw = it["raw"].replace("- [ ] ", "- [x] ", 1) + f" · done:{today_str(today)} · auto"
            done_items.insert(0, {**it, "done": True, "raw": new_raw})
            auto_done.append(it)
        else:
            kept.append(it)
    if auto_done:
        write_todos(todos_path, kept, done_items)
    return auto_done


def load_active_tasks(root):
    tasks_path = root / "indexes" / "tasks.json"
    if not tasks_path.exists():
        return [], []
    data = json.loads(tasks_path.read_text(encoding="utf-8"))
    in_review, active = [], []
    for t in data.get("tasks", []):
        status = t.get("status", "open")
        nxt, log_status = latest_log_info(root / "docs" / "logs" / f"{t['id']}.md")
        if status == "done" or log_status == "done":
            continue
        entry = {"id": t["id"], "status": status, "owner": t.get("owner", "?"), "next": nxt}
        if status == "in_review":
            in_review.append(entry)
        else:
            active.append(entry)
    return in_review, active


def load_open_backlog(root):
    backlog_path = root / ".pipeline" / "plans" / "backlog.md"
    if not backlog_path.exists():
        return []
    items = []
    lines = backlog_path.read_text(encoding="utf-8").splitlines()
    for idx, line in enumerate(lines):
        m = BACKLOG_ITEM_RE.match(line.strip())
        if not m:
            continue
        closed = False
        for look in lines[idx + 1:]:
            if BACKLOG_ITEM_RE.match(look.strip()):
                break
            if "CLOSED" in look:
                closed = True
                break
        if not closed:
            items.append((m.group(1), m.group(2)))
    return items


def unpushed_notice(root):
    res = _run_git(root, ["status", "--short", "indexes/tasks.json", "docs/logs"], check=False)
    if res.returncode == 0 and res.stdout.strip():
        return "Local unpushed task/log changes exist on this machine."
    return None


def cmd_digest(root, mode="morning", today=None):
    today_iso = today_str(today)
    auto_done = reconcile_completed(root, today=today)
    open_todos, _ = parse_todos(root / "indexes" / "todos.md")
    in_review, active_tasks = load_active_tasks(root)
    backlog = load_open_backlog(root)

    header = "Morning To-Do Digest" if mode == "morning" else "Evening To-Do Wrap-Up"
    out = [f"*{header} ({today_iso})*", ""]
    if auto_done:
        ids = ", ".join(f"#{i['id']}" for i in auto_done)
        out.extend([f"_Auto-completed: {ids}_", ""])
    return _format_digest(out, today_iso, open_todos, in_review, active_tasks, backlog, root), bool(auto_done)


def _short_next(text, limit=90):
    if not text or text == "—":
        return ""
    clean = " ".join(text.split())
    return clean if len(clean) <= limit else clean[: limit - 1].rstrip() + "…"


def _format_digest(out, today_iso, open_todos, in_review, active_tasks, backlog, root):
    due_today = [i for i in open_todos if i["due"] and i["due"] <= today_iso]
    later = [i for i in open_todos if not i["due"] or i["due"] > today_iso]
    has_items = False

    if due_today:
        has_items = True
        out.append("🔥 *Due Today / Overdue*")
        for i in due_today:
            tag = "OVERDUE" if i["due"] < today_iso else "today"
            out.append(f"• #{i['id']} {i['text']} ({tag}: {i['due']})")
        out.append("")

    if later:
        has_items = True
        out.append("✅ *Your To-Dos*")
        for i in later:
            due = f" (due {i['due']})" if i["due"] else ""
            out.append(f"• #{i['id']} {i['text']}{due}")
        out.append("")

    if in_review:
        has_items = True
        out.append("👀 *Waiting for Your Approval*")
        for t in in_review:
            nxt = _short_next(t["next"])
            tail = f" — {nxt}" if nxt else ""
            out.append(f"• {t['id']}{tail}")
        out.append("")

    if active_tasks:
        has_items = True
        out.append("🚧 *In Progress*")
        for t in active_tasks:
            nxt = _short_next(t["next"])
            tail = f" — {nxt}" if nxt else ""
            out.append(f"• {t['id']}{tail}")
        out.append("")

    if not has_items:
        out.extend(["✨ All clear for today — nothing open!", ""])

    if backlog:
        out.append(f"📦 *Backlog:* {len(backlog)} parked item(s)")

    notice = unpushed_notice(root)
    if notice:
        out.append("⚠️ *Heads-up:* Some local task changes aren't pushed to GitHub yet.")

    out.extend(["", "Reply naturally: \"add ...\", \"finished ...\", \"done #1\", or \"remove #1\"."])
    return "\n".join(out)


def pull_if_clean(root):
    status = _run_git(root, ["status", "--porcelain"], check=False)
    if status.returncode == 0 and not status.stdout.strip():
        _run_git(root, ["pull", "--ff-only", "origin", "main"], check=False)


def sync_todos(root):
    """Commit and push indexes/todos.md to origin/main (rebase-retry once on race)."""
    branch = _run_git(root, ["rev-parse", "--abbrev-ref", "HEAD"]).stdout.strip()
    if branch != "main":
        sys.exit(f"error: sync only runs on branch 'main' (currently '{branch}')")
    _run_git(root, ["add", "indexes/todos.md"])
    diff = _run_git(root, ["diff", "--cached", "--quiet", "--", "indexes/todos.md"], check=False)
    if diff.returncode != 0:
        _run_git(root, ["commit", "--only", "indexes/todos.md", "-m", "todo: update indexes/todos.md"])
    push = _run_git(root, ["push", "origin", "main"], check=False)
    if push.returncode != 0:
        _run_git(root, ["pull", "--rebase", "origin", "main"])
        _run_git(root, ["push", "origin", "main"])
    print("Synced indexes/todos.md to origin/main.")


def main(argv=None):
    parser = argparse.ArgumentParser(description="Shared Orca + Hermes To-Do CLI")
    parser.add_argument("--root", help="Override repo root (for tests)")
    sub = parser.add_argument_group("commands")
    sp = parser.add_subparsers(dest="cmd", required=True)

    p_add = sp.add_parser("add", help="Add a personal to-do")
    p_add.add_argument("text")
    p_add.add_argument("--due", help="YYYY-MM-DD")
    p_add.add_argument("--source", default="cli", choices=["orca", "hermes", "cli"])
    p_add.add_argument("--sync", action="store_true")

    p_done = sp.add_parser("done", help="Mark a to-do done")
    p_done.add_argument("id", type=int)
    p_done.add_argument("--sync", action="store_true")

    p_rm = sp.add_parser("rm", help="Remove a to-do")
    p_rm.add_argument("id", type=int)
    p_rm.add_argument("--sync", action="store_true")

    sp.add_parser("list", help="List open personal to-dos")

    p_dig = sp.add_parser("digest", help="Print daily digest")
    p_dig.add_argument("--mode", default="morning", choices=["morning", "evening"])
    p_dig.add_argument("--pull", action="store_true")
    p_dig.add_argument("--sync", action="store_true")

    sp.add_parser("sync", help="Commit and push indexes/todos.md to origin/main")

    args = parser.parse_args(argv)
    root = repo_root(args.root)

    if args.cmd == "add":
        if args.sync:
            pull_if_clean(root)
        cmd_add(root, args.text, due=args.due, source=args.source)
        if args.sync:
            sync_todos(root)
    elif args.cmd == "done":
        if args.sync:
            pull_if_clean(root)
        cmd_done(root, args.id)
        if args.sync:
            sync_todos(root)
    elif args.cmd == "rm":
        if args.sync:
            pull_if_clean(root)
        cmd_rm(root, args.id)
        if args.sync:
            sync_todos(root)
    elif args.cmd == "list":
        cmd_list(root)
    elif args.cmd == "digest":
        if args.pull or args.sync:
            pull_if_clean(root)
        text, changed = cmd_digest(root, mode=args.mode)
        print(text)
        if args.sync and changed:
            sync_todos(root)
    elif args.cmd == "sync":
        sync_todos(root)


if __name__ == "__main__":
    main()
