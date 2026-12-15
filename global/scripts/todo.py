#!/usr/bin/env python3
"""Shared To-Do ledger and daily digest across Orca (laptop), Hermes (mobile), and GitHub.

Reads:
  - indexes/todos.md           (personal / ad-hoc to-dos in product-workspace)
  - indexes/tasks.json         (active / in_review / blocked tasks per project)
  - docs/logs/<TASK-ID>.md     (latest Next: & Status: lines per project)
  - .pipeline/plans/backlog.md (open parked backlog items per project)
  - Orca CLI (`orca repo list`, `orca bot list`, `orca bot item list`) when present
  - GitHub CLI (`gh api graphql`) for non-local GitHub repos & open PRs/issues when present

Usage:
  todo.py add "<text>" [--due YYYY-MM-DD] [--source orca|hermes|cli] [--sync]
  todo.py done <id> [--sync]
  todo.py rm <id> [--sync]
  todo.py list
  todo.py digest [--mode morning|evening] [--no-pull] [--sync]
  todo.py sync

The digest ends with a Sync section for this machine's product-workspace checkout:
main vs GitHub, today's pulls and today's pushes, read from git's own records (reflogs).
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
import datetime as dt
import json
import os
import re
import subprocess
import sys
from pathlib import Path

try:
    from zoneinfo import ZoneInfo
except ImportError:  # pragma: no cover
    ZoneInfo = None

ITEM_RE = re.compile(r"^- \[( |x)\] #(\d+)\s+(.+)$")
BACKLOG_ITEM_RE = re.compile(r"^(\d+)\.\s+\*\*(.+?)\*\*")
TASK_ID_RE = re.compile(r"\b([A-Z]+-\d+)\b")
BACKLOG_REF_RE = re.compile(r"\bBacklog\s+#(\d+)\b", re.IGNORECASE)
GITHUB_REMOTE_RE = re.compile(r"github\.com[:/]([^/]+/[^/]+?)(?:\.git)?/?$", re.IGNORECASE)

DONE_STATUSES = {"done", "closed", "canceled", "cancelled", "deployed", "complete", "completed"}
DONE_STATUS_PREFIX_RE = re.compile(
    r"^(done|closed|canceled|cancelled|deployed|complete|completed)(?:$|[\s(\[:,;.\u2014\u2013-])"
)
DONE_STATUS_SUFFIX_RE = re.compile(r"(?:^|[\s\-_])(complete|completed)\.?$")
IN_REVIEW_STATUSES = {"in_review", "review"}
MERGE_NEXT_RE = re.compile(
    r"\b(says?\s+merge|merges?\b|merge\s+on\b|merge\s+pr\b|reviews?\s+(the\s+)?pr\b|approves?\s+(the\s+)?pr\b)",
    re.IGNORECASE,
)
ACTIVE_STATUS_TAGS = {
    "blocked": "blocked",
    "paused": "paused",
    "returned_for_revision": "needs revision",
    "failed": "failed",
}
BOT_STATUS_ORDER = {"needs_you": 0, "waiting": 1, "in_progress": 2, "planned": 3}
BOT_STATUS_LABELS = {
    "needs_you": "NEEDS YOU",
    "waiting": "waiting",
    "in_progress": "in progress",
    "planned": "planned",
}

GITHUB_GRAPHQL_QUERY = """
query {
  viewer {
    repositories(
      first: 30
      isArchived: false
      ownerAffiliations: [OWNER, COLLABORATOR, ORGANIZATION_MEMBER]
      orderBy: {field: PUSHED_AT, direction: DESC}
    ) {
      nodes {
        name
        nameWithOwner
        pullRequests(states: OPEN, first: 20) {
          nodes { number title isDraft }
        }
        issues(states: OPEN, first: 20) {
          nodes { number title }
        }
        tasks: object(expression: "HEAD:indexes/tasks.json") { ... on Blob { text } }
        backlog: object(expression: "HEAD:.pipeline/plans/backlog.md") { ... on Blob { text } }
      }
    }
  }
}
""".strip()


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


def _run_json_cmd(cmd, timeout=5):
    """Run an external CLI command and parse JSON output, returning None on failure."""
    try:
        res = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            timeout=timeout,
            check=False,
        )
    except (OSError, subprocess.SubprocessError):
        return None
    if res.returncode != 0 or not res.stdout.strip():
        return None
    try:
        return json.loads(res.stdout)
    except (json.JSONDecodeError, ValueError):
        return None


def _normalize_status(raw):
    if not raw:
        return None
    s = raw.strip().lower()
    m = DONE_STATUS_PREFIX_RE.match(s)
    if m:
        return m.group(1)
    if DONE_STATUS_SUFFIX_RE.search(s):
        return "done"
    return s.replace("-", "_").replace(" ", "_")


def _parse_github_slug(url):
    if not url:
        return None
    m = GITHUB_REMOTE_RE.search(url.strip())
    return m.group(1).lower() if m else None


def _git_common_dir(path):
    try:
        res = _run_git(path, ["rev-parse", "--git-common-dir"], check=False)
    except OSError:
        return None
    if res.returncode != 0 or not res.stdout.strip():
        return None
    raw = Path(res.stdout.strip())
    return (raw if raw.is_absolute() else (path / raw)).resolve()


def _git_github_slug(path):
    try:
        res = _run_git(path, ["remote", "get-url", "origin"], check=False)
    except OSError:
        return None
    if res.returncode != 0:
        return None
    return _parse_github_slug(res.stdout)


def _local_display_name(path, common_dir):
    if common_dir is not None and common_dir.name == ".git":
        return common_dir.parent.name
    return path.name


def parse_todos(path):
    """Parse indexes/todos.md into open and done item dicts."""
    if not path.exists():
        return [], []
    open_items, done_items = [], []
    section = None
    for raw in path.read_text(encoding="utf-8", errors="replace").splitlines():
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


def parse_latest_log_info(text):
    """Return (next_line, normalized_status, latest_date) from the most recent entry in log text."""
    next_line, status_line, latest_date = None, None, None
    for line in text.splitlines():
        if line.startswith("## "):
            next_line, status_line = None, None
            cand = line[3:13]
            if len(cand) == 10 and re.fullmatch(r"\d{4}-\d{2}-\d{2}", cand):
                try:
                    dt.date.fromisoformat(cand)
                    latest_date = cand
                except ValueError:
                    latest_date = None
            else:
                latest_date = None
        elif line.startswith("- Next:"):
            next_line = line[len("- Next:"):].strip()
        elif line.startswith("- Status:"):
            status_line = _normalize_status(line[len("- Status:"):])
    return next_line, status_line, latest_date


def latest_log_info(log_path):
    """Return (next_line, status_line, latest_date) from the most recent entry in a task log."""
    if not log_path.exists():
        return None, None, None
    return parse_latest_log_info(log_path.read_text(encoding="utf-8", errors="replace"))


def _parse_backlog_text(text):
    """Return (open_items, closed_ids) parsed from backlog markdown text."""
    if not text:
        return [], set()
    open_items, closed_ids = [], set()
    lines = text.splitlines()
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
        if closed:
            closed_ids.add(m.group(1))
        else:
            open_items.append((m.group(1), m.group(2)))
    return open_items, closed_ids


def _merged_log_ids(path, open_pr_titles=None):
    """Return task log IDs already cleanly committed on origin/main (or master) with no open PR."""
    if path is None:
        return set()
    remote_ref = None
    for cand in ("refs/remotes/origin/main", "refs/remotes/origin/master"):
        try:
            if _run_git(path, ["rev-parse", "-q", "--verify", cand], check=False).returncode == 0:
                remote_ref = cand
                break
        except OSError:
            return set()
    if not remote_ref:
        return set()

    try:
        listed = _run_git(path, ["ls-tree", "-r", "--name-only", remote_ref, "--", "docs/logs"], check=False)
    except OSError:
        return set()
    if listed.returncode != 0 or not listed.stdout.strip():
        return set()

    merged = set()
    for rel in listed.stdout.splitlines():
        p = Path(rel.strip())
        if p.suffix == ".md":
            merged.add(p.stem)
    if not merged:
        return set()

    # Exclude logs with uncommitted local edits or unpushed commits ahead of origin/main.
    active_files = set()
    for git_args in (
        ["status", "--porcelain", "--", "docs/logs"],
        ["diff", "--name-only", f"{remote_ref}..HEAD", "--", "docs/logs"],
    ):
        try:
            res = _run_git(path, git_args, check=False)
        except OSError:
            continue
        if res.returncode != 0:
            continue
        for line in res.stdout.splitlines():
            if not line.strip():
                continue
            raw_path = line[3:].strip() if git_args[0] == "status" else line.strip()
            if " -> " in raw_path:
                raw_path = raw_path.split(" -> ", 1)[1].strip()
            active_files.add(Path(raw_path).stem)
    merged -= active_files

    # Exclude any task explicitly referenced by an open PR on this repo.
    if open_pr_titles:
        joined = "\n".join(open_pr_titles)
        merged = {
            tid for tid in merged
            if not re.search(rf"(?<![A-Za-z0-9_]){re.escape(tid)}(?![A-Za-z0-9_])", joined, re.IGNORECASE)
        }
    return merged


def _is_merged_done(tid, effective_status, next_line, merged_log_ids):
    if tid not in merged_log_ids:
        return False
    if effective_status in IN_REVIEW_STATUSES or effective_status == "failed":
        return True
    return bool(next_line and MERGE_NEXT_RE.search(next_line))


def _parse_repo_state(name, tasks_text=None, logs_map=None, backlog_text=None, path=None, merged_log_ids=None):
    """Parse tasks.json, docs/logs/*.md, and backlog.md for a single project."""
    logs_map = logs_map or {}
    merged_log_ids = merged_log_ids or set()
    log_info = {tid: parse_latest_log_info(txt) for tid, txt in logs_map.items()}

    in_review, active = [], []
    done_ids, open_ids = set(), set()
    seen_task_ids = set()

    if tasks_text:
        try:
            data = json.loads(tasks_text)
        except (json.JSONDecodeError, ValueError, TypeError):
            data = {}
        tasks = data.get("tasks", []) if isinstance(data, dict) else []
        for t in tasks:
            if not isinstance(t, dict) or not t.get("id"):
                continue
            tid = t["id"]
            seen_task_ids.add(tid)
            proj = t.get("project") or name
            status = _normalize_status(t.get("status")) or "open"
            nxt, log_status, log_date = log_info.get(tid, (None, None, None))
            if status in DONE_STATUSES or log_status in DONE_STATUSES:
                done_ids.add(tid)
                continue
            effective = "in_review" if (status in IN_REVIEW_STATUSES or log_status in IN_REVIEW_STATUSES) else status
            if _is_merged_done(tid, effective, nxt, merged_log_ids):
                done_ids.add(tid)
                continue
            open_ids.add(tid)
            entry = {
                "id": tid,
                "project": proj,
                "status": effective,
                "owner": t.get("owner", "?"),
                "next": nxt,
                "log_date": log_date,
            }
            if effective in IN_REVIEW_STATUSES:
                in_review.append(entry)
            else:
                active.append(entry)

    # Also include task logs that do not appear in indexes/tasks.json (e.g. heartbreak-recovery).
    for tid in sorted(log_info):
        if tid in seen_task_ids:
            continue
        nxt, log_status, log_date = log_info[tid]
        if log_status in DONE_STATUSES:
            done_ids.add(tid)
            continue
        if log_status is None and (not nxt or nxt == "—"):
            continue
        effective = log_status or "in_progress"
        if _is_merged_done(tid, effective, nxt, merged_log_ids):
            done_ids.add(tid)
            continue
        open_ids.add(tid)
        entry = {
            "id": tid,
            "project": name,
            "status": effective,
            "owner": "?",
            "next": nxt,
            "log_date": log_date,
        }
        if effective in IN_REVIEW_STATUSES:
            in_review.append(entry)
        else:
            active.append(entry)

    open_backlog, closed_backlog = _parse_backlog_text(backlog_text)
    return {
        "name": name,
        "path": path,
        "in_review": in_review,
        "active": active,
        "done_ids": done_ids,
        "open_ids": open_ids,
        "open_backlog": open_backlog,
        "open_backlog_ids": {num for num, _ in open_backlog},
        "closed_backlog": closed_backlog,
    }


def _read_local_repo_inputs(path):
    tasks_path = path / "indexes" / "tasks.json"
    tasks_text = tasks_path.read_text(encoding="utf-8", errors="replace") if tasks_path.is_file() else None
    backlog_path = path / ".pipeline" / "plans" / "backlog.md"
    backlog_text = backlog_path.read_text(encoding="utf-8", errors="replace") if backlog_path.is_file() else None
    logs_map = {}
    logs_dir = path / "docs" / "logs"
    if logs_dir.is_dir():
        for lp in sorted(logs_dir.glob("*.md")):
            if lp.is_file():
                logs_map[lp.stem] = lp.read_text(encoding="utf-8", errors="replace")
    return tasks_text, logs_map, backlog_text


def discover_local_repos(root, include_orca=True, include_siblings=True):
    """Discover local project repos (primary root, Orca repos, TODO_REPOS, and siblings)."""
    repos = []
    by_key = {}
    by_slug = {}

    def _add(path, display_name=None, github_slug=None):
        resolved = Path(path).resolve()
        if not resolved.is_dir():
            return
        common = _git_common_dir(resolved)
        key = str(common) if common is not None else str(resolved)
        slug = github_slug or _git_github_slug(resolved)
        existing = by_key.get(key) or (by_slug.get(slug) if slug else None)
        if existing is not None:
            if display_name and existing["custom_name"] is None:
                existing["name"] = display_name
                existing["custom_name"] = display_name
            if slug and not existing["github_slug"]:
                existing["github_slug"] = slug
                by_slug[slug] = existing
            return
        name = display_name or _local_display_name(resolved, common)
        entry = {
            "name": name,
            "custom_name": display_name,
            "path": resolved,
            "github_slug": slug,
        }
        by_key[key] = entry
        if slug:
            by_slug[slug] = entry
        repos.append(entry)

    _add(root)

    orca_found = False
    if include_orca:
        orca_data = _run_json_cmd(["orca", "repo", "list", "--json"], timeout=5)
        if isinstance(orca_data, dict) and orca_data.get("ok"):
            orca_found = True
            for r in (orca_data.get("result") or {}).get("repos", []):
                r_path = r.get("path")
                if not r_path:
                    continue
                remote_url = (r.get("gitRemoteIdentity") or {}).get("remoteUrl")
                _add(
                    r_path,
                    display_name=r.get("displayName") or None,
                    github_slug=_parse_github_slug(remote_url),
                )

    env_repos = os.environ.get("TODO_REPOS", "")
    for raw in env_repos.split(os.pathsep):
        cleaned = raw.strip()
        if cleaned:
            _add(cleaned)

    if include_siblings and not orca_found and (root / ".git").exists():
        try:
            siblings = sorted(root.parent.iterdir())
        except OSError:
            siblings = []
        for sib in siblings:
            if sib.is_dir() and (sib / ".git").exists():
                _add(sib)

    return repos


def _fetch_github_raw():
    return _run_json_cmd(["gh", "api", "graphql", "-f", f"query={GITHUB_GRAPHQL_QUERY}"], timeout=8)


def fetch_github_state(local_repos, github_data=None):
    """Fetch remote-only GitHub repo states and open PRs/issues across all GitHub repos."""
    data = github_data if github_data is not None else _fetch_github_raw()
    if not isinstance(data, dict):
        return [], []
    nodes = (((data.get("data") or {}).get("viewer") or {}).get("repositories") or {}).get("nodes") or []
    local_by_slug = {r["github_slug"]: r for r in local_repos if r.get("github_slug")}

    remote_states = []
    github_items = []

    for node in nodes:
        if not isinstance(node, dict):
            continue
        slug = (node.get("nameWithOwner") or "").lower()
        local_match = local_by_slug.get(slug)
        proj_name = local_match["name"] if local_match else (node.get("name") or slug)

        for pr in (node.get("pullRequests") or {}).get("nodes") or []:
            if isinstance(pr, dict) and pr.get("number") is not None:
                github_items.append({
                    "kind": "pr",
                    "project": proj_name,
                    "number": pr["number"],
                    "title": pr.get("title") or "",
                    "draft": bool(pr.get("isDraft")),
                })

        for issue in (node.get("issues") or {}).get("nodes") or []:
            if isinstance(issue, dict) and issue.get("number") is not None:
                github_items.append({
                    "kind": "issue",
                    "project": proj_name,
                    "number": issue["number"],
                    "title": issue.get("title") or "",
                    "draft": False,
                })

        if local_match:
            continue

        tasks_text = (node.get("tasks") or {}).get("text")
        backlog_text = (node.get("backlog") or {}).get("text")
        logs_map = {}
        for entry in (node.get("logs") or {}).get("entries") or []:
            ename = entry.get("name") or ""
            if ename.endswith(".md"):
                text = (entry.get("object") or {}).get("text")
                if text is not None:
                    logs_map[ename[:-3]] = text

        if tasks_text or backlog_text or logs_map:
            remote_states.append(
                _parse_repo_state(
                    proj_name,
                    tasks_text=tasks_text,
                    logs_map=logs_map,
                    backlog_text=backlog_text,
                    path=None,
                )
            )

    return remote_states, github_items


def _extract_bot_detail(item, status):
    if status == "needs_you":
        q = item.get("question")
        if isinstance(q, str):
            return q
        if isinstance(q, dict):
            return q.get("text") or q.get("question") or ""
        if isinstance(q, list) and q:
            first = q[0]
            if isinstance(first, str):
                return first
            if isinstance(first, dict):
                return first.get("text") or first.get("question") or ""
    if status == "waiting":
        w = item.get("wait")
        if isinstance(w, str):
            return w
        if isinstance(w, dict):
            return w.get("note") or w.get("reason") or w.get("text") or ""
    return ""


def load_orca_bot_items():
    """Fetch open/needs-you/waiting items across all Orca bots in parallel, or [] if unavailable."""
    bots_data = _run_json_cmd(["orca", "bot", "list", "--json"], timeout=5)
    if not isinstance(bots_data, dict) or not bots_data.get("ok"):
        return []
    bots = [
        (bot.get("id") or bot.get("name"), bot.get("name") or str(bot.get("id") or bot.get("name")))
        for bot in (bots_data.get("result") or {}).get("bots") or []
        if bot.get("id") or bot.get("name")
    ]
    if not bots:
        return []

    def _fetch_bot(pair):
        bot_id, bot_name = pair
        item_data = _run_json_cmd(
            ["orca", "bot", "item", "list", "--bot", str(bot_id), "--limit", "100", "--json"],
            timeout=5,
        )
        return bot_name, item_data

    items = []
    with ThreadPoolExecutor(max_workers=min(8, len(bots))) as pool:
        results = list(pool.map(_fetch_bot, bots))
    for bot_name, item_data in results:
        if not isinstance(item_data, dict) or not item_data.get("ok"):
            continue
        res = item_data.get("result") or {}
        resolved_name = res.get("botName") or bot_name
        for it in res.get("items") or []:
            status = _normalize_status(it.get("status")) or "in_progress"
            if status in DONE_STATUSES:
                continue
            items.append({
                "bot": (it.get("owner") or {}).get("name") or resolved_name,
                "number": it.get("number"),
                "title": it.get("title") or "",
                "status": status,
                "detail": _extract_bot_detail(it, status),
            })

    items.sort(key=lambda x: (BOT_STATUS_ORDER.get(x["status"], 99), x["bot"].lower(), x["number"] or 0))
    return items


def done_task_ids(root):
    """Return set of task IDs marked done in tasks.json or their latest log."""
    tasks_text, logs_map, backlog_text = _read_local_repo_inputs(root)
    return _parse_repo_state(root.name, tasks_text, logs_map, backlog_text, path=root)["done_ids"]


def closed_backlog_ids(root):
    """Return set of backlog item numbers marked CLOSED in backlog.md."""
    backlog_path = root / ".pipeline" / "plans" / "backlog.md"
    if not backlog_path.exists():
        return set()
    _, closed_ids = _parse_backlog_text(backlog_path.read_text(encoding="utf-8", errors="replace"))
    return closed_ids


def _mentioned_projects(text, project_names):
    lower = text.lower()
    return {
        name for name in project_names
        if re.search(rf"(?<![a-z0-9_-]){re.escape(name.lower())}(?![a-z0-9_-])", lower)
    }


def reconcile_completed(root, today=None, repo_states=None):
    """Auto-mark open personal to-dos done when their linked task or backlog item is finished."""
    todos_path = root / "indexes" / "todos.md"
    open_items, done_items = parse_todos(todos_path)
    if not open_items:
        return []

    if repo_states is None:
        tasks_text, logs_map, backlog_text = _read_local_repo_inputs(root)
        repo_states = [_parse_repo_state(root.name, tasks_text, logs_map, backlog_text, path=root)]

    project_names = {s["name"] for s in repo_states}
    all_done_tasks = set().union(*(s["done_ids"] for s in repo_states)) if repo_states else set()
    all_open_tasks = set().union(*(s["open_ids"] for s in repo_states)) if repo_states else set()
    all_closed_backlog = set().union(*(s["closed_backlog"] for s in repo_states)) if repo_states else set()
    all_open_backlog = set().union(*(s["open_backlog_ids"] for s in repo_states)) if repo_states else set()

    kept, auto_done = [], []
    for it in open_items:
        mentioned = _mentioned_projects(it["text"], project_names)
        t_match = TASK_ID_RE.search(it["text"])
        b_match = BACKLOG_REF_RE.search(it["text"])

        if "follow-up" in it["text"].lower():
            kept.append(it)
            continue

        if mentioned:
            scoped = [s for s in repo_states if s["name"] in mentioned]
            done_tasks = set().union(*(s["done_ids"] for s in scoped))
            open_tasks = set().union(*(s["open_ids"] for s in scoped))
            closed_bl = set().union(*(s["closed_backlog"] for s in scoped))
            open_bl = set().union(*(s["open_backlog_ids"] for s in scoped))
        else:
            done_tasks = all_done_tasks
            open_tasks = all_open_tasks
            closed_bl = all_closed_backlog
            open_bl = all_open_backlog

        task_done = bool(t_match and t_match.group(1) in done_tasks and t_match.group(1) not in open_tasks)
        backlog_done = bool(b_match and b_match.group(1) in closed_bl and b_match.group(1) not in open_bl)

        if task_done or backlog_done:
            new_raw = it["raw"].replace("- [ ] ", "- [x] ", 1) + f" · done:{today_str(today)} · auto"
            done_items.insert(0, {**it, "done": True, "raw": new_raw})
            auto_done.append(it)
        else:
            kept.append(it)

    if auto_done:
        write_todos(todos_path, kept, done_items)
    return auto_done


def load_active_tasks(root):
    tasks_text, logs_map, backlog_text = _read_local_repo_inputs(root)
    state = _parse_repo_state(root.name, tasks_text, logs_map, backlog_text, path=root)
    return state["in_review"], state["active"]


def load_open_backlog(root):
    backlog_path = root / ".pipeline" / "plans" / "backlog.md"
    if not backlog_path.exists():
        return []
    open_items, _ = _parse_backlog_text(backlog_path.read_text(encoding="utf-8", errors="replace"))
    return open_items


def _repo_has_unpushed_task_changes(path):
    try:
        dirty = _run_git(
            path,
            ["status", "--short", "indexes/tasks.json", "docs/logs", ".pipeline/plans/backlog.md"],
            check=False,
        )
    except OSError:
        return False
    if dirty.returncode == 0 and dirty.stdout.strip():
        return True
    try:
        unpushed = _run_git(
            path,
            ["log", "--oneline", "@{u}..HEAD", "--", "indexes/tasks.json", "docs/logs", ".pipeline/plans/backlog.md"],
            check=False,
        )
    except OSError:
        return False
    return unpushed.returncode == 0 and bool(unpushed.stdout.strip())


def unpushed_notice(root, repos=None):
    targets = repos if repos is not None else [{"name": root.name, "path": root}]
    dirty_names = [
        r["name"] for r in targets
        if r.get("path") is not None and _repo_has_unpushed_task_changes(r["path"])
    ]
    if not dirty_names:
        return None
    return f"Unpushed task/log changes in: {', '.join(dirty_names)}."


SYNC_PULL_RE = re.compile(r"^(pull\b|merge (refs/remotes/)?origin/main\b)")
SYNC_STALE_FETCH_SECONDS = 3600
SYNC_MAX_BRANCHES = 5


def _sync_tz():
    name = os.environ.get("TODO_TZ", "Asia/Jakarta")
    if ZoneInfo is not None:
        try:
            return ZoneInfo(name)
        except Exception:
            pass
    return dt.datetime.now().astimezone().tzinfo


def _read_reflog(path):
    """Yield (old, new, timestamp, message) from one reflog file; skip unreadable lines."""
    try:
        lines = path.read_text(encoding="utf-8", errors="replace").splitlines()
    except OSError:
        return []
    entries = []
    for line in lines:
        head, _, msg = line.partition("\t")
        parts = head.split(" ")
        if len(parts) < 4:
            continue
        try:
            ts = int(parts[-2])
        except ValueError:
            continue
        entries.append((parts[0], parts[1], ts, msg.strip()))
    return entries


def _last_fetch_time(common):
    """Newest FETCH_HEAD across the main checkout and its worktrees (None if never fetched)."""
    candidates = [common / "FETCH_HEAD"]
    wt_dir = common / "worktrees"
    if wt_dir.is_dir():
        candidates.extend(p / "FETCH_HEAD" for p in wt_dir.iterdir())
    times = []
    for c in candidates:
        try:
            times.append(c.stat().st_mtime)
        except OSError:
            continue
    return max(times) if times else None


def _plural(n, word):
    return f"{n} {word}" if n == 1 else f"{n} {word}s"


def sync_status(root, now=None, tz=None):
    """Lines for the digest's Sync section, or None when root has no main tracking origin/main."""
    tz = tz or _sync_tz()
    now = now or dt.datetime.now(tz)
    today = now.astimezone(tz).date()
    common = _git_common_dir(root)
    if common is None:
        return None
    if _run_git(root, ["rev-parse", "-q", "--verify", "refs/heads/main"], check=False).returncode != 0:
        return None
    if _run_git(root, ["rev-parse", "-q", "--verify", "refs/remotes/origin/main"], check=False).returncode != 0:
        return None

    def _count(rng):
        res = _run_git(root, ["rev-list", "--count", rng], check=False)
        try:
            return int(res.stdout.strip()) if res.returncode == 0 else 0
        except ValueError:
            return 0

    behind = _count("refs/heads/main..refs/remotes/origin/main")
    ahead = _count("refs/remotes/origin/main..refs/heads/main")
    if behind and ahead:
        main_line = f"• Main: {behind} behind and {ahead} ahead of GitHub; needs a manual look"
    elif behind:
        main_line = f"• Main: {_plural(behind, 'update')} behind GitHub"
        head = _run_git(root, ["rev-parse", "--abbrev-ref", "HEAD"], check=False).stdout.strip()
        dirty = _run_git(root, ["status", "--porcelain", "--untracked-files=no"], check=False).stdout.strip()
        if head == "main" and dirty:
            main_line += "; local changes are blocking the pull"
    elif ahead:
        main_line = f"• Main: {_plural(ahead, 'commit')} not pushed to GitHub yet"
    else:
        info = _run_git(root, ["log", "-1", "--format=%h %s", "refs/heads/main"], check=False).stdout.strip()
        main_line = f"• Main: up to date with GitHub ({_short_next(info, limit=60)})" if info else "• Main: up to date with GitHub"

    fetched = _last_fetch_time(common)
    if fetched is None:
        main_line += "; never checked GitHub"
    elif now.timestamp() - fetched > SYNC_STALE_FETCH_SECONDS:
        when = dt.datetime.fromtimestamp(fetched, tz)
        stamp = when.strftime("%H:%M") if when.date() == today else when.strftime("%Y-%m-%d %H:%M")
        main_line += f"; last checked GitHub at {stamp}"

    def _is_today(ts):
        return dt.datetime.fromtimestamp(ts, tz).date() == today

    pulls = [
        ts for old, new, ts, msg in _read_reflog(common / "logs" / "refs" / "heads" / "main")
        if old != new and SYNC_PULL_RE.match(msg) and _is_today(ts)
    ]
    if pulls:
        last = dt.datetime.fromtimestamp(max(pulls), tz).strftime("%H:%M")
        pull_line = f"• Pulled today: {_plural(len(pulls), 'time')}, last at {last}"
    else:
        pull_line = "• Pulled today: none yet"

    pushed = {}
    remotes = common / "logs" / "refs" / "remotes" / "origin"
    if remotes.is_dir():
        for f in remotes.rglob("*"):
            if not f.is_file():
                continue
            branch = f.relative_to(remotes).as_posix()
            for _old, _new, ts, msg in _read_reflog(f):
                if msg.startswith("update by push") and _is_today(ts):
                    pushed[branch] = max(ts, pushed.get(branch, 0))
    lines = [main_line, pull_line]
    if pushed:
        names = [b for b, _ in sorted(pushed.items(), key=lambda kv: kv[1], reverse=True)]
        shown = ", ".join(names[:SYNC_MAX_BRANCHES])
        extra = len(names) - SYNC_MAX_BRANCHES
        lines.append(f"• Pushed today: {shown}" + (f" (+{extra} more)" if extra > 0 else ""))
    return lines


def cmd_digest(root, mode="morning", today=None, include_external=True, do_pull=False):
    today_iso = today_str(today)
    github_raw = None
    bot_items = []
    if do_pull or include_external:
        with ThreadPoolExecutor(max_workers=3) as pool:
            f_pull = pool.submit(pull_if_clean, root) if do_pull else None
            f_gh = pool.submit(_fetch_github_raw) if include_external else None
            f_bots = pool.submit(load_orca_bot_items) if include_external else None
            if f_pull is not None:
                f_pull.result()
            if f_gh is not None:
                github_raw = f_gh.result()
            if f_bots is not None:
                bot_items = f_bots.result()

    local_repos = discover_local_repos(
        root,
        include_orca=include_external,
        include_siblings=True,
    )

    remote_states = []
    github_items = []
    if include_external:
        remote_states, github_items = fetch_github_state(local_repos, github_data=github_raw)

    open_prs_by_proj = {}
    for g in github_items:
        if g.get("kind") == "pr":
            open_prs_by_proj.setdefault(g["project"], []).append(g.get("title") or "")

    repo_states = []
    for r in local_repos:
        tasks_text, logs_map, backlog_text = _read_local_repo_inputs(r["path"])
        merged_ids = _merged_log_ids(r["path"], open_pr_titles=open_prs_by_proj.get(r["name"]))
        repo_states.append(
            _parse_repo_state(
                r["name"],
                tasks_text=tasks_text,
                logs_map=logs_map,
                backlog_text=backlog_text,
                path=r["path"],
                merged_log_ids=merged_ids,
            )
        )
    repo_states.extend(remote_states)

    auto_done = reconcile_completed(root, today=today, repo_states=repo_states)
    open_todos, _ = parse_todos(root / "indexes" / "todos.md")

    in_review = [t for s in repo_states for t in s["in_review"]]
    active_tasks = [t for s in repo_states for t in s["active"]]
    backlog_counts = [(s["name"], len(s["open_backlog"])) for s in repo_states if s["open_backlog"]]
    notice = unpushed_notice(root, repos=local_repos)
    try:
        sync_lines = sync_status(root)
    except OSError:
        sync_lines = None

    header = "Morning To-Do Digest" if mode == "morning" else "Evening To-Do Wrap-Up"
    out = [f"*{header} ({today_iso})*", ""]
    if auto_done:
        ids = ", ".join(f"#{i['id']}" for i in auto_done)
        out.extend([f"_Auto-completed: {ids}_", ""])

    text = _format_digest(
        out,
        today_iso,
        open_todos,
        in_review,
        active_tasks,
        backlog_counts,
        bot_items=bot_items,
        github_items=github_items,
        notice=notice,
        sync_lines=sync_lines,
    )
    return text, bool(auto_done)


def _short_next(text, limit=90):
    if not text or text == "—":
        return ""
    clean = " ".join(text.split())
    return clean if len(clean) <= limit else clean[: limit - 1].rstrip() + "…"


def _format_digest(
    out,
    today_iso,
    open_todos,
    in_review,
    active_tasks,
    backlog_counts,
    bot_items=None,
    github_items=None,
    notice=None,
    sync_lines=None,
):
    due_today = [i for i in open_todos if i["due"] and i["due"] <= today_iso]
    later = [i for i in open_todos if not i["due"] or i["due"] > today_iso]
    bot_items = bot_items or []
    github_items = github_items or []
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
            out.append(f"• [{t['project']}] {t['id']}{tail}")
        out.append("")

    if bot_items:
        has_items = True
        out.append("🤖 *Orca Bots*")
        for b in bot_items:
            num = f" #{b['number']}" if b.get("number") is not None else ""
            st = BOT_STATUS_LABELS.get(b["status"], b["status"].replace("_", " "))
            title = _short_next(b["title"], limit=75)
            detail = _short_next(b.get("detail"), limit=65)
            tail = f" — {detail}" if detail else ""
            out.append(f"• [{b['bot']}{num} · {st}] {title}{tail}")
        out.append("")

    if active_tasks:
        has_items = True
        today_dt = dt.date.fromisoformat(today_iso)
        fresh, stale = [], []
        for t in active_tasks:
            log_date = t.get("log_date")
            is_stale = False
            if log_date:
                try:
                    is_stale = (today_dt - dt.date.fromisoformat(log_date)).days >= 7
                except ValueError:
                    is_stale = False
            (stale if is_stale else fresh).append(t)
        out.append("🚧 *In Progress*")
        for t in fresh:
            nxt = _short_next(t["next"])
            st_tag = ACTIVE_STATUS_TAGS.get(t["status"])
            st_str = f" ({st_tag})" if st_tag else ""
            tail = f" — {nxt}" if nxt else ""
            out.append(f"• [{t['project']}] {t['id']}{st_str}{tail}")
        if stale:
            out.append(f"{len(stale)} stale tasks")
        out.append("")

    if github_items:
        has_items = True
        out.append("🐙 *GitHub PRs & Issues*")
        for g in github_items:
            kind_label = "PR" if g["kind"] == "pr" else "Issue"
            draft = " (draft)" if g.get("draft") else ""
            title = _short_next(g["title"], limit=75)
            out.append(f"• [{g['project']}] {kind_label} #{g['number']}{draft}: {title}")
        out.append("")

    if not has_items:
        out.extend(["✨ All clear for today — nothing open!", ""])

    if backlog_counts:
        total = sum(cnt for _, cnt in backlog_counts)
        breakdown = ", ".join(f"{proj}: {cnt}" for proj, cnt in backlog_counts)
        out.append(f"📦 *Backlog:* {total} parked item(s) ({breakdown})")

    if notice:
        out.append(f"⚠️ *Heads-up:* {notice}")

    if sync_lines:
        out.append("")
        out.append("🔄 *Sync*")
        out.extend(sync_lines)

    out.extend(["", "Reply naturally: \"add ...\", \"finished ...\", \"done #1\", or \"remove #1\"."])
    return "\n".join(out)


def pull_if_clean(root):
    status = _run_git(root, ["status", "--porcelain"], check=False)
    if status.returncode == 0 and not status.stdout.strip():
        _run_git(root, ["pull", "--ff-only", "origin", "main"], check=False)


def _rebase_in_progress(root):
    for d in ("rebase-merge", "rebase-apply"):
        res = _run_git(root, ["rev-parse", "--git-path", d], check=False)
        path = res.stdout.strip()
        if res.returncode == 0 and path and (root / path).exists():
            return True
    return False


def _unpushed_non_todo_files(root):
    """Return sorted list of non-todo file paths touched by commits in origin/main..HEAD."""
    if _run_git(root, ["rev-parse", "-q", "--verify", "refs/remotes/origin/main"], check=False).returncode != 0:
        return []
    res = _run_git(root, ["log", "--name-only", "--pretty=format:", "origin/main..HEAD"], check=False)
    if res.returncode != 0:
        return []
    return sorted({
        line.strip()
        for line in res.stdout.splitlines()
        if line.strip() and line.strip() != "indexes/todos.md"
    })


def sync_todos(root):
    """Commit and push indexes/todos.md to origin/main (rebase-retry once on race)."""
    branch = _run_git(root, ["rev-parse", "--abbrev-ref", "HEAD"]).stdout.strip()
    if branch != "main":
        sys.exit(f"error: sync only runs on branch 'main' (currently '{branch}')")
    non_todo = _unpushed_non_todo_files(root)
    if non_todo:
        sample = ", ".join(non_todo[:3]) + (f" (+{len(non_todo) - 3} more)" if len(non_todo) > 3 else "")
        sys.exit(
            f"error: refusing to push main because local main has unpushed non-todo changes ({sample}); "
            "push or move those commits first"
        )
    _run_git(root, ["add", "indexes/todos.md"])
    diff = _run_git(root, ["diff", "--cached", "--quiet", "--", "indexes/todos.md"], check=False)
    if diff.returncode != 0:
        _run_git(root, ["commit", "--only", "indexes/todos.md", "-m", "todo: update indexes/todos.md"])
    else:
        ahead = _run_git(root, ["rev-list", "--count", "origin/main..HEAD"], check=False)
        if ahead.returncode == 0 and ahead.stdout.strip() == "0":
            print("No todo changes to sync.")
            return
    push = _run_git(root, ["push", "origin", "main"], check=False)
    if push.returncode != 0:
        pull = _run_git(root, ["pull", "--rebase", "origin", "main"], check=False)
        if pull.returncode != 0:
            if _rebase_in_progress(root):
                abort = _run_git(root, ["rebase", "--abort"], check=False)
                note = "rebase aborted" if abort.returncode == 0 else "rebase abort failed — resolve manually"
            else:
                note = "no rebase in progress"
            detail = (pull.stderr or pull.stdout or "").strip()
            sys.exit(f"error: sync failed during pull --rebase ({note}){': ' + detail if detail else ''}")
        _run_git(root, ["push", "origin", "main"])
    print("Synced indexes/todos.md to origin/main.")


def main(argv=None):
    parser = argparse.ArgumentParser(description="Shared Orca + Hermes To-Do CLI")
    parser.add_argument("--root", help="Override repo root (for tests)")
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
    p_dig.add_argument("--no-pull", action="store_true")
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
        do_pull = (not args.no_pull) or args.sync
        text, changed = cmd_digest(root, mode=args.mode, do_pull=do_pull)
        print(text)
        if args.sync and changed:
            sync_todos(root)
    elif args.cmd == "sync":
        sync_todos(root)


if __name__ == "__main__":
    main()
