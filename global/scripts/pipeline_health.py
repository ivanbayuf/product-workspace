#!/usr/bin/env python3
"""Pipeline health report across local repos' task logs (stdlib only)."""
import argparse
import datetime as dt
import json
import re
import statistics
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import todo

DEFAULT_LAST = Path.home() / ".config" / "orca-kit" / "health-last.json"

_SIZE_RE = re.compile(r"\bsize\s*:\s*(light|normal|heavy)\b", re.I)
_LEGACY_TIERS = [
    ("Minor", re.compile(r"\bMinor\b", re.I)),
    ("Medium", re.compile(r"\bMedium\b", re.I)),
    ("High", re.compile(r"\bHigh\b", re.I)),
]
_TIERS = [
    ("Light", re.compile(r"\blight\b", re.I)),
    ("Normal", re.compile(r"\bnormal\b", re.I)),
    ("Heavy", re.compile(r"\bheavy\b", re.I)),
    *_LEGACY_TIERS,
]


def _parse_heading(line):
    parts = [p.strip() for p in line[3:].strip().split("·")]
    if not parts or not parts[0]:
        return None
    toks = parts[0].split()
    if not toks:
        return None
    try:
        day = dt.date.fromisoformat(toks[0])
    except ValueError:
        return None
    when = dt.datetime.combine(day, dt.time(0, 0))
    if len(toks) > 1:
        try:
            when = dt.datetime.combine(day, dt.time.fromisoformat(toks[1]).replace(tzinfo=None))
        except ValueError:
            pass
    role = parts[1] if len(parts) > 1 else ""
    model = parts[2] if len(parts) > 2 else ""
    step = " · ".join(parts[3:]) if len(parts) > 3 else ""
    return when, role, model, step


def _status_from_lines(lines):
    status = None
    for line in lines:
        stripped = line.strip()
        if stripped.lower().startswith("- status:"):
            status = stripped.split(":", 1)[1].strip().lower()
    return status


def _finalize(entry):
    entry["body"] = "\n".join(entry["lines"])
    entry["status"] = _status_from_lines(entry["lines"])
    return entry


def _parse_log(text, task_id):
    entries = []
    cur = None
    for raw in text.splitlines():
        if raw.startswith("## "):
            if cur is not None:
                entries.append(_finalize(cur))
                cur = None
            heading = _parse_heading(raw)
            if heading is None:
                continue
            when, role, model, step = heading
            cur = {
                "task": task_id,
                "dt": when,
                "date": when.date(),
                "role": role,
                "model": model,
                "step": step,
                "lines": [],
            }
        elif cur is not None:
            cur["lines"].append(raw)
    if cur is not None:
        entries.append(_finalize(cur))
    return entries


def _repo_paths(repos):
    paths = []
    for repo in repos:
        path = repo.get("path") if isinstance(repo, dict) else repo
        if path:
            paths.append(Path(path))
    return paths


def _load_tasks(repos):
    tasks = {}
    for path in _repo_paths(repos):
        logs_dir = path / "docs" / "logs"
        if not logs_dir.is_dir():
            continue
        for log_path in sorted(logs_dir.glob("*.md")):
            if not log_path.is_file():
                continue
            try:
                text = log_path.read_text(encoding="utf-8", errors="replace")
            except OSError:
                continue
            for entry in _parse_log(text, log_path.stem):
                tasks.setdefault(log_path.stem, []).append(entry)
    return tasks


def _duration_hours(entries):
    timestamps = sorted(e["dt"] for e in entries)
    total = 0.0
    for prev, curr in zip(timestamps, timestamps[1:]):
        gap = (curr - prev).total_seconds() / 3600.0
        if 0 <= gap < 0.5:
            total += gap
    return total


_SHORT_MODELS = {
    "opencode-go/deepseek-v4.1-flash": "ds-flash",
    "opencode-go/glm-5.3-flash": "glm-flash",
    "opencode-go/glm-5.3": "glm",
    "opencode-go/gpt-6-luna": "luna-oc",
    "opencode-go/kimi-k2.7-code": "kimi-code",
    "antigravity (gemini-4-hydrogen-medium)": "agy-med",
    "antigravity (gemini-4-hydrogen-high)": "agy",
    "antigravity (gemini-4-neon-high)": "agy-neon",
    "antigravity (claude-sonnet-5-5-medium)": "agy-sonnet",
    "antigravity (claude-opus-5-5-medium)": "agy-opus",
    "claude sonnet": "claude",
    "claude opus": "claude-opus",
}


def _short_model(model):
    stripped = model.strip()
    if not stripped:
        return "unknown"
    return _SHORT_MODELS.get(stripped.lower(), stripped)


def _tier(entries):
    for entry in entries:
        for line in entry["lines"]:
            match = _SIZE_RE.search(line)
            if match:
                return match.group(1).capitalize()
            if "triage" in line.lower():
                for name, pattern in _LEGACY_TIERS:
                    if pattern.search(line):
                        return name
    return "unknown"


def _body_reason(body):
    low = body.lower()
    if "timed out" in low or "timeout" in low:
        return "timed out"
    if "permission rejected" in low:
        return "permission rejected"
    if "no output" in low:
        return "no output"
    for match in re.finditer(r"\bexit\s+(\d+)\b", body, re.I):
        if match.group(1) != "0":
            return "exit " + match.group(1)
    return None


def _read_previous_keys(last_report_path):
    try:
        data = json.loads(last_report_path.read_text(encoding="utf-8"))
    except (OSError, ValueError, TypeError):
        return set()
    if not isinstance(data, dict):
        return set()
    items = data.get("top_problems")
    if not isinstance(items, list):
        return set()
    keys = set()
    for item in items:
        if isinstance(item, dict) and isinstance(item.get("key"), str) and item["key"]:
            keys.add(item["key"])
    return keys


def build_report(repos, days=3, today=None, last_report_path=None, save=True):
    if today is None:
        today = dt.date.today()
    start = today - dt.timedelta(days=days)
    end = today
    if last_report_path is None:
        last_report_path = DEFAULT_LAST

    window = {}
    for task_id, entries in _load_tasks(repos).items():
        if any(start <= e["date"] <= end for e in entries):
            window[task_id] = entries
    n = len(window)
    if n < 3:
        return f"skip: {n} tasks"

    previous_keys = _read_previous_keys(last_report_path)
    entries = [e for task_entries in window.values() for e in task_entries]

    tier_hours = {name: [] for name, _ in _TIERS}
    task_durations = []
    for task_id, task_entries in window.items():
        duration = _duration_hours(task_entries)
        task_durations.append((task_id, duration))
        tier = _tier(task_entries)
        if tier in tier_hours:
            tier_hours[tier].append(duration)

    median_parts = []
    for name, _ in _TIERS:
        values = tier_hours[name]
        if values:
            median_parts.append(f"{name} {statistics.median(values):.1f}h")
    median_line = "median: " + (" · ".join(median_parts) if median_parts else "tier unknown")

    task_durations.sort(key=lambda pair: pair[1], reverse=True)
    slowest = ", ".join(f"{task_id} {duration:.1f}h" for task_id, duration in task_durations[:3])

    blocking = sum(e["body"].upper().count("[BLOCKING]") for e in entries)
    critique_entries = [
        e for e in entries
        if "critique" in e["role"].lower() or "review" in e["step"].lower()
    ]
    fails = sum(len(re.findall(r"VERDICT:\s*fail", e["body"], re.I)) for e in critique_entries)
    round2 = sum(
        1 for task_entries in window.values()
        if any("round 2" in (e["step"] + " " + e["role"]).lower() for e in task_entries)
    )
    failed = 0
    for task_entries in window.values():
        last_status = None
        for entry in task_entries:
            if entry["status"] is not None:
                last_status = entry["status"]
        if last_status == "failed":
            failed += 1

    runs = sum(1 for e in entries if "delegated" in e["role"].lower())
    avg_runs = runs / n

    reason_counts = {}
    for entry in entries:
        body_reason = _body_reason(entry["body"])
        if entry["status"] == "failed" or body_reason is not None:
            reason = body_reason if body_reason is not None else "failed"
            model = _short_model(entry["model"])
            reason_counts[(model, reason)] = reason_counts.get((model, reason), 0) + 1

    timeouts = sum(c for (_, r), c in reason_counts.items() if r == "timed out")
    permission = sum(c for (_, r), c in reason_counts.items() if r == "permission rejected")
    no_output = sum(c for (_, r), c in reason_counts.items() if r == "no output")
    exits = sum(c for (_, r), c in reason_counts.items() if r.startswith("exit "))

    problems = [
        ("timeouts", 10 * timeouts, "timeouts"),
        ("permission", 2 * permission, "permission rejected"),
        ("no output", 5 * no_output, "no output"),
        ("exit", 5 * exits, "exit failures"),
        ("critique fails", 5 * (blocking + fails), "critique fails"),
        ("round 2", 10 * round2, "round 2"),
        ("failed tasks", 10 * failed, "failed tasks"),
    ]
    label_by_key = {key: label for key, _, label in problems}
    positive = [item for item in problems if item[1] > 0]
    positive.sort(key=lambda item: item[1], reverse=True)
    top = positive[:3]

    out = [
        f"📊 Pipeline health · {start:%b} {start.day}–{end.day} · {n} tasks",
        "",
        "**⚡ Speed**",
        median_line,
        f"slowest: {slowest}",
        "",
        "**🎯 Accuracy**",
        f"critiques: {blocking} blocking / {fails} fail",
        f"round 2: {round2} tasks",
        f"last status failed: {failed} tasks",
        "",
        "**🔧 Efficiency**",
        f"worker runs: {runs} (avg {avg_runs:.1f} per task)",
    ]
    if reason_counts:
        ranked = sorted(reason_counts.items(), key=lambda item: item[1], reverse=True)
        for (model, reason), count in ranked[:5]:
            out.append(f"- {model} — {reason} ×{count}")
    else:
        out.append("- none")

    out.append("")
    out.append("**🔝 Top 3 to improve**")
    if top:
        for index, (key, minutes, label) in enumerate(top, 1):
            mark = " ✅" if key in previous_keys else ""
            out.append(f"{index}. {label} — ~{minutes}m{mark}")
    else:
        out.append("1. none in this window")

    out.append("")
    out.append("**👉 Fix candidates (seen twice)**")
    candidates = [key for key, _, _ in top if key in previous_keys]
    if candidates:
        for key in candidates:
            out.append(f"- {label_by_key[key]}")
    else:
        out.append("- none")

    if save:
        try:
            last_report_path.parent.mkdir(parents=True, exist_ok=True)
            payload = {
                "generated": dt.datetime.now().isoformat(timespec="seconds"),
                "top_problems": [
                    {"key": key, "label": label_by_key[key]} for key, _, _ in top
                ],
            }
            last_report_path.write_text(
                json.dumps(payload, indent=2) + "\n", encoding="utf-8"
            )
        except OSError:
            pass

    return "\n".join(out)


def main(argv=None):
    parser = argparse.ArgumentParser(description="Pipeline health report")
    parser.add_argument("--days", type=int, default=3)
    parser.add_argument("--today", help="YYYY-MM-DD")
    parser.add_argument("--no-save", action="store_true")
    args = parser.parse_args(argv)

    today = dt.date.fromisoformat(args.today) if args.today else None
    root = Path(__file__).resolve().parents[2]
    repos = todo.discover_local_repos(root, include_orca=True, include_siblings=True)
    report = build_report(repos, days=args.days, today=today, save=not args.no_save)
    print(report)
    return 0


if __name__ == "__main__":
    sys.exit(main())
