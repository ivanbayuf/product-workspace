#!/usr/bin/env python3
"""Offline unit tests for global/scripts/todo.py."""
import datetime as dt
import json
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import todo  # noqa: E402


def _seed_workspace(root: Path):
    (root / "indexes").mkdir(parents=True, exist_ok=True)
    (root / "docs" / "logs").mkdir(parents=True, exist_ok=True)
    (root / ".pipeline" / "plans").mkdir(parents=True, exist_ok=True)

    (root / "indexes" / "tasks.json").write_text(
        json.dumps(
            {
                "tasks": [
                    {"id": "PIPE-001", "status": "done", "owner": "claude", "files": []},
                    {"id": "PIPE-002", "status": "in_progress", "owner": "claude", "files": []},
                    {"id": "DEV-003", "status": "in_review", "owner": "ds-flash", "files": []},
                ],
                "locks": [],
            }
        ),
        encoding="utf-8",
    )
    (root / "docs" / "logs" / "PIPE-002.md").write_text(
        "## 2026-11-29 09:00 · dev · ds-flash · step\n- Next: Run final smoke test\n- Status: in_progress\n",
        encoding="utf-8",
    )
    (root / "docs" / "logs" / "DEV-003.md").write_text(
        "## 2026-11-29 09:30 · dev · agy-neon · review\n- Next: Ivan approves PR\n- Status: in_review\n",
        encoding="utf-8",
    )
    (root / ".pipeline" / "plans" / "backlog.md").write_text(
        "# Backlog\n\n1. **Open item A** details\n2. **Closed item B** details\n   - CLOSED\n3. **Open item C** details\n",
        encoding="utf-8",
    )


def test_add_done_rm_list(tmp_path, capsys):
    _seed_workspace(tmp_path)
    today = dt.date(2026, 11, 29)
    todo.cmd_add(tmp_path, "Buy milk", due="2026-11-29", source="hermes", today=today)
    todo.cmd_add(tmp_path, "Check VPS", due="2026-12-01", source="orca", today=today)
    capsys.readouterr()

    todo.cmd_list(tmp_path)
    out = capsys.readouterr().out
    assert "#1 Buy milk (due 2026-11-29)" in out
    assert "#2 Check VPS (due 2026-12-01)" in out

    todo.cmd_done(tmp_path, 1, today=today)
    todo.cmd_rm(tmp_path, 2)
    capsys.readouterr()

    open_items, done_items = todo.parse_todos(tmp_path / "indexes" / "todos.md")
    assert open_items == []
    assert len(done_items) == 1
    assert done_items[0]["id"] == 1
    assert "done:2026-11-29" in done_items[0]["raw"]


def test_digest_combines_todos_tasks_logs_and_backlog(tmp_path, capsys):
    _seed_workspace(tmp_path)
    today = dt.date(2026, 11, 29)
    todo.cmd_add(tmp_path, "Overdue item", due="2026-11-28", source="orca", today=today)
    todo.cmd_add(tmp_path, "Later item", due="2026-12-05", source="hermes", today=today)
    capsys.readouterr()

    out, changed = todo.cmd_digest(tmp_path, mode="morning", today=today)
    assert not changed
    assert "*Morning To-Do Digest (2026-11-29)*" in out
    assert "#1 Overdue item (OVERDUE: 2026-11-28)" in out
    assert "#2 Later item (due 2026-12-05)" in out
    assert "DEV-003 (ds-flash) — Ivan approves PR" in out
    assert "PIPE-002 [in_progress, claude] — Run final smoke test" in out
    assert "PIPE-001" not in out
    assert "*Open Backlog (2)*" in out
    assert "#1 Open item A" in out
    assert "#3 Open item C" in out
    assert "Closed item B" not in out


def test_sync_pushes_and_rebases_on_concurrent_update(tmp_path):
    bare = tmp_path / "remote.git"
    subprocess.run(["git", "init", "--bare", "-q", str(bare)], check=True)

    c1 = tmp_path / "orca"
    subprocess.run(["git", "clone", "-q", str(bare), str(c1)], check=True)
    for cfg in [("user.email", "test@example.com"), ("user.name", "Test")]:
        subprocess.run(["git", "-C", str(c1), "config", *cfg], check=True)
    subprocess.run(["git", "-C", str(c1), "checkout", "-q", "-b", "main"], check=True)
    (c1 / "indexes").mkdir()
    (c1 / "indexes" / "todos.md").write_text("# Shared To-Do List\n\n## Open\n\n## Done\n", encoding="utf-8")
    subprocess.run(["git", "-C", str(c1), "add", "indexes/todos.md"], check=True)
    subprocess.run(["git", "-C", str(c1), "commit", "-q", "-m", "init"], check=True)
    subprocess.run(["git", "-C", str(c1), "push", "-q", "-u", "origin", "main"], check=True)

    c2 = tmp_path / "hermes"
    subprocess.run(["git", "clone", "-q", "-b", "main", str(bare), str(c2)], check=True)
    for cfg in [("user.email", "test@example.com"), ("user.name", "Test")]:
        subprocess.run(["git", "-C", str(c2), "config", *cfg], check=True)

    # First clone adds and pushes #1.
    todo.cmd_add(c1, "From Orca", source="orca")
    todo.sync_todos(c1)

    # Second clone pulls & adds #2, then pushes cleanly.
    todo.pull_if_clean(c2)
    todo.cmd_add(c2, "From Hermes", source="hermes")
    todo.sync_todos(c2)

    open_items, _ = todo.parse_todos(c2 / "indexes" / "todos.md")
    assert [i["text"] for i in open_items] == ["From Orca", "From Hermes"]


def test_repo_root_resolves_from_script_location_when_cwd_outside_repo(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    resolved = todo.repo_root()
    assert (resolved / "indexes").is_dir()
    assert resolved == Path(todo.__file__).resolve().parents[2]


def test_auto_done_reconciles_done_tasks_logs_and_closed_backlog(tmp_path):
    _seed_workspace(tmp_path)
    today = dt.date(2026, 11, 29)
    # Mark PIPE-002 done only in its log (simulating stale tasks.json).
    (tmp_path / "docs" / "logs" / "PIPE-002.md").write_text(
        "## 2026-11-29 11:00 · dev · ds-flash · close\n- Next: —\n- Status: done\n",
        encoding="utf-8",
    )
    todo.cmd_add(tmp_path, "Finish PIPE-001", source="orca", today=today)
    todo.cmd_add(tmp_path, "Verify PIPE-002", source="orca", today=today)
    todo.cmd_add(tmp_path, "Check Backlog #2", source="hermes", today=today)
    todo.cmd_add(tmp_path, "Still open manual todo", source="orca", today=today)

    out, changed = todo.cmd_digest(tmp_path, mode="evening", today=today)
    assert changed is True
    assert "_Auto-completed: #1, #2, #3_" in out
    assert "PIPE-002" not in out  # log Status: done suppresses stale tasks.json entry
    assert "#4 Still open manual todo" in out

    open_items, done_items = todo.parse_todos(tmp_path / "indexes" / "todos.md")
    assert [i["id"] for i in open_items] == [4]
    assert {i["id"] for i in done_items} == {1, 2, 3}
    assert all("· auto" in i["raw"] for i in done_items)
