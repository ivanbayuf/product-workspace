import datetime as dt
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import pipeline_health as ph


def _write_log(root, name, lines):
    logs = root / "docs" / "logs"
    logs.mkdir(parents=True, exist_ok=True)
    (logs / f"{name}.md").write_text("\n".join(lines) + "\n", encoding="utf-8")


def _repo(root):
    return {"name": root.name, "path": str(root)}


TODAY = dt.date(2026, 12, 8)


def test_normal_report(tmp_path):
    last = tmp_path / "last.json"
    alpha = tmp_path / "alpha"
    _write_log(alpha, "ALPHA", [
        "## 2026-12-05 10:00 · dev · glm-flash · Step 1",
        "- Did: triage Medium for the build",
        "",
        "## 2026-12-05 11:00 · dev (delegated) · ds-flash · write code",
        "- Did: edited files",
    ])
    beta = tmp_path / "beta"
    _write_log(beta, "BETA", [
        "## 2026-12-07 09:00 · critique · glm-flash · review code",
        "- Decided: VERDICT: pass",
    ])
    gamma = tmp_path / "gamma"
    _write_log(gamma, "GAMMA", [
        "## 2026-12-08 08:00 · dev · opencode-go · Step 3",
        "- Next: continue",
    ])
    repos = [_repo(alpha), _repo(beta), _repo(gamma)]

    report = ph.build_report(repos, days=3, today=TODAY, last_report_path=last)

    assert report.splitlines()[0] == "📊 Pipeline health · Dec 5–8 · 3 tasks"
    for section in (
        "**⚡ Speed**",
        "**🎯 Accuracy**",
        "**🔧 Efficiency**",
        "**🔝 Top 3 to improve**",
        "**👉 Fix candidates (seen twice)**",
    ):
        assert section in report
    assert "median: Medium 1.0h" in report
    assert "worker runs: 1 (avg 0.3 per task)" in report
    assert "critiques: 0 blocking / 0 fail" in report

    data = json.loads(last.read_text(encoding="utf-8"))
    assert data["top_problems"] == []


def test_failed_and_timeout(tmp_path):
    last = tmp_path / "last.json"
    root = tmp_path / "r"
    _write_log(root, "TASK-FAIL", [
        "## 2026-12-07 10:00 · dev (delegated) · glm-flash · fix",
        "- Status: failed",
        "- Found: timed out after 300s",
        "",
        "## 2026-12-07 12:00 · dev · glm-flash · verify",
        "- Did: reran clean, exit 0",
        "- Status: done",
    ])
    _write_log(root, "TASK-A", [
        "## 2026-12-06 09:00 · dev · glm-flash · step",
        "- Did: ok",
    ])
    _write_log(root, "TASK-B", [
        "## 2026-12-06 09:00 · dev · glm-flash · step",
        "- Did: ok",
    ])
    repos = [_repo(root)]

    report = ph.build_report(repos, days=3, today=TODAY, last_report_path=last)

    assert "timed out" in report
    assert "- glm-flash — timed out ×1" in report
    assert "1. timeouts — ~10m" in report
    assert "last status failed: 0 tasks" in report
    assert "exit 0" not in report

    data = json.loads(last.read_text(encoding="utf-8"))
    assert data["top_problems"] == [{"key": "timeouts", "label": "timeouts"}]


def test_skip_fewer_than_three_tasks(tmp_path):
    last = tmp_path / "last.json"
    root = tmp_path / "r"
    _write_log(root, "ONE", [
        "## 2026-12-06 09:00 · dev · glm-flash · step",
        "- Did: ok",
    ])
    _write_log(root, "TWO", [
        "## 2026-12-07 09:00 · dev · glm-flash · step",
        "- Did: ok",
    ])
    repos = [_repo(root)]

    result = ph.build_report(repos, days=3, today=TODAY, last_report_path=last)

    assert result == "skip: 2 tasks"
    assert not last.exists()
