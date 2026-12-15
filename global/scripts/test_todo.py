#!/usr/bin/env python3
"""Offline unit tests for global/scripts/todo.py."""
import datetime as dt
import json
import subprocess
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).parent))
import todo  # noqa: E402

_REAL_RUN_JSON_CMD = todo._run_json_cmd


@pytest.fixture(autouse=True)
def _isolate_external_clis(monkeypatch):
    """Keep tests offline by disabling live orca/gh CLIs unless explicitly mocked."""
    monkeypatch.setattr(todo, "_run_json_cmd", lambda cmd, timeout=5: None)
    monkeypatch.delenv("TODO_REPOS", raising=False)


def _init_git_repo(path: Path, remote_url: str = None):
    path.mkdir(parents=True, exist_ok=True)
    subprocess.run(["git", "init", "-q", "-b", "main", str(path)], check=True)
    subprocess.run(["git", "-C", str(path), "config", "user.email", "test@example.com"], check=True)
    subprocess.run(["git", "-C", str(path), "config", "user.name", "Test"], check=True)
    if remote_url:
        subprocess.run(["git", "-C", str(path), "remote", "add", "origin", remote_url], check=True)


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
                    {"id": "DEV-003", "status": "in_review", "owner": "codex", "files": []},
                ],
                "locks": [],
            }
        ),
        encoding="utf-8",
    )
    (root / "docs" / "logs" / "PIPE-002.md").write_text(
        "## 2026-11-29 09:00 · dev · codex · step\n- Next: Run final smoke test\n- Status: in_progress\n",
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
    assert "DEV-003 — Ivan approves PR" in out
    assert "PIPE-002 — Run final smoke test" in out
    assert "PIPE-001" not in out
    assert "📦 *Backlog:* 2 parked item(s)" in out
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

    todo.cmd_add(c1, "From Orca", source="orca")
    todo.sync_todos(c1)

    todo.pull_if_clean(c2)
    todo.cmd_add(c2, "From Hermes", source="hermes")
    todo.sync_todos(c2)

    open_items, _ = todo.parse_todos(c2 / "indexes" / "todos.md")
    assert [i["text"] for i in open_items] == ["From Orca", "From Hermes"]


def test_sync_aborts_rebase_on_conflict(tmp_path):
    bare = tmp_path / "remote.git"
    subprocess.run(["git", "init", "--bare", "-q", str(bare)], check=True)

    c1 = tmp_path / "orca"
    subprocess.run(["git", "clone", "-q", str(bare), str(c1)], check=True)
    for cfg in [("user.email", "test@example.com"), ("user.name", "Test")]:
        subprocess.run(["git", "-C", str(c1), "config", *cfg], check=True)
    subprocess.run(["git", "-C", str(c1), "checkout", "-q", "-b", "main"], check=True)
    (c1 / "indexes").mkdir()
    (c1 / "indexes" / "todos.md").write_text("# Shared To-Do List\n\n## Open\n\n- [ ] #1 base\n\n## Done\n", encoding="utf-8")
    subprocess.run(["git", "-C", str(c1), "add", "indexes/todos.md"], check=True)
    subprocess.run(["git", "-C", str(c1), "commit", "-q", "-m", "init"], check=True)
    subprocess.run(["git", "-C", str(c1), "push", "-q", "-u", "origin", "main"], check=True)

    c2 = tmp_path / "hermes"
    subprocess.run(["git", "clone", "-q", "-b", "main", str(bare), str(c2)], check=True)
    for cfg in [("user.email", "test@example.com"), ("user.name", "Test")]:
        subprocess.run(["git", "-C", str(c2), "config", *cfg], check=True)

    (c1 / "indexes" / "todos.md").write_text("# Shared To-Do List\n\n## Open\n\n- [ ] #1 from orca\n\n## Done\n", encoding="utf-8")
    todo.sync_todos(c1)

    (c2 / "indexes" / "todos.md").write_text("# Shared To-Do List\n\n## Open\n\n- [ ] #1 from hermes\n\n## Done\n", encoding="utf-8")
    with pytest.raises(SystemExit) as exc:
        todo.sync_todos(c2)
    assert "rebase aborted" in str(exc.value)
    status = subprocess.run(["git", "-C", str(c2), "status"], check=True, capture_output=True, text=True).stdout
    assert "rebase in progress" not in status


def test_sync_non_conflict_failure_does_not_claim_rebase_aborted(tmp_path):
    repo = tmp_path / "local"
    _init_git_repo(repo)
    (repo / "indexes").mkdir()
    (repo / "indexes" / "todos.md").write_text("# Shared To-Do List\n\n## Open\n\n## Done\n", encoding="utf-8")
    subprocess.run(["git", "-C", str(repo), "add", "indexes/todos.md"], check=True)
    subprocess.run(["git", "-C", str(repo), "commit", "-q", "-m", "init"], check=True)

    with pytest.raises(SystemExit) as exc:
        todo.sync_todos(repo)
    msg = str(exc.value)
    assert "no rebase in progress" in msg
    assert "rebase aborted" not in msg


def test_sync_noop_when_clean_and_up_to_date(tmp_path, capsys):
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
    capsys.readouterr()

    todo.sync_todos(c1)
    out = capsys.readouterr().out
    assert "No todo changes to sync." in out
    assert "Synced indexes/todos.md to origin/main." not in out


def test_sync_refuses_to_push_unrelated_local_main_commits(tmp_path):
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
    remote_before = subprocess.run(
        ["git", "-C", str(bare), "rev-parse", "refs/heads/main"], check=True, capture_output=True, text=True
    ).stdout.strip()

    # Add an unrelated local commit on main and also edit todos.md.
    (c1 / "README.md").write_text("unapproved local change\n", encoding="utf-8")
    subprocess.run(["git", "-C", str(c1), "add", "README.md"], check=True)
    subprocess.run(["git", "-C", str(c1), "commit", "-q", "-m", "local work"], check=True)
    todo.cmd_add(c1, "Should not push README", source="orca")

    with pytest.raises(SystemExit) as exc:
        todo.sync_todos(c1)
    assert "unpushed non-todo changes" in str(exc.value)
    assert "README.md" in str(exc.value)
    remote_after = subprocess.run(
        ["git", "-C", str(bare), "rev-parse", "refs/heads/main"], check=True, capture_output=True, text=True
    ).stdout.strip()
    assert remote_after == remote_before


def test_repo_root_resolves_from_script_location_when_cwd_outside_repo(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    resolved = todo.repo_root()
    assert (resolved / "indexes").is_dir()
    assert resolved == Path(todo.__file__).resolve().parents[2]


def test_auto_done_reconciles_done_tasks_logs_and_closed_backlog(tmp_path):
    _seed_workspace(tmp_path)
    today = dt.date(2026, 11, 29)
    (tmp_path / "docs" / "logs" / "PIPE-002.md").write_text(
        "## 2026-11-29 11:00 · dev · codex · close\n- Next: —\n- Status: done\n",
        encoding="utf-8",
    )
    todo.cmd_add(tmp_path, "Finish PIPE-001", source="orca", today=today)
    todo.cmd_add(tmp_path, "Verify PIPE-002", source="orca", today=today)
    todo.cmd_add(tmp_path, "Check Backlog #2", source="hermes", today=today)
    todo.cmd_add(tmp_path, "Still open manual todo", source="orca", today=today)

    out, changed = todo.cmd_digest(tmp_path, mode="evening", today=today)
    assert changed is True
    assert "_Auto-completed: #1, #2, #3_" in out
    assert "PIPE-002" not in out
    assert "#4 Still open manual todo" in out

    open_items, done_items = todo.parse_todos(tmp_path / "indexes" / "todos.md")
    assert [i["id"] for i in open_items] == [4]
    assert {i["id"] for i in done_items} == {1, 2, 3}
    assert all("· auto" in i["raw"] for i in done_items)


def test_multi_project_orca_repo_discovery_and_dedup(tmp_path, monkeypatch):
    pw = tmp_path / "code" / "product-workspace"
    _init_git_repo(pw, "https://github.com/ivanbayuf/product-workspace.git")
    _seed_workspace(pw)
    subprocess.run(["git", "-C", str(pw), "add", "."], check=True)
    subprocess.run(["git", "-C", str(pw), "commit", "-q", "-m", "seed"], check=True)

    # Create a worktree of product-workspace to verify worktree deduplication.
    wt = tmp_path / "workspaces" / "pw-wt"
    subprocess.run(["git", "-C", str(pw), "worktree", "add", "-q", "-b", "feat/test", str(wt)], check=True)

    # Second repo uses docs/logs only (like heartbreak-recovery, no tasks.json).
    hb = tmp_path / "code" / "heartbreak-recovery"
    _init_git_repo(hb, "https://github.com/ivanbayuf/heartbreak-recovery.git")
    (hb / "docs" / "logs").mkdir(parents=True)
    (hb / "docs" / "logs" / "UX-001.md").write_text(
        "## 2026-11-29 10:00 · UX · Codex · framing\n- Next: User reviews framing\n- Status: in progress\n",
        encoding="utf-8",
    )
    (hb / "docs" / "logs" / "UX-002.md").write_text(
        "## 2026-11-29 10:00 · UX · Codex · done\n- Next: Done\n- Status: done\n",
        encoding="utf-8",
    )
    subprocess.run(["git", "-C", str(hb), "add", "."], check=True)
    subprocess.run(["git", "-C", str(hb), "commit", "-q", "-m", "init"], check=True)

    # Third repo in a different parent directory (like ~/orca/portfolio-rebuild).
    pr_repo = tmp_path / "orca" / "portfolio-rebuild"
    _init_git_repo(pr_repo, "https://github.com/ivanbayuf/portfolio-rebuild")
    (pr_repo / ".pipeline" / "plans").mkdir(parents=True)
    (pr_repo / ".pipeline" / "plans" / "backlog.md").write_text("1. **Polish hero**\n", encoding="utf-8")
    subprocess.run(["git", "-C", str(pr_repo), "add", "."], check=True)
    subprocess.run(["git", "-C", str(pr_repo), "commit", "-q", "-m", "init"], check=True)

    def fake_json_cmd(cmd, timeout=5):
        if cmd[:3] == ["orca", "repo", "list"]:
            return {
                "ok": True,
                "result": {
                    "repos": [
                        {"path": str(pw), "displayName": "product-workspace"},
                        {"path": str(hb), "displayName": "heartbreak-recovery"},
                        {"path": str(pr_repo), "displayName": "portfolio-rebuild"},
                        {"path": str(tmp_path / "missing-repo"), "displayName": "ghost"},
                    ]
                },
            }
        return None

    monkeypatch.setattr(todo, "_run_json_cmd", fake_json_cmd)

    out, _ = todo.cmd_digest(wt, mode="morning", today=dt.date(2026, 11, 29))
    assert out.count("[product-workspace] DEV-003") == 1
    assert out.count("[product-workspace] PIPE-002") == 1
    assert "[heartbreak-recovery] UX-001 — User reviews framing" in out
    assert "UX-002" not in out
    assert "📦 *Backlog:* 3 parked item(s) (product-workspace: 2, portfolio-rebuild: 1)" in out


def test_orca_bot_items_sorted_and_formatted(tmp_path, monkeypatch):
    _seed_workspace(tmp_path)

    def fake_json_cmd(cmd, timeout=5):
        if cmd[:3] == ["orca", "bot", "list"]:
            return {
                "ok": True,
                "result": {
                    "bots": [
                        {"id": "bot-ux", "name": "UX"},
                        {"id": "bot-dev", "name": "Dev"},
                        {"id": "bot-todo", "name": "To Do"},
                    ]
                },
            }
        if cmd[:4] == ["orca", "bot", "item", "list"]:
            bot_id = cmd[5]
            if bot_id == "bot-ux":
                return {
                    "ok": True,
                    "result": {
                        "botName": "UX",
                        "items": [
                            {
                                "number": 4,
                                "title": "Approve onboarding copy",
                                "status": "needs_you",
                                "question": "Keep short variant?",
                            },
                            {"number": 3, "title": "Old done item", "status": "done"},
                        ],
                    },
                }
            if bot_id == "bot-dev":
                return {
                    "ok": True,
                    "result": {
                        "botName": "Dev",
                        "items": [
                            {
                                "number": 7,
                                "title": "Release build",
                                "status": "waiting",
                                "wait": {"note": "CI on #42"},
                            }
                        ],
                    },
                }
            if bot_id == "bot-todo":
                return {
                    "ok": True,
                    "result": {
                        "botName": "To Do",
                        "items": [
                            {"number": 2, "title": "Daily digest extension", "status": "in_progress"}
                        ],
                    },
                }
        return None

    monkeypatch.setattr(todo, "_run_json_cmd", fake_json_cmd)

    out, _ = todo.cmd_digest(tmp_path, mode="morning", today=dt.date(2026, 11, 29))
    assert "🤖 *Orca Bots*" in out
    assert "• [UX #4 · NEEDS YOU] Approve onboarding copy — Keep short variant?" in out
    assert "• [Dev #7 · waiting] Release build — CI on #42" in out
    assert "• [To Do #2 · in progress] Daily digest extension" in out
    assert "Old done item" not in out
    assert out.index("UX #4") < out.index("Dev #7") < out.index("To Do #2")


def test_github_remote_repos_prs_and_issues(tmp_path, monkeypatch):
    mem_orca = tmp_path / "code" / "opencode-memory"
    _init_git_repo(mem_orca, "git@github.com:ivanbayuf/markdown-memory-orca.git")
    (mem_orca / "docs" / "logs").mkdir(parents=True)
    (mem_orca / "docs" / "logs" / "MEM-001.md").write_text(
        "## 2026-11-29 09:00 · dev · agy · local\n- Next: Local unpushed work\n- Status: in progress\n",
        encoding="utf-8",
    )

    def fake_json_cmd(cmd, timeout=5):
        if cmd[:3] == ["gh", "api", "graphql"]:
            return {
                "data": {
                    "viewer": {
                        "repositories": {
                            "nodes": [
                                {
                                    "name": "markdown-memory-orca",
                                    "nameWithOwner": "ivanbayuf/markdown-memory-orca",
                                    "pullRequests": {
                                        "nodes": [
                                            {"number": 9, "title": "Fix recall benchmark", "isDraft": False}
                                        ]
                                    },
                                    "issues": {"nodes": []},
                                    # Should be ignored because local checkout matches origin slug:
                                    "tasks": None,
                                    "backlog": None,
                                    "logs": {
                                        "entries": [
                                            {
                                                "name": "MEM-001.md",
                                                "object": {
                                                    "text": "## 2026-11-29 · dev\n- Next: Stale GitHub copy\n- Status: in progress\n"
                                                },
                                            }
                                        ]
                                    },
                                },
                                {
                                    "name": "markdown-memory-hermes",
                                    "nameWithOwner": "ivanbayuf/markdown-memory-hermes",
                                    "pullRequests": {"nodes": []},
                                    "issues": {"nodes": [{"number": 3, "title": "Sync cron schedule"}]},
                                    "tasks": None,
                                    "backlog": None,
                                    "logs": {
                                        "entries": [
                                            {
                                                "name": "HERM-001.md",
                                                "object": {
                                                    "text": "## 2026-11-29 · dev\n- Next: Verify VPS timer\n- Status: in_review\n"
                                                },
                                            }
                                        ]
                                    },
                                },
                                {
                                    "name": "portfolio-rebuild",
                                    "nameWithOwner": "ivanbayuf/portfolio-rebuild",
                                    "pullRequests": {
                                        "nodes": [
                                            {"number": 6, "title": "Custom domain", "isDraft": True}
                                        ]
                                    },
                                    "issues": {"nodes": []},
                                    "tasks": None,
                                    "backlog": None,
                                    "logs": None,
                                },
                            ]
                        }
                    }
                }
            }
        return None

    monkeypatch.setattr(todo, "_run_json_cmd", fake_json_cmd)

    out, _ = todo.cmd_digest(mem_orca, mode="morning", today=dt.date(2026, 11, 29))
    assert "[opencode-memory] MEM-001 — Local unpushed work" in out
    assert "Stale GitHub copy" not in out
    assert "[markdown-memory-hermes] HERM-001 — Verify VPS timer" in out
    assert "🐙 *GitHub PRs & Issues*" in out
    assert "• [opencode-memory] PR #9: Fix recall benchmark" in out
    assert "• [markdown-memory-hermes] Issue #3: Sync cron schedule" in out
    assert "• [portfolio-rebuild] PR #6 (draft): Custom domain" in out


def test_graceful_fallback_when_orca_and_gh_missing_on_hermes(tmp_path, monkeypatch):
    pw = tmp_path / "code" / "product-workspace"
    _init_git_repo(pw)
    _seed_workspace(pw)

    sib = tmp_path / "code" / "heartbreak-recovery"
    _init_git_repo(sib)
    (sib / "docs" / "logs").mkdir(parents=True)
    (sib / "docs" / "logs" / "UX-004.md").write_text(
        "## 2026-11-29 12:00 · UX · agy · work\n- Next: Await report\n- Status: in progress\n",
        encoding="utf-8",
    )

    extra = tmp_path / "elsewhere" / "portfolio-rebuild"
    _init_git_repo(extra)
    (extra / "docs" / "logs").mkdir(parents=True)
    (extra / "docs" / "logs" / "UI-001.md").write_text(
        "## 2026-11-29 12:00 · UI · claude · polish\n- Next: Final QA\n- Status: blocked\n",
        encoding="utf-8",
    )
    monkeypatch.setenv("TODO_REPOS", str(extra))

    real_run = subprocess.run

    def failing_external_run(cmd, *args, **kwargs):
        if cmd and cmd[0] == "orca":
            raise FileNotFoundError("orca not installed")
        if cmd and cmd[0] == "gh":
            raise subprocess.TimeoutExpired(cmd, 8)
        return real_run(cmd, *args, **kwargs)

    monkeypatch.setattr(todo, "_run_json_cmd", _REAL_RUN_JSON_CMD)
    monkeypatch.setenv("TODO_REPOS", str(extra))
    monkeypatch.setattr(subprocess, "run", failing_external_run)

    out, _ = todo.cmd_digest(pw, mode="morning", today=dt.date(2026, 11, 29))
    assert "[product-workspace] PIPE-002 — Run final smoke test" in out
    assert "[heartbreak-recovery] UX-004 — Await report" in out
    assert "[portfolio-rebuild] UI-001 (blocked) — Final QA" in out
    assert "Orca Bots" not in out
    assert "GitHub PRs & Issues" not in out


def test_reconcile_completed_cross_project_and_ambiguous_ids(tmp_path):
    pw = tmp_path / "product-workspace"
    (pw / "indexes").mkdir(parents=True)
    today = dt.date(2026, 11, 29)

    todo.cmd_add(pw, "Verify UX-002", source="orca", today=today)
    todo.cmd_add(pw, "Check TASK-001", source="orca", today=today)
    todo.cmd_add(pw, "Check [proj-a] TASK-001", source="orca", today=today)
    todo.cmd_add(pw, "Review Backlog #1", source="hermes", today=today)
    todo.cmd_add(pw, "Review [proj-b] Backlog #1", source="hermes", today=today)

    states = [
        todo._parse_repo_state(
            "heartbreak-recovery",
            logs_map={"UX-002": "## 2026-11-29\n- Next: —\n- Status: done\n"},
        ),
        todo._parse_repo_state(
            "proj-a",
            tasks_text=json.dumps({"tasks": [{"id": "TASK-001", "status": "done", "owner": "dev"}]}),
            backlog_text="1. **Open item in A**\n",
        ),
        todo._parse_repo_state(
            "proj-b",
            tasks_text=json.dumps({"tasks": [{"id": "TASK-001", "status": "in_progress", "owner": "dev"}]}),
            backlog_text="1. **Closed item in B**\n   - CLOSED\n",
        ),
    ]

    auto_done = todo.reconcile_completed(pw, today=today, repo_states=states)
    assert [i["id"] for i in auto_done] == [1, 3, 5]
    open_items, _ = todo.parse_todos(pw / "indexes" / "todos.md")
    assert [i["id"] for i in open_items] == [2, 4]


def test_unpushed_notice_across_repos_and_non_utf8_logs(tmp_path):
    pw = tmp_path / "code" / "product-workspace"
    _init_git_repo(pw)
    (pw / "indexes").mkdir(parents=True)
    (pw / "indexes" / "todos.md").write_text("# Shared To-Do List\n\n## Open\n\n## Done\n", encoding="utf-8")
    subprocess.run(["git", "-C", str(pw), "add", "."], check=True)
    subprocess.run(["git", "-C", str(pw), "commit", "-q", "-m", "init"], check=True)

    hb = tmp_path / "code" / "heartbreak-recovery"
    _init_git_repo(hb)
    (hb / "docs" / "logs").mkdir(parents=True)
    # Write invalid UTF-8 bytes inside an otherwise valid log file and leave it uncommitted.
    (hb / "docs" / "logs" / "UX-005.md").write_bytes(
        b"## 2026-11-29 \xb7 UX\n- Bad: \x80\xff\n- Next: Handle bad bytes\n- Status: in progress\n"
    )

    out, _ = todo.cmd_digest(pw, mode="morning", today=dt.date(2026, 11, 29))
    assert "[heartbreak-recovery] UX-005 — Handle bad bytes" in out
    assert "⚠️ *Heads-up:* Unpushed task/log changes in: heartbreak-recovery." in out


def test_duplicate_local_clones_of_same_github_repo_are_deduplicated(tmp_path, monkeypatch):
    pw = tmp_path / "code" / "product-workspace"
    _init_git_repo(pw, "https://github.com/ivanbayuf/product-workspace.git")
    _seed_workspace(pw)

    # Separate clone of the same GitHub repo (e.g. ~/pipeline-skill-master on VPS).
    mirror = tmp_path / "code" / "pipeline-skill-master"
    _init_git_repo(mirror, "https://github.com/ivanbayuf/product-workspace.git")
    _seed_workspace(mirror)

    def fake_json_cmd(cmd, timeout=5):
        if cmd[:3] == ["gh", "api", "graphql"]:
            return {
                "data": {
                    "viewer": {
                        "repositories": {
                            "nodes": [
                                {
                                    "name": "product-workspace",
                                    "nameWithOwner": "ivanbayuf/product-workspace",
                                    "pullRequests": {
                                        "nodes": [{"number": 4, "title": "Fix webhook", "isDraft": False}]
                                    },
                                    "issues": {"nodes": []},
                                    "tasks": None,
                                    "backlog": None,
                                    "logs": None,
                                }
                            ]
                        }
                    }
                }
            }
        return None

    monkeypatch.setattr(todo, "_run_json_cmd", fake_json_cmd)

    out, _ = todo.cmd_digest(pw, mode="morning", today=dt.date(2026, 11, 29))
    assert "pipeline-skill-master" not in out
    assert out.count("[product-workspace] PIPE-002") == 1
    assert "• [product-workspace] PR #4: Fix webhook" in out
    assert "📦 *Backlog:* 2 parked item(s) (product-workspace: 2)" in out


def test_follow_up_todos_never_auto_close(tmp_path):
    _seed_workspace(tmp_path)
    today = dt.date(2026, 11, 29)
    (tmp_path / "docs" / "logs" / "PIPE-002.md").write_text(
        "## 2026-11-29 11:00 · dev · codex · close\n- Next: —\n- Status: done\n",
        encoding="utf-8",
    )
    todo.cmd_add(tmp_path, "Finish PIPE-001", today=today)
    todo.cmd_add(tmp_path, "[PIPE-001] follow-up: check docs", today=today)

    todo.cmd_digest(tmp_path, mode="evening", today=today)
    open_items, done_items = todo.parse_todos(tmp_path / "indexes" / "todos.md")
    open_texts = [it["text"] for it in open_items]
    done_texts = [it["text"] for it in done_items]
    assert "[PIPE-001] follow-up: check docs" in open_texts
    assert "Finish PIPE-001" not in open_texts
    assert "Finish PIPE-001" in done_texts


def test_digest_hides_8_day_old_tasks_as_stale(tmp_path):
    _seed_workspace(tmp_path)
    (tmp_path / "docs" / "logs" / "OLD-001.md").write_text(
        "## 2026-11-21 09:00 · dev · x · step\n- Next: old work\n- Status: in_progress\n",
        encoding="utf-8",
    )

    out, _ = todo.cmd_digest(tmp_path, mode="morning", today=dt.date(2026, 11, 29))
    assert "OLD-001" not in out
    assert "1 stale tasks" in out


def test_digest_treats_done_with_notes_and_deployed_as_done(tmp_path):
    _seed_workspace(tmp_path)
    today = dt.date(2026, 11, 29)
    (tmp_path / "docs" / "logs" / "PARITY-002.md").write_text(
        "## 2026-11-29 10:00 · dev · close\n- Next: —\n- Status: done (note about merge)\n",
        encoding="utf-8",
    )
    (tmp_path / "docs" / "logs" / "DEPLOY-014.md").write_text(
        "## 2026-11-29 10:00 · deploy · close\n- Next: fix em dash\n- Status: deployed, with one copy issue open\n",
        encoding="utf-8",
    )
    (tmp_path / "docs" / "logs" / "DEPLOY-017.md").write_text(
        "## 2026-11-29 10:00 · deploy · close\n- Next: —\n- Status: deployed clean\n",
        encoding="utf-8",
    )
    (tmp_path / "docs" / "logs" / "OPEN-001.md").write_text(
        "## 2026-11-29 10:00 · dev · step\n- Next: finish work\n- Status: not done\n",
        encoding="utf-8",
    )

    out, _ = todo.cmd_digest(tmp_path, mode="morning", today=today)
    assert "PARITY-002" not in out
    assert "DEPLOY-014" not in out
    assert "DEPLOY-017" not in out
    assert "OPEN-001" in out
    assert todo._normalize_status("done_check") == "done_check"


def _sync_clones(tmp_path):
    bare = tmp_path / "remote.git"
    subprocess.run(["git", "init", "--bare", "-q", "-b", "main", str(bare)], check=True)
    clones = []
    for name in ("mac", "server"):
        c = tmp_path / name
        subprocess.run(["git", "clone", "-q", str(bare), str(c)], check=True, capture_output=True)
        for cfg in (["user.email", "test@example.com"], ["user.name", "Test"]):
            subprocess.run(["git", "-C", str(c), "config", *cfg], check=True)
        clones.append(c)
    mac, server = clones
    subprocess.run(["git", "-C", str(mac), "checkout", "-q", "-b", "main"], check=True)
    (mac / "a.txt").write_text("one\n", encoding="utf-8")
    subprocess.run(["git", "-C", str(mac), "add", "a.txt"], check=True)
    subprocess.run(["git", "-C", str(mac), "commit", "-q", "-m", "First change"], check=True)
    subprocess.run(["git", "-C", str(mac), "push", "-q", "-u", "origin", "main"], check=True, capture_output=True)
    subprocess.run(["git", "-C", str(server), "pull", "-q", "--ff-only", "origin", "main"], check=True, capture_output=True)
    return mac, server


def _git(repo, *args):
    return subprocess.run(["git", "-C", str(repo), *args], check=True, capture_output=True, text=True)


def test_sync_status_up_to_date_with_pulls_and_pushes(tmp_path):
    mac, server = _sync_clones(tmp_path)
    tz = dt.timezone.utc
    _git(mac, "checkout", "-q", "-b", "claude/feature")
    (mac / "b.txt").write_text("two\n", encoding="utf-8")
    _git(mac, "add", "b.txt")
    _git(mac, "commit", "-q", "-m", "Feature")
    _git(mac, "push", "-q", "-u", "origin", "claude/feature")
    _git(mac, "checkout", "-q", "main")
    (mac / "a.txt").write_text("two\n", encoding="utf-8")
    _git(mac, "commit", "-q", "-am", "Second change")
    _git(mac, "push", "-q", "origin", "main")
    _git(server, "pull", "-q", "--ff-only", "origin", "main")

    lines = todo.sync_status(mac, now=dt.datetime.now(tz), tz=tz)
    assert lines[0].startswith("• Main: up to date with GitHub (")
    assert "Second change" in lines[0]
    assert lines[1] == "• Pulled today: none yet"
    assert lines[2].startswith("• Pushed today: ")
    assert set(lines[2].split(": ", 1)[1].split(", ")) == {"main", "claude/feature"}

    server_lines = todo.sync_status(server, now=dt.datetime.now(tz), tz=tz)
    assert server_lines[1].startswith("• Pulled today: 1 time, last at ")
    assert len(server_lines) == 2  # nothing pushed from the server


def test_sync_status_behind_blocked_and_stale_fetch(tmp_path):
    mac, server = _sync_clones(tmp_path)
    tz = dt.timezone.utc
    (mac / "a.txt").write_text("changed on mac\n", encoding="utf-8")
    _git(mac, "commit", "-q", "-am", "Second change")
    _git(mac, "push", "-q", "origin", "main")
    _git(server, "fetch", "-q", "origin")
    (server / "a.txt").write_text("local edit\n", encoding="utf-8")

    lines = todo.sync_status(server, now=dt.datetime.now(tz), tz=tz)
    assert lines[0] == "• Main: 1 update behind GitHub; local changes are blocking the pull"

    later = dt.datetime.now(tz) + dt.timedelta(hours=3)
    stale = todo.sync_status(server, now=later, tz=tz)
    assert "; last checked GitHub at " in stale[0]


def test_sync_status_ahead_and_absent_without_origin(tmp_path):
    mac, _server = _sync_clones(tmp_path)
    tz = dt.timezone.utc
    (mac / "a.txt").write_text("unpushed\n", encoding="utf-8")
    _git(mac, "commit", "-q", "-am", "Not pushed")
    lines = todo.sync_status(mac, now=dt.datetime.now(tz), tz=tz)
    assert lines[0].startswith("• Main: 1 commit not pushed to GitHub yet")

    lone = tmp_path / "lone"
    _init_git_repo(lone)
    assert todo.sync_status(lone, tz=tz) is None
    assert todo.sync_status(tmp_path / "not-a-repo", tz=tz) is None


def test_digest_shows_sync_section_last(tmp_path):
    mac, _server = _sync_clones(tmp_path)
    _seed_workspace(mac)
    out, _ = todo.cmd_digest(mac, mode="morning", today=dt.date(2026, 11, 29))
    assert "🔄 *Sync*" in out
    assert out.index("🔄 *Sync*") < out.index("Reply naturally")
    assert "• Main: up to date with GitHub" in out


def test_merged_logs_on_origin_main_are_automatically_closed(tmp_path):
    mac, _server = _sync_clones(tmp_path)
    today = dt.date(2026, 12, 15)
    logs = mac / "docs" / "logs"
    logs.mkdir(parents=True, exist_ok=True)
    (logs / "MERGED-001.md").write_text(
        "## 2026-12-13 · dev · step\n- Next: Ivan reviews and merges PR 117.\n- Status: in review\n",
        encoding="utf-8",
    )
    (logs / "MERGED-002.md").write_text(
        "## 2026-12-13 · dev · step\n- Next: Ivan says merge.\n- Status: review\n",
        encoding="utf-8",
    )
    (logs / "MERGED-003.md").write_text(
        "## 2026-12-13 · dev · step\n- Next: Ivan says merge; refresh bots.\n- Status: in progress\n",
        encoding="utf-8",
    )
    (logs / "MERGED-004.md").write_text(
        "## 2026-12-13 · dev · step\n- Next: retry with another alias\n- Status: failed\n",
        encoding="utf-8",
    )
    (logs / "MERGED-005.md").write_text(
        "## 2026-12-13 · dev · step\n- Status: read-only cleanup check complete.\n",
        encoding="utf-8",
    )
    (logs / "ACTIVE-001.md").write_text(
        "## 2026-12-14 · dev · step\n- Next: Finish wireframes\n- Status: in progress\n",
        encoding="utf-8",
    )
    _git(mac, "add", "docs/logs")
    _git(mac, "commit", "-q", "-m", "merge task logs")
    _git(mac, "push", "-q", "origin", "main")

    todo.cmd_add(mac, "Follow MERGED-001", source="orca", today=today)
    out, changed = todo.cmd_digest(mac, mode="morning", today=today)
    assert changed is True
    assert "_Auto-completed: #1_" in out
    for tid in ("MERGED-001", "MERGED-002", "MERGED-003", "MERGED-004", "MERGED-005"):
        assert tid not in out
    assert "ACTIVE-001 — Finish wireframes" in out


def test_merged_log_stays_visible_with_local_edits_or_open_pr(tmp_path, monkeypatch):
    mac, _server = _sync_clones(tmp_path)
    _git(mac, "remote", "set-url", "origin", "git@github.com:ivanbayuf/product-workspace.git")
    today = dt.date(2026, 12, 15)
    logs = mac / "docs" / "logs"
    logs.mkdir(parents=True, exist_ok=True)
    (logs / "OPENPR-001.md").write_text(
        "## 2026-12-14 · dev · step\n- Next: Ivan reviews PR\n- Status: in review\n",
        encoding="utf-8",
    )
    (logs / "DIRTY-001.md").write_text(
        "## 2026-12-14 · dev · step\n- Next: Ivan reviews PR\n- Status: in review\n",
        encoding="utf-8",
    )
    _git(mac, "add", "docs/logs")
    _git(mac, "commit", "-q", "-m", "add logs")
    _git(mac, "update-ref", "refs/remotes/origin/main", "HEAD")

    (logs / "DIRTY-001.md").write_text(
        "## 2026-12-15 · dev · step\n- Next: Updated PR ready\n- Status: in review\n",
        encoding="utf-8",
    )

    def fake_json_cmd(cmd, timeout=5):
        if cmd[:3] == ["gh", "api", "graphql"]:
            return {
                "data": {
                    "viewer": {
                        "repositories": {
                            "nodes": [
                                {
                                    "name": "product-workspace",
                                    "nameWithOwner": "ivanbayuf/product-workspace",
                                    "pullRequests": {
                                        "nodes": [
                                            {"number": 99, "title": "Fix OPENPR-001", "isDraft": False}
                                        ]
                                    },
                                    "issues": {"nodes": []},
                                    "tasks": None,
                                    "backlog": None,
                                    "logs": None,
                                }
                            ]
                        }
                    }
                }
            }
        return None

    monkeypatch.setattr(todo, "_run_json_cmd", fake_json_cmd)

    out, _ = todo.cmd_digest(mac, mode="morning", today=today)
    assert "OPENPR-001 — Ivan reviews PR" in out
    assert "DIRTY-001 — Updated PR ready" in out
