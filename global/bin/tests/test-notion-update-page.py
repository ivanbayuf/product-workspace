#!/usr/bin/env python3
"""Offline tests for global/bin/notion-update-page (PIPE-011).

Everything runs inside ./.scratch/pipe011-tests/ in this worktree: throwaway git repo +
bare file:// origin, an in-memory fake Notion. No network, no live Notion, no ~/.config,
no /tmp.
"""
import copy
import importlib.machinery
import importlib.util
import io
import json
import os
import re
import shutil
import subprocess
import sys
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[3]
ENGINE = ROOT / "global/bin/notion-update-page"


# ------------------------------------------------------------------ engine loader
def _load_engine():
    loader = importlib.machinery.SourceFileLoader("notion_update_page", str(ENGINE))
    spec = importlib.util.spec_from_loader("notion_update_page", loader)
    mod = importlib.util.module_from_spec(spec)
    loader.exec_module(mod)
    return mod


@pytest.fixture(scope="session")
def mod():
    return _load_engine()


@pytest.fixture(scope="session")
def scratch():
    d = ROOT / ".scratch" / "pipe011-tests"
    shutil.rmtree(d, ignore_errors=True)
    d.mkdir(parents=True)
    yield d
    shutil.rmtree(d, ignore_errors=True)


# ------------------------------------------------------------------ fake Notion
def rt(text, bold=False, italic=False, code=False, url=None):
    r = {"type": "text", "text": {"content": text}, "plain_text": text,
         "annotations": {"bold": bold, "italic": italic, "strikethrough": False,
                         "underline": False, "code": code, "color": "default"},
         "href": url}
    if url:
        r["text"]["link"] = {"url": url}
    return r


def table_row(*cells):
    return {"object": "block", "type": "table_row",
            "table_row": {"cells": [[rt(c)] for c in cells]}}


BASE_BLOCKS = [
    {"object": "block", "type": "heading_1",
     "heading_1": {"rich_text": [rt("Page One")], "color": "default"}},
    {"object": "block", "type": "paragraph",
     "paragraph": {"rich_text": [rt("Old paragraph text.")], "color": "default"}},
    {"object": "block", "type": "bulleted_list_item",
     "bulleted_list_item": {"rich_text": [rt("First bullet")], "color": "default"}},
    {"object": "block", "type": "table",
     "table": {"table_width": 2, "has_column_header": True, "has_row_header": False},
     "children": [table_row("A", "B"), table_row("1", "2")]},
]

SIMPLE_BLOCKS = [
    {"object": "block", "type": "heading_1",
     "heading_1": {"rich_text": [rt("Simple Page")], "color": "default"}},
    {"object": "block", "type": "paragraph",
     "paragraph": {"rich_text": [rt("Old paragraph text.")], "color": "default"}},
    {"object": "block", "type": "bulleted_list_item",
     "bulleted_list_item": {"rich_text": [rt("A bullet")], "color": "default"}},
]


class NotFound(Exception):
    pass


class FakeNotion:
    def __init__(self):
        self.pages = {}
        self.page_children = {}
        self.blocks = {}
        self.children = {}
        self.seq = 0
        self.clock = 0
        self.writes = 0
        self.created_pages = []
        self.fail_at_write = None
        self.stale_after_writes = None
        self._stale_served = False
        self._stale_snapshot = None

    # ---- objects
    def _norm_rt(self, r):
        r = copy.deepcopy(r)
        if "plain_text" not in r:
            r["plain_text"] = (r.get("text") or {}).get("content", "")
        if "href" not in r:
            link = (r.get("text") or {}).get("link") or {}
            r["href"] = link.get("url")
        anno = r.setdefault("annotations", {})
        for k in ("bold", "italic", "strikethrough", "underline", "code"):
            anno.setdefault(k, False)
        anno.setdefault("color", "default")
        return r

    def _reject_readonly_rt(self, obj):
        if not isinstance(obj, dict):
            return
        readonly = {"id", "parent", "created_time", "last_edited_time", "created_by",
                    "last_edited_by", "has_children", "archived", "in_trash"}
        if readonly.intersection(obj):
            raise RuntimeError("read-only block field in Notion write payload")
        t = obj.get("type")
        bodies = [obj[t]] if t and isinstance(obj.get(t), dict) else [
            v for v in obj.values() if isinstance(v, dict)
        ]
        for body in bodies:
            for rt in body.get("rich_text", []):
                if isinstance(rt, dict) and ("plain_text" in rt or "href" in rt):
                    raise RuntimeError("read-only rich_text field in Notion write payload")
            for cell in body.get("cells", []):
                for rt in cell:
                    if isinstance(rt, dict) and ("plain_text" in rt or "href" in rt):
                        raise RuntimeError("read-only rich_text field in Notion write payload")
        for child in obj.get("children", []):
            self._reject_readonly_rt(child)

    def _norm(self, obj):
        b = copy.deepcopy(obj)
        t = b.get("type") or ("table_row" if "table_row" in b else None)
        if t == "table_row":
            b["table_row"]["cells"] = [[self._norm_rt(x) for x in c]
                                       for c in b["table_row"].get("cells", [])]
        elif isinstance(b.get(t), dict) and "rich_text" in b[t]:
            b[t]["rich_text"] = [self._norm_rt(x) for x in b[t]["rich_text"]]
        b.pop("id", None)
        b["object"] = "block"
        return b

    def _ts(self):
        self.clock += 1
        return "2026-11-27T12:%02d:%02d.000Z" % ((self.clock // 60) % 60, self.clock % 60)

    def _new_block(self, obj, parent):
        bid = "blk%d" % self.seq
        self.seq += 1
        b = self._norm(obj)
        kids = b.pop("children", [])
        self.children[bid] = []
        self.blocks[bid] = {"id": bid, "type": b["type"], "block": b, "parent": parent}
        for child in kids:
            self.children[bid].append(self._new_block(child, bid))
        return bid

    def render(self, bid):
        b = copy.deepcopy(self.blocks[bid]["block"])
        b["id"] = bid
        b["object"] = "block"
        b["has_children"] = bool(self.children.get(bid))
        return b

    def add_page(self, pid, blocks, last_edited="2026-11-20T10:00:00.000Z"):
        self.pages[pid] = {"id": pid, "last_edited_time": last_edited, "archived": False,
                           "properties": {}}
        self.page_children[pid] = [self._new_block(b, pid) for b in blocks]
        return pid

    def _page_of(self, bid):
        p = bid
        while p not in self.pages:
            p = self.blocks[p]["parent"]
        return p

    def _maybe_fail(self):
        if self.fail_at_write is not None and self.writes >= self.fail_at_write:
            self.fail_at_write = None
            raise RuntimeError("forced Notion write failure")

    # ---- http surface
    def http(self, method, url, token=None, payload=None, headers=None):
        assert url.startswith("https://api.notion.com/v1/"), url
        path = url[len("https://api.notion.com/v1/"):].split("?")[0]
        return self.handle(method, path, payload)

    def handle(self, method, path, payload):
        parts = [p for p in path.strip("/").split("/") if p]
        if method == "GET" and parts[0] == "pages" and len(parts) == 2:
            pid = parts[1]
            if pid not in self.pages or self.pages[pid]["archived"]:
                raise NotFound(pid)
            return copy.deepcopy(self.pages[pid])
        if method == "POST" and parts == ["pages"]:
            return self._create_page(payload or {})
        if method == "PATCH" and parts[0] == "pages" and len(parts) == 2:
            pid = parts[1]
            if pid not in self.pages:
                raise NotFound(pid)
            self._maybe_fail()
            if (payload or {}).get("archived"):
                self.pages[pid]["archived"] = True
            self.writes += 1
            return copy.deepcopy(self.pages[pid])
        if method == "GET" and parts[0] == "blocks" and parts[2:] == ["children"]:
            bid = parts[1]
            ids = self.page_children.get(bid) if bid in self.pages else self.children.get(bid)
            if ids is None:
                raise NotFound(bid)
            if (self.stale_after_writes is not None and bid in self.pages
                    and self.writes >= self.stale_after_writes
                    and not self._stale_served):
                self._stale_served = True
                return {"results": copy.deepcopy(self._stale_snapshot),
                        "has_more": False}
            return {"results": [self.render(i) for i in ids], "has_more": False}
        if method == "PATCH" and parts[0] == "blocks" and parts[2:] == ["children"]:
            bid = parts[1]
            if bid in self.pages:
                target = self.page_children.setdefault(bid, [])
            elif bid in self.children:
                target = self.children[bid]
            else:
                raise NotFound(bid)
            self._maybe_fail()
            for child in (payload or {}).get("children", []):
                self._reject_readonly_rt(child)
            for child in (payload or {}).get("children", []):
                target.append(self._new_block(child, bid))
            self.writes += 1
            if bid in self.pages:
                self.pages[bid]["last_edited_time"] = self._ts()
            else:
                self.pages[self._page_of(bid)]["last_edited_time"] = self._ts()
            return {"results": [self.render(i) for i in target], "has_more": False}
        if method == "PATCH" and parts[0] == "blocks" and len(parts) == 2:
            bid = parts[1]
            if bid not in self.blocks:
                raise NotFound(bid)
            self._maybe_fail()
            self._reject_readonly_rt(payload or {})
            b = self._norm(payload or {})
            b["id"] = bid
            b.setdefault("type", self.blocks[bid]["type"])
            self.blocks[bid]["block"] = b
            self.blocks[bid]["type"] = b["type"]
            self.writes += 1
            self.pages[self._page_of(bid)]["last_edited_time"] = self._ts()
            return b
        if method == "DELETE" and parts[0] == "blocks" and len(parts) == 2:
            bid = parts[1]
            if bid not in self.blocks:
                raise NotFound(bid)
            self._maybe_fail()
            parent = self.blocks[bid]["parent"]
            target = self.page_children[parent] if parent in self.pages else self.children[parent]
            target.remove(bid)
            self._drop(bid)
            self.writes += 1
            return {"archived": True}
        raise AssertionError("unhandled fake Notion call: %s %s" % (method, path))

    def _drop(self, bid):
        for k in self.children.pop(bid, []):
            self._drop(k)
        self.blocks.pop(bid, None)

    def _create_page(self, payload):
        self._maybe_fail()
        for c in payload.get("children", []):
            self._reject_readonly_rt(c)
        pid = "page%d" % self.seq
        self.seq += 1
        self.pages[pid] = {"id": pid, "last_edited_time": self._ts(), "archived": False,
                           "properties": payload.get("properties", {})}
        self.page_children[pid] = [self._new_block(c, pid)
                                   for c in payload.get("children", [])]
        self.created_pages.append(pid)
        self.writes += 1
        return copy.deepcopy(self.pages[pid])

    def snapshot_page(self, pid):
        return list(self.page_children[pid])


# ------------------------------------------------------------------ fixtures / helpers
FIXTURE_MD = """# Title One
## Title Two
### Title Three

**Bold** and *italic* and `inline code` here.

- Parent bullet
  - Child bullet one
  - Child bullet two

| Name | Value |
|---|---|
| alpha | 1 |
| beta | 2 |

[Example](https://example.com/page)"""

BASE_MD = """# Page One

Old paragraph text.

- First bullet
"""

DRAFT_MD = """# Page One

Intro line on the draft.

## Section

**Bold** and *italic* and `code`.

- New parent
  - New child
"""

SIMPLE_BASE_MD = """# Simple Page

Old paragraph text.

- A bullet
"""

SIMPLE_DRAFT_MD = """# Simple Page

Intro line on the draft.

- A bullet
"""


def git(cwd, *args, check=True):
    r = subprocess.run(["git", "-C", str(cwd)] + list(args), text=True, capture_output=True)
    if check and r.returncode != 0:
        raise AssertionError("git %s failed: %s" % (" ".join(args), r.stderr))
    return r.stdout.strip()


def draft_hash(proj):
    return git(proj, "rev-parse", "draft")


def run(mod, argv):
    old_argv, old_cwd = sys.argv, os.getcwd()
    out, err = io.StringIO(), io.StringIO()
    sys.argv = ["notion-update-page"] + argv
    code = 0
    try:
        with redirect_stdout(out), redirect_stderr(err):
            mod.main()
    except SystemExit as e:
        code = e.code if isinstance(e.code, int) else 1
    finally:
        sys.argv, _ = old_argv, os.chdir(old_cwd)
    return code, out.getvalue(), err.getvalue()


def update_plan(fake, page_id="pg1"):
    para_id = fake.page_children[page_id][1]
    return {"page": "2.3",
            "ops": [{"action": "replace", "old_block_ids": [para_id],
                     "draft_lines": [3, 3]}],
            "changelog_entry": "2026-11-27 — Draft applied",
            "confidence": "clear", "notes": ""}


def build_env(mod, base, mode="update", simple=False):
    base.mkdir(parents=True, exist_ok=True)
    origin = base / "origin.git"
    subprocess.run(["git", "init", "--bare", "-q", str(origin)], check=True)
    proj = base / "proj"
    proj.mkdir()
    git(proj, "init", "-q", "-b", "main")
    git(proj, "config", "user.email", "test@example.invalid")
    git(proj, "config", "user.name", "Pipe 011 Test")
    (proj / "docs/define").mkdir(parents=True)
    tok = base / "token.txt"
    tok.write_text("test-token\n")
    os.chmod(tok, 0o600)

    fake = FakeNotion()
    mod.http = fake.http
    page_key, md_path = "2.3", "docs/define/page.md"
    if mode == "update":
        pid = fake.add_page("pg1", copy.deepcopy(SIMPLE_BLOCKS if simple else BASE_BLOCKS))
        (proj / md_path).write_text(SIMPLE_BASE_MD if simple else BASE_MD)
        _, rendered = mod.fetch_page("tok", pid)
        entry = {"key": page_key, "md_path": md_path, "page_id": pid,
                 "baseline_last_edited": fake.pages[pid]["last_edited_time"],
                 "baseline_hash": mod.page_hash(rendered)}
    else:
        pid = None
        md_path = "docs/define/new.md"
        fake.add_page("parent1", [])
        entry = {"key": "new-page", "md_path": md_path, "create": True,
                 "parent_page_id": "parent1", "title": "New Page"}
        page_key = "new-page"
    cfg = {"branch": "main", "token_file": str(tok), "backup_dir": str(base / "backups"),
           "history_file": "docs/define/update-history.json", "pages": [entry]}
    (proj / ".notion-update.json").write_text(json.dumps(cfg, indent=1) + "\n")

    git(proj, "add", "-A")
    git(proj, "commit", "-q", "-m", "base")
    git(proj, "remote", "add", "origin", str(origin))
    git(proj, "push", "-q", "-u", "origin", "main")

    git(proj, "checkout", "-q", "-b", "draft")
    if mode == "update":
        (proj / md_path).write_text(SIMPLE_DRAFT_MD if simple else DRAFT_MD)
    else:
        (proj / md_path).write_text(FIXTURE_MD)
    git(proj, "add", "-A")
    git(proj, "commit", "-q", "-m", "draft")
    git(proj, "push", "-q", "-u", "origin", "draft")
    git(proj, "checkout", "-q", "main")

    return {"base": base, "proj": proj, "origin": origin, "fake": fake,
            "key": page_key, "md_path": md_path, "page_id": pid}


def rewrite_branch_md(env, branch, text):
    proj = env["proj"]
    git(proj, "checkout", "-q", branch)
    (proj / env["md_path"]).write_text(text)
    git(proj, "add", "-A")
    git(proj, "commit", "-q", "-m", "rewrite %s md" % branch)
    git(proj, "push", "-q", "origin", branch)
    git(proj, "checkout", "-q", "main")


def common_args(env, *extra):
    return ["--project", str(env["proj"]), "--from-draft", "draft",
            "--page", env["key"]] + list(extra)


def page_signature(mod, env):
    pid = env["page_id"] or env["fake"].created_pages[-1]
    _, rendered = mod.fetch_page("tok", pid)
    sigs = []
    for r in rendered:
        kids = mod.get_children("tok", r["id"]) if r["block"].get("has_children") else []
        sigs.append((mod.block_sig(r["block"]), tuple(mod.block_sig(k) for k in kids)))
    return sigs


# ------------------------------------------------------------------ 1. formatting fidelity
def test_formatting_fidelity_is_deterministic(mod):
    lines = FIXTURE_MD.splitlines()
    first = mod.build_create_blocks(lines)
    second = mod.build_create_blocks(lines)
    assert json.dumps(first, sort_keys=True) == json.dumps(second, sort_keys=True)

    types = [e["block"]["type"] for e in first]
    assert types[:6] == ["heading_1", "heading_2", "heading_3", "paragraph",
                         "bulleted_list_item", "table"]

    bold_italic = next(e["block"] for e in first
                       if e["block"]["type"] == "paragraph"
                       and any(r.get("annotations", {}).get("bold")
                               for r in e["block"]["paragraph"]["rich_text"]))
    runs = bold_italic["paragraph"]["rich_text"]
    assert any(r["annotations"]["bold"] and r["text"]["content"] == "Bold" for r in runs)
    assert any(r["annotations"]["italic"] and r["text"]["content"] == "italic" for r in runs)
    assert any(r["annotations"]["code"] and r["text"]["content"] == "inline code"
               for r in runs)

    nested = next(e for e in first if e["block"]["type"] == "bulleted_list_item")
    assert [c["bulleted_list_item"]["rich_text"][0]["text"]["content"]
            for c in nested["children"]] == ["Child bullet one", "Child bullet two"]

    table = next(e for e in first if e["block"]["type"] == "table")
    assert table["block"]["table"]["table_width"] == 2
    assert len(table["children"]) == 3  # header + 2 data rows (separator skipped)

    link = next(e["block"] for e in first if e["block"]["type"] == "paragraph"
                and e["block"]["paragraph"]["rich_text"][0].get("text", {})
                .get("link", {}).get("url"))
    assert link["paragraph"]["rich_text"][0]["text"]["link"]["url"] == \
        "https://example.com/page"


# ------------------------------------------------------------------ 2. preview + Go gate
def test_preview_asks_go_and_writes_nothing(mod, scratch, monkeypatch):
    env = build_env(mod, scratch / "go-gate")
    monkeypatch.setattr(mod, "call_subscription_writer",
                        lambda prompt: copy.deepcopy(update_plan(env["fake"])))
    code, out, err = run(mod, common_args(env, "publish",
                                          draft_hash(env["proj"]), "apply"))
    assert code == 3, err
    assert "Ready to publish? Go?" in out
    assert env["fake"].writes == 0


# ------------------------------------------------------------------ 3. dry-run
def test_dry_run_writes_nothing(mod, scratch, monkeypatch):
    env = build_env(mod, scratch / "dryrun")
    monkeypatch.setattr(mod, "call_subscription_writer",
                        lambda prompt: copy.deepcopy(update_plan(env["fake"])))
    for _ in range(2):
        code, out, err = run(mod, common_args(env, "--dry-run", "publish",
                                              draft_hash(env["proj"]), "apply"))
        assert code == 0, err
        assert "PREVIEW" in out
    assert env["fake"].writes == 0


def test_from_main_uses_only_origin_configured_branch(mod, scratch):
    env = build_env(mod, scratch / "from-main-source", simple=True)
    proj = env["proj"]
    # Unmerged local commit on main, draft branch commit, and dirty worktree poison must be ignored.
    (proj / env["md_path"]).write_text("# Unpushed local main commit\n")
    git(proj, "add", "-A")
    git(proj, "commit", "-q", "-m", "unpushed local main")
    (proj / env["md_path"]).write_text("# Local worktree poison\n")

    code, out, err = run(mod, ["--project", str(proj), "--from-main",
                               "--page", env["key"], "--dry-run"])
    assert code == 0, err
    assert "PREVIEW" in out and "origin/main" in out
    assert git(proj, "rev-parse", "refs/remotes/origin/main") in out
    assert "Old paragraph text." in out
    assert "Local worktree poison" not in out
    assert "Unpushed local main commit" not in out
    assert "Intro line on the draft." not in out
    assert env["fake"].writes == 0

    # Configured non-main canonical branch uses origin/<branch>, not main or worktree.
    env_custom = build_env(mod, scratch / "from-main-custom-branch", simple=True)
    cproj = env_custom["proj"]
    cfg = json.loads((cproj / ".notion-update.json").read_text())
    cfg["branch"] = "canonical"
    (cproj / ".notion-update.json").write_text(json.dumps(cfg, indent=1) + "\n")
    git(cproj, "checkout", "-q", "-b", "canonical")
    (cproj / env_custom["md_path"]).write_text("# Canonical branch title\n\nFrom origin/canonical.\n")
    git(cproj, "add", "-A")
    git(cproj, "commit", "-q", "-m", "canonical branch")
    git(cproj, "push", "-q", "-u", "origin", "canonical")
    git(cproj, "checkout", "-q", "main")
    (cproj / ".notion-update.json").write_text(json.dumps(cfg, indent=1) + "\n")
    (cproj / env_custom["md_path"]).write_text("# Dirty main worktree\n")

    code2, out2, err2 = run(mod, ["--project", str(cproj), "--from-main",
                                  "--page", env_custom["key"], "--dry-run"])
    assert code2 == 0, err2
    assert "origin/canonical" in out2
    assert git(cproj, "rev-parse", "refs/remotes/origin/canonical") in out2
    assert "From origin/canonical." in out2
    assert "Dirty main worktree" not in out2
    assert env_custom["fake"].writes == 0

    code3, _, err3 = run(mod, ["--project", str(cproj), "--from-main",
                               "--from-draft", "draft", "--page", env_custom["key"]])
    assert code3 == 1
    assert "choose only one" in err3


def test_from_main_fetch_failure_stops_before_notion(mod, scratch, monkeypatch):
    env = build_env(mod, scratch / "from-main-fetch-fail", simple=True)
    calls = []
    real_run = subprocess.run
    def failing_fetch(args, **kwargs):
        if len(args) > 3 and args[3] == "fetch":
            calls.append(args)
            return subprocess.CompletedProcess(args, 1, "", "offline fetch failed")
        return real_run(args, **kwargs)
    monkeypatch.setattr(mod.subprocess, "run", failing_fetch)
    original_http = env["fake"].http
    notion_calls = []
    monkeypatch.setattr(mod, "http", lambda *a, **k: notion_calls.append(a))
    code, _, err = run(mod, ["--project", str(env["proj"]), "--from-main",
                             "--page", env["key"], "--yes"])
    assert code == 1
    assert "cannot fetch canonical branch" in err
    assert calls and calls[0][-1] == "+refs/heads/main:refs/remotes/origin/main"
    assert notion_calls == []
    monkeypatch.setattr(mod, "http", original_http)


def test_from_main_refuses_unserializable_page_before_delete(mod, scratch, monkeypatch):
    env = build_env(mod, scratch / "from-main-unsupported", simple=True)
    fake = env["fake"]
    parent_id = fake.page_children["pg1"][0]
    fake.children[parent_id].append(fake._new_block(
        {"object": "block", "type": "child_page", "child_page": {"title": "Nested"}}, parent_id))
    calls = []
    original = fake.http
    def spy(method, url, *args, **kwargs):
        if method == "DELETE":
            calls.append((method, url))
        return original(method, url, *args, **kwargs)
    monkeypatch.setattr(mod, "http", spy)
    code, _, err = run(mod, ["--project", str(env["proj"]), "--from-main",
                             "--page", env["key"], "--yes"])
    assert code == 1 and "unsupported block type(s): child_page" in err
    assert calls == []


def test_from_main_refuses_grandchildren_before_delete(mod, scratch, monkeypatch):
    env = build_env(mod, scratch / "from-main-deep", simple=True)
    fake = env["fake"]
    parent_id = fake.page_children["pg1"][2]
    child_id = fake._new_block(
        {"object": "block", "type": "bulleted_list_item",
         "bulleted_list_item": {"rich_text": [rt("Child")]}}, parent_id)
    fake.children[parent_id].append(child_id)
    fake.children[child_id].append(fake._new_block(
        {"object": "block", "type": "bulleted_list_item",
         "bulleted_list_item": {"rich_text": [rt("Grandchild")]}}, child_id))
    calls = []
    original = fake.http
    def spy(method, url, *args, **kwargs):
        if method == "DELETE":
            calls.append((method, url))
        return original(method, url, *args, **kwargs)
    monkeypatch.setattr(mod, "http", spy)
    writes = fake.writes
    code, _, err = run(mod, ["--project", str(env["proj"]), "--from-main",
                             "--page", env["key"], "--yes"])
    assert code == 1 and "nested deeper than one child level" in err
    assert calls == [] and fake.writes == writes


def test_from_main_fetch_uses_explicit_refspec(mod, scratch, monkeypatch):
    env = build_env(mod, scratch / "from-main-refspec", simple=True)
    proj = env["proj"]
    expected_sha = git(proj, "rev-parse", "refs/remotes/origin/main")
    git(proj, "config", "--unset-all", "remote.origin.fetch")
    git(proj, "update-ref", "-d", "refs/remotes/origin/main")
    seen = []
    real_run = subprocess.run
    def spy_run(args, **kwargs):
        if len(args) > 3 and args[3] == "fetch":
            seen.append(args)
        return real_run(args, **kwargs)
    monkeypatch.setattr(mod.subprocess, "run", spy_run)
    code, out, err = run(mod, ["--project", str(proj), "--from-main",
                               "--page", env["key"], "--dry-run"])
    assert code == 0, err
    assert seen and seen[0][-1] == "+refs/heads/main:refs/remotes/origin/main"
    assert git(proj, "rev-parse", "refs/remotes/origin/main") == expected_sha
    assert expected_sha in out


def test_from_main_preview_does_not_write(mod, scratch):
    env = build_env(mod, scratch / "from-main-preview", simple=True)
    os.unlink(env["base"] / "token.txt")  # preview must not open the configured credential
    writes = env["fake"].writes

    # Default invocation without --yes or --dry-run previews and exits ASK_EXIT (3).
    code_ask, out_ask, err_ask = run(mod, ["--project", str(env["proj"]), "--from-main",
                                           "--page", env["key"]])
    assert code_ask == 3, err_ask
    assert "PREVIEW" in out_ask and "origin/main" in out_ask
    assert "Ready to mirror? Re-run with --yes to write." in out_ask
    assert env["fake"].writes == writes

    # --dry-run (even with --yes) stays read-only and exits 0.
    code, out, err = run(mod, ["--project", str(env["proj"]), "--from-main",
                               "--page", env["key"], "--dry-run", "--yes"])
    assert code == 0, err
    assert "PREVIEW" in out and "origin/main" in out
    assert env["fake"].writes == writes


@pytest.mark.parametrize("bad_md,expected_err", [
    ("# Too deep\n\n#### Heading\n", "heading level 4+"),
    ("# Unclosed fence\n\n```mermaid\ngraph TD\n", "unclosed fenced code"),
    ("# Html\n\n<details>\n<summary>Hi</summary>\n</details>\n", "HTML"),
    ("# Image\n\n![alt](https://example.com/a.png)\n", "images"),
    ("# Numbering\n\n1. First\n2. Second\n", "ordered list numbering"),
    ("# Deep list\n\n- One\n  - Two\n    - Three\n", "nested list depth > 1"),
    ("# Nested inline\n\n***bold italic***\n", "nested inline formatting"),
    ("# Underscore\n\nSome _italic_ text\n", "underscore emphasis"),
    ("# Unclosed\n\nBroken `code\n", "malformed inline"),
])
def test_from_main_rejects_lossy_markdown_before_notion(mod, scratch, bad_md, expected_err):
    slug = re.sub(r"[^a-z0-9]+", "-", expected_err.lower()).strip("-")
    env = build_env(mod, scratch / ("from-main-fmt-" + slug), simple=True)
    rewrite_branch_md(env, "main", bad_md)
    writes = env["fake"].writes
    code, _, err = run(mod, ["--project", str(env["proj"]), "--from-main",
                             "--page", env["key"], "--yes"])
    assert code == 1
    assert expected_err in err
    assert env["fake"].writes == writes


def test_from_main_strips_yaml_front_matter_and_keeps_mid_file_divider(mod, scratch):
    env = build_env(mod, scratch / "from-main-frontmatter", simple=True)
    canonical_md = """---
title: "2. Define"
source_page_id: "pg1"
last_edited_time: "2026-12-07T03:04:00.000Z"
---

### Phase summary

- First point

---

- After divider
"""
    rewrite_branch_md(env, "main", canonical_md)
    code, out, err = run(mod, ["--project", str(env["proj"]), "--from-main",
                               "--page", env["key"], "--yes"])
    assert code == 0, err
    assert "Notion mirror verified" in out
    _, rendered = mod.fetch_page("tok", "pg1")
    assert [r["md"] for r in rendered] == [
        "### Phase summary",
        "- First point",
        "---",
        "- After divider",
    ]


def test_from_main_file_zero_config_autodetects_default_branch_and_frontmatter(mod, scratch, monkeypatch):
    base = scratch / "from-main-zero-cfg"
    base.mkdir(parents=True, exist_ok=True)
    origin = base / "origin.git"
    subprocess.run(["git", "init", "--bare", "-q", str(origin)], check=True)
    git(origin, "symbolic-ref", "HEAD", "refs/heads/heartbreak-recovery")

    proj = base / "proj"
    proj.mkdir()
    git(proj, "init", "-q", "-b", "heartbreak-recovery")
    git(proj, "config", "user.email", "test@example.invalid")
    git(proj, "config", "user.name", "Zero Config Test")
    (proj / "docs/product").mkdir(parents=True)
    (proj / "docs/product/2-define.md").write_text(
        '---\ntitle: "2. Define"\nsource_page_id: "pg_auto"\n---\n\n## Overview\n\n- From default branch\n'
    )
    (proj / "docs/product/2-3-hmw.md").write_text(
        '---\nnotion_page_id: "pg_alt"\n---\n\n### HMW\n\n- Alternate key\n'
    )
    git(proj, "add", "-A")
    git(proj, "commit", "-q", "-m", "initial canonical docs")
    git(proj, "remote", "add", "origin", str(origin))
    git(proj, "push", "-q", "-u", "origin", "heartbreak-recovery")
    assert not (proj / ".notion-update.json").exists()

    fake = FakeNotion()
    fake.add_page("pg_auto", copy.deepcopy(SIMPLE_BLOCKS))
    fake.add_page("pg_alt", copy.deepcopy(SIMPLE_BLOCKS))
    monkeypatch.setattr(mod, "http", fake.http)
    monkeypatch.setenv("HOME", str(base))
    monkeypatch.delenv("NOTION_UPDATE_TOKEN_FILE", raising=False)

    # Preview works with no .notion-update.json and no token file yet.
    code, out, err = run(mod, ["--project", str(proj), "--from-main",
                               "--file", "./docs/product/2-define.md", "--dry-run"])
    assert code == 0, err
    assert "origin/heartbreak-recovery:docs/product/2-define.md" in out
    assert "## Overview" in out
    assert fake.writes == 0

    # Live mirror uses default ~/ops/.notion-define-updater.token (mode 600) and source_page_id.
    ops = base / "ops"
    ops.mkdir()
    tok = ops / ".notion-define-updater.token"
    tok.write_text("test-token\n")
    os.chmod(tok, 0o600)

    code2, out2, err2 = run(mod, ["--project", str(proj), "--from-main",
                                  "--file", "docs/product/2-define.md", "--yes"])
    assert code2 == 0, err2
    assert "Notion mirror verified" in out2
    _, rendered = mod.fetch_page("tok", "pg_auto")
    assert [r["md"] for r in rendered] == ["## Overview", "- From default branch"]
    assert list((ops / "notion-backups").glob("docs-product-2-define.md-*.json"))

    # Also resolves notion_page_id and local refs/remotes/origin/HEAD.
    git(proj, "symbolic-ref", "refs/remotes/origin/HEAD", "refs/remotes/origin/heartbreak-recovery")
    code3, out3, err3 = run(mod, ["--project", str(proj), "--from-main",
                                  "--file", "docs/product/2-3-hmw.md", "--yes"])
    assert code3 == 0, err3
    assert "Notion mirror verified" in out3
    _, rendered_alt = mod.fetch_page("tok", "pg_alt")
    assert [r["md"] for r in rendered_alt] == ["### HMW", "- Alternate key"]


def test_from_main_file_refuses_missing_frontmatter_and_bad_flags(mod, scratch):
    env = build_env(mod, scratch / "from-main-file-errors", simple=True)
    os.unlink(env["proj"] / ".notion-update.json")
    code, _, err = run(mod, ["--project", str(env["proj"]), "--from-main",
                             "--file", env["md_path"], "--dry-run"])
    assert code == 1
    assert "no source_page_id or notion_page_id" in err
    assert env["fake"].writes == 0

    code2, _, err2 = run(mod, ["--project", str(env["proj"]),
                               "--file", env["md_path"], "--dry-run"])
    assert code2 == 1
    assert "--file is only supported with --from-main" in err2

    code3, _, err3 = run(mod, ["--project", str(env["proj"]), "--from-main",
                               "--page", env["key"], "--file", env["md_path"], "--dry-run"])
    assert code3 == 1
    assert "choose only one of --page or --file" in err3


def test_from_main_successful_mapping_replaces_content_keeps_page_metadata(mod, scratch):
    env = build_env(mod, scratch / "from-main-success", simple=False)
    canonical_md = """# Canonical title

**Bold** and *italic* and `code` with [Link](https://example.com).

- Parent
  - Child

- [x] Done task

> Quoted note

| Col A | Col B |
|---|---|
| v1 | v2 |

---
"""
    rewrite_branch_md(env, "main", canonical_md)
    old_meta = copy.deepcopy(env["fake"].pages["pg1"])
    before_head = git(env["proj"], "rev-parse", "HEAD")
    before_cfg = (env["proj"] / ".notion-update.json").read_text()

    code, out, err = run(mod, ["--project", str(env["proj"]), "--from-main",
                               "--page", env["key"], "--yes"])
    assert code == 0, err
    assert "Notion mirror verified" in out
    assert env["fake"].pages["pg1"]["id"] == old_meta["id"]
    assert env["fake"].pages["pg1"]["properties"] == old_meta["properties"]
    assert git(env["proj"], "rev-parse", "HEAD") == before_head
    assert (env["proj"] / ".notion-update.json").read_text() == before_cfg
    assert not (env["proj"] / "docs/define/update-history.json").exists()

    _, rendered = mod.fetch_page("tok", "pg1")
    assert [r["md"] for r in rendered] == [
        "# Canonical title",
        "**Bold** and *italic* and `code` with [Link](https://example.com).",
        "- Parent\n  - Child",
        "- [x] Done task",
        "> Quoted note",
        "| Col A | Col B |\n| v1 | v2 |",
        "---",
    ]


def test_from_main_write_failure_rolls_back_with_children(mod, scratch):
    env = build_env(mod, scratch / "from-main-rollback", simple=False)
    rewrite_branch_md(env, "main", "# Replacement\n\nNew body.\n")
    before_sig = page_signature(mod, env)
    # Fail right after deleting existing blocks and inserting the first replacement block.
    env["fake"].fail_at_write = env["fake"].writes + len(BASE_BLOCKS) + 1
    try:
        run(mod, ["--project", str(env["proj"]), "--from-main", "--page", env["key"], "--yes"])
    except RuntimeError as exc:
        assert "forced Notion write failure" in str(exc)
    else:
        raise AssertionError("expected RuntimeError on forced write failure")
    assert page_signature(mod, env) == before_sig


def test_rollback_recursively_strips_readonly_fields(mod, scratch, monkeypatch):
    fake = FakeNotion()
    pid = fake.add_page("pg_nested", [])
    monkeypatch.setattr(mod, "http", fake.http)
    nested = copy.deepcopy(BASE_BLOCKS[-1])
    nested.update({"id": "outer-id", "parent": {"type": "page_id", "page_id": pid},
                   "created_time": "now", "has_children": True})
    nested["children"][0].update({"id": "child-id", "parent": {"type": "block_id", "block_id": "outer-id"},
                                  "created_time": "now", "has_children": False})
    backup_path = scratch / "recursive-readonly-backup.json"
    backup_path.write_text(json.dumps([nested]))
    mod.rollback_notion({"_token": "tok"}, {"page_id": pid}, str(backup_path))
    restored = fake.render(fake.page_children[pid][0])
    assert restored["table"]["table_width"] == 2
    assert len(fake.children[restored["id"]]) == 2


def test_mirror_signature_covers_annotations_links_and_table_flags(mod):
    rich = {"type": "text", "text": {"content": "linked", "link": {"url": "https://e.test"}},
            "annotations": {"bold": True, "italic": True, "code": False,
                             "strikethrough": True, "underline": True, "color": "red"}}
    entry = {"block": {"type": "paragraph", "paragraph": {"rich_text": [rich]}}, "children": []}
    sig = mod.mirror_signature([entry])
    changed = copy.deepcopy(entry)
    changed["block"]["paragraph"]["rich_text"][0]["annotations"]["color"] = "blue"
    assert sig != mod.mirror_signature([changed])
    changed = copy.deepcopy(entry)
    changed["block"]["paragraph"]["rich_text"][0]["text"]["link"]["url"] = "https://other.test"
    assert sig != mod.mirror_signature([changed])
    table_a = {"block": {"type": "table", "table": {"table_width": 2,
                "has_column_header": True, "has_row_header": False}},
               "children": [table_row("a", "b")]}
    table_b = copy.deepcopy(table_a)
    table_b["block"]["table"]["has_row_header"] = True
    assert mod.mirror_signature([table_a]) != mod.mirror_signature([table_b])
    table_c = copy.deepcopy(table_a)
    table_c["children"][0]["table_row"]["cells"].pop()
    assert mod.mirror_signature([table_a]) != mod.mirror_signature([table_c])
    table_d = copy.deepcopy(table_a)
    table_d["block"]["table"]["table_width"] = 3
    assert mod.mirror_signature([table_a]) != mod.mirror_signature([table_d])


def test_mirror_rejects_unsupported_inline_serialization(mod):
    with pytest.raises(SystemExit):
        mod.validate_mirror_markdown(["A ~~strike~~ and <u>html</u>"])


# ------------------------------------------------------------------ 4. publish
def test_publish_applies_verifies_and_pushes(mod, scratch, monkeypatch):
    env = build_env(mod, scratch / "publish-ok")
    monkeypatch.setattr(mod, "call_subscription_writer",
                        lambda prompt: copy.deepcopy(update_plan(env["fake"])))
    before = env["fake"].writes
    code, out, err = run(mod, common_args(env, "--yes", "publish",
                                          draft_hash(env["proj"]), "apply"))
    assert code == 0, err
    assert env["fake"].writes > before
    assert "Notion write verified" in out

    rendered_text = " ".join(r["md"] for r in mod.fetch_page("tok", "pg1")[1])
    assert "Intro line on the draft." in rendered_text

    cfg = json.loads((env["proj"] / ".notion-update.json").read_text())
    page = cfg["pages"][0]
    assert page["baseline_last_edited"] == env["fake"].pages["pg1"]["last_edited_time"]
    hist = json.loads((env["proj"] / "docs/define/update-history.json").read_text())
    assert hist[-1]["page"] == env["key"]
    assert git(env["proj"], "rev-parse", "HEAD") == git(env["proj"], "rev-parse", "origin/main")
    assert "notion-update" in git(env["proj"], "log", "-1", "--pretty=%s")


# ------------------------------------------------------------------ 6. staleness
def test_stale_page_refused(mod, scratch, monkeypatch):
    env = build_env(mod, scratch / "stale")
    monkeypatch.setattr(mod, "call_subscription_writer",
                        lambda prompt: copy.deepcopy(update_plan(env["fake"])))
    env["fake"].pages["pg1"]["last_edited_time"] = "2099-01-01T00:00:00.000Z"
    writes = env["fake"].writes
    code, out, err = run(mod, common_args(env, "--yes", "publish",
                                          draft_hash(env["proj"]), "apply"))
    assert code == 1, err
    assert "changed in Notion" in err
    assert env["fake"].writes == writes


# ------------------------------------------------------------------ 7. rollback
def test_readback_failure_rolls_back_notion_and_git(mod, scratch, monkeypatch):
    env = build_env(mod, scratch / "rollback", simple=True)
    monkeypatch.setattr(mod, "call_subscription_writer",
                        lambda prompt: copy.deepcopy(update_plan(env["fake"])))
    before_sig = page_signature(mod, env)
    before_head = git(env["proj"], "rev-parse", "HEAD")
    snap = env["fake"].snapshot_page("pg1")
    env["fake"]._stale_snapshot = [env["fake"].render(i) for i in snap]
    env["fake"].stale_after_writes = env["fake"].writes + 1  # first apply write
    code, out, err = run(mod, common_args(env, "--yes", "publish",
                                          draft_hash(env["proj"]), "apply"))
    assert code == 1, err
    assert "read-back mismatch" in err
    assert page_signature(mod, env) == before_sig
    assert git(env["proj"], "rev-parse", "HEAD") == before_head
    assert git(env["proj"], "status", "--porcelain") == ""


# ------------------------------------------------------------------ 8. create
def test_create_builds_page_flat_then_children(mod, scratch, monkeypatch):
    env = build_env(mod, scratch / "create", mode="create")
    code, out, err = run(mod, common_args(env, "--yes", "create",
                                          draft_hash(env["proj"]), "build the page"))
    assert code == 0, err
    pid = env["fake"].created_pages[-1]
    assert env["fake"].pages[pid]["archived"] is False

    _, rendered = mod.fetch_page("tok", pid)
    types = [r["type"] for r in rendered]
    assert types[:4] == ["heading_1", "heading_2", "heading_3", "paragraph"]
    assert "table" in types and "bulleted_list_item" in types

    table = next(r for r in rendered if r["type"] == "table")
    assert len(mod.get_children("tok", table["id"])) == 3
    parent_bullet = next(r for r in rendered if r["type"] == "bulleted_list_item")
    assert len(mod.get_children("tok", parent_bullet["id"])) == 2

    cfg = json.loads((env["proj"] / ".notion-update.json").read_text())
    entry = cfg["pages"][0]
    assert entry["page_id"] == pid
    assert entry["baseline_last_edited"] == env["fake"].pages[pid]["last_edited_time"]
    assert entry["baseline_hash"]
    hist = json.loads((env["proj"] / "docs/define/update-history.json").read_text())
    assert hist[-1]["page_id"] == pid
    md = (env["proj"] / "docs/define/new.md").read_text()
    assert "NOTION_BASELINE page_id=%s" % pid in md
    assert git(env["proj"], "rev-parse", "HEAD") == git(env["proj"], "rev-parse", "origin/main")


def test_create_asks_go_and_dry_run_writes_nothing(mod, scratch, monkeypatch):
    env = build_env(mod, scratch / "create-go", mode="create")
    code, out, err = run(mod, common_args(env, "create",
                                          draft_hash(env["proj"]), "build"))
    assert code == 3, err
    assert "Ready to publish? Go?" in out
    assert env["fake"].created_pages == []
    code, out, err = run(mod, common_args(env, "--dry-run", "create",
                                          draft_hash(env["proj"]), "build"))
    assert code == 0, err
    assert "CREATE PREVIEW" in out
    assert env["fake"].created_pages == []


def test_create_archives_page_on_verify_failure(mod, scratch, monkeypatch):
    env = build_env(mod, scratch / "create-rollback", mode="create")
    before_head = git(env["proj"], "rev-parse", "HEAD")

    def boom(*a, **k):
        mod.die("forced read-back mismatch")

    monkeypatch.setattr(mod, "verify_create", boom)
    code, out, err = run(mod, common_args(env, "--yes", "create",
                                          draft_hash(env["proj"]), "build"))
    assert code == 1, err
    pid = env["fake"].created_pages[-1]
    assert env["fake"].pages[pid]["archived"] is True
    assert git(env["proj"], "rev-parse", "HEAD") == before_head
    entry = json.loads((env["proj"] / ".notion-update.json").read_text())["pages"][0]
    assert "page_id" not in entry


def test_create_refuses_unregistered_duplicate(mod, scratch, monkeypatch):
    env = build_env(mod, scratch / "create-dup", mode="create")
    fake = env["fake"]
    fake.page_children["parent1"].append(fake._new_block(
        {"object": "block", "type": "child_page",
         "child_page": {"title": "New Page"}}, "parent1"))
    before_head = git(env["proj"], "rev-parse", "HEAD")
    code, out, err = run(mod, common_args(env, "--yes", "create",
                                          draft_hash(env["proj"]), "build"))
    assert code == 1, err
    assert "already exists" in err
    assert fake.created_pages == []
    assert git(env["proj"], "rev-parse", "HEAD") == before_head


def test_create_patch_failure_archives_page(mod, scratch, monkeypatch):
    env = build_env(mod, scratch / "create-patch-fail", mode="create")
    before_head = git(env["proj"], "rev-parse", "HEAD")
    env["fake"].fail_at_write = 1  # POST succeeds, the first block PATCH fails
    with pytest.raises(RuntimeError):
        run(mod, common_args(env, "--yes", "create",
                             draft_hash(env["proj"]), "build"))
    pid = env["fake"].created_pages[-1]
    assert env["fake"].pages[pid]["archived"] is True
    assert git(env["proj"], "rev-parse", "HEAD") == before_head
    entry = json.loads((env["proj"] / ".notion-update.json").read_text())["pages"][0]
    assert "page_id" not in entry


def test_fenced_code_refused_for_create_and_update(mod, scratch, monkeypatch):
    env = build_env(mod, scratch / "fence-create", mode="create")
    rewrite_branch_md(env, "draft",
                      "# New Page\n\n```python\nprint('x')\n```\n")
    code, out, err = run(mod, common_args(env, "--yes", "create",
                                          draft_hash(env["proj"]), "build"))
    assert code == 1, err
    assert "fenced code" in err
    assert env["fake"].created_pages == []

    env2 = build_env(mod, scratch / "fence-update")
    rewrite_branch_md(env2, "draft",
                      SIMPLE_DRAFT_MD + "\n```sh\necho hi\n```\n")
    code, out, err = run(mod, common_args(env2, "--yes", "publish",
                                          draft_hash(env2["proj"]), "apply"))
    assert code == 1, err
    assert "fenced code" in err


# ------------------------------------------------------------------ 9. writer
def test_subscription_writer_uses_delegate_and_private_prompt_file(mod, monkeypatch):
    called = {}
    monkeypatch.setattr(mod.shutil, "which", lambda _name: "/fake/delegate")

    def fake_run(command, **kwargs):
        called["command"] = command
        prompt_path = command[2][1:]
        called["mode"] = os.stat(prompt_path).st_mode & 0o777
        called["prompt"] = open(prompt_path, encoding="utf-8").read()
        result_path = command[command.index("--out") + 1]
        with open(result_path, "w", encoding="utf-8") as stream:
            stream.write('{"ops": [], "confidence": "clear"}')

    monkeypatch.setattr(mod.subprocess, "run", fake_run)
    assert mod.call_subscription_writer("private page prompt") == {
        "ops": [], "confidence": "clear"}
    assert called["mode"] == 0o600
    assert called["prompt"] == "private page prompt"
    assert called["command"][1] == "codex"
    assert called["command"][0] == str(ENGINE.parent / "delegate")
    assert called["command"][called["command"].index("--fallback") + 1] == "claude agy"
    assert not os.path.exists(called["command"][called["command"].index("--out") + 1])


def test_subscription_writer_requires_json_object(mod, monkeypatch):
    monkeypatch.setattr(mod.shutil, "which", lambda _name: "/fake/delegate")

    def fake_run(command, **kwargs):
        with open(command[command.index("--out") + 1], "w", encoding="utf-8") as stream:
            stream.write('["not", "an", "object"]')

    monkeypatch.setattr(mod.subprocess, "run", fake_run)
    with pytest.raises(SystemExit):
        mod.call_subscription_writer("private page prompt")


# ------------------------------------------------------------------ 10. narrow batch-2 fixes
def test_md_inline_unclosed_link_does_not_crash(mod):
    runs = mod.md_inline("see [broken](https://example.com")
    assert "".join(r["text"]["content"] for r in runs) == "see [broken](https://example.com"


def test_missing_draft_branch_dies_cleanly(mod, scratch):
    env = build_env(mod, scratch / "missing-draft-upd", simple=True)
    code, _, err = run(mod, ["--project", str(env["proj"]), "--from-draft", "no-such-branch",
                             "--page", env["key"], "--yes", "publish", "deadbeef", "apply"])
    assert code == 1
    assert "draft branch no-such-branch not found" in err

    env2 = build_env(mod, scratch / "missing-draft-crt", mode="create")
    code2, _, err2 = run(mod, ["--project", str(env2["proj"]), "--from-draft", "no-such-branch",
                               "--page", env2["key"], "--yes", "create", "deadbeef", "build"])
    assert code2 == 1
    assert "draft branch no-such-branch not found" in err2


def test_verify_readback_delete_skips_presence_keeps_absence(mod, monkeypatch):
    fake = FakeNotion()
    monkeypatch.setattr(mod, "http", fake.http)
    pid = fake.add_page("pg1", copy.deepcopy(SIMPLE_BLOCKS))
    para_id = fake.page_children[pid][1]
    cfg, p = {"_token": "tok"}, {"page_id": pid}
    resolved = [{"kind": "delete", "old_ids": [para_id], "draft_txt": ["Old paragraph text."]}]

    with pytest.raises(SystemExit):
        mod.verify_readback(cfg, p, resolved, {})

    fake.handle("DELETE", "blocks/" + para_id, None)
    mod.verify_readback(cfg, p, resolved, {})


def test_rollback_notion_chunks_by_100(mod, scratch, monkeypatch):
    fake = FakeNotion()
    pid = fake.add_page("pg1", copy.deepcopy(SIMPLE_BLOCKS))
    chunk_sizes = []

    def spy_http(method, url, token=None, payload=None, headers=None):
        if method == "PATCH" and url.endswith("/blocks/%s/children" % pid):
            chunk_sizes.append(len(payload["children"]))
        return fake.http(method, url, token, payload, headers)

    monkeypatch.setattr(mod, "http", spy_http)
    backup_dir = scratch / "rb-chunks"
    backup_dir.mkdir(parents=True, exist_ok=True)
    backup_path = backup_dir / "backup.json"
    backup = [mod.md_to_block("Line %d" % i) for i in range(205)]
    backup_path.write_text(json.dumps(backup))

    mod.rollback_notion({"_token": "tok"}, {"page_id": pid}, str(backup_path))
    assert chunk_sizes == [100, 100, 5]
    assert len(fake.page_children[pid]) == 205


def test_apply_insert_after_and_cmd_update_rollback(mod, scratch, monkeypatch):
    env1 = build_env(mod, scratch / "apply-insert", simple=True)
    _, rendered = mod.fetch_page("tok", "pg1")
    para_id = rendered[1]["id"]
    plan = {"page": "2.3",
            "ops": [{"action": "insert_after", "after_block_id": para_id, "draft_lines": [3, 3]}],
            "changelog_entry": "2026-11-27 — Draft applied",
            "confidence": "clear", "notes": ""}
    calls = []
    monkeypatch.setattr(mod, "http", lambda *a, **k: calls.append(a))
    err_buf = io.StringIO()
    with pytest.raises(SystemExit) as exc, redirect_stderr(err_buf):
        mod.validate_and_resolve(plan, rendered, ["", "", "Inserted line"], token="tok")
    assert exc.value.code == 1
    assert "insert_after is not supported yet: Notion would nest the blocks inside the target; use replace instead" in err_buf.getvalue()
    assert calls == []

    monkeypatch.setattr(mod, "http", env1["fake"].http)
    monkeypatch.setattr(mod, "call_subscription_writer", lambda prompt: copy.deepcopy(plan))
    writes = env1["fake"].writes
    code, _, err = run(mod, common_args(env1, "--yes", "publish", draft_hash(env1["proj"]), "apply"))
    assert code == 1
    assert "insert_after is not supported yet: Notion would nest the blocks inside the target; use replace instead" in err
    assert env1["fake"].writes == writes

    env2 = build_env(mod, scratch / "apply-crash", simple=True)
    crash_plan = copy.deepcopy(update_plan(env2["fake"]))
    crash_plan["ops"].append({"action": "delete",
                              "old_block_ids": [env2["fake"].page_children["pg1"][2]]})
    monkeypatch.setattr(mod, "call_subscription_writer", lambda prompt: copy.deepcopy(crash_plan))
    before_sig = page_signature(mod, env2)
    env2["fake"].fail_at_write = env2["fake"].writes + 1
    with pytest.raises(RuntimeError, match="forced Notion write failure"):
        run(mod, common_args(env2, "--yes", "publish", draft_hash(env2["proj"]), "apply"))
    assert page_signature(mod, env2) == before_sig

    env3 = build_env(mod, scratch / "apply-rb-fail", simple=True)
    monkeypatch.setattr(mod, "call_subscription_writer",
                        lambda prompt: copy.deepcopy(update_plan(env3["fake"])))
    monkeypatch.setattr(mod, "apply_notion",
                        lambda *a, **k: (_ for _ in ()).throw(RuntimeError("apply boom")))
    monkeypatch.setattr(mod, "rollback_notion",
                        lambda *a, **k: (_ for _ in ()).throw(RuntimeError("rollback boom")))
    old_argv, old_cwd = sys.argv, os.getcwd()
    err_buf = io.StringIO()
    sys.argv = ["notion-update-page"] + common_args(
        env3, "--yes", "publish", draft_hash(env3["proj"]), "apply")
    try:
        with pytest.raises(RuntimeError, match="apply boom"):
            with redirect_stdout(io.StringIO()), redirect_stderr(err_buf):
                mod.main()
    finally:
        sys.argv, _ = old_argv, os.chdir(old_cwd)
    assert "WARNING: Notion rollback failed" in err_buf.getvalue()


def test_nontoggle_children_rendered_without_writer_duplication(mod):
    fake = FakeNotion()
    pid = fake.add_page("pg_kids", [
        {"type": "callout",
         "callout": {"rich_text": [{"type": "text", "text": {"content": "Note header"}}],
                     "icon": {"type": "emoji", "emoji": "💡"}},
         "children": [
             {"type": "bulleted_list_item",
              "bulleted_list_item": {"rich_text": [{"type": "text", "text": {"content": "Child item"}}]}},
         ]},
        {"type": "bulleted_list_item",
         "bulleted_list_item": {"rich_text": [{"type": "text", "text": {"content": "Top item"}}]},
         "children": [
             {"type": "paragraph",
              "paragraph": {"rich_text": [{"type": "text", "text": {"content": "Nested para"}}]}},
         ]},
    ])
    orig = mod.http
    mod.http = fake.http
    try:
        _, rendered = mod.fetch_page("tok", pid)
        assert rendered[0]["md"] == "> 💡 Note header\n  - Child item"
        assert rendered[1]["md"] == "- Top item\n  Nested para"
        ext = mod.fetch_page_ext("tok", rendered)
    finally:
        mod.http = orig
    assert [e["md"] for e in ext] == [
        "> 💡 Note header",
        "- Child item",
        "- Top item",
        "Nested para",
    ]
    assert ext[1]["parent"] == rendered[0]["id"]
    assert ext[3]["parent"] == rendered[1]["id"]


def fake_fetch(mod, fake, pid):
    orig = mod.http
    mod.http = fake.http
    try:
        return mod.fetch_page("tok", pid)
    finally:
        mod.http = orig


def test_render_preview_states_block_type_change_for_non_inplace_replace(mod):
    fake = FakeNotion()
    pid = fake.add_page("pg_prev", [
        {"type": "paragraph",
         "paragraph": {"rich_text": [{"type": "text", "text": {"content": "Old para"}}]}},
    ])
    old_id = fake.page_children[pid][0]
    _, rendered = fake_fetch(mod, fake, pid)
    plan = {"ops": [{"action": "replace", "old_block_ids": [old_id], "draft_lines": [1, 2]}],
            "changelog_entry": "2026-11-27 - Switched to bullets"}
    dr_lines = ["- Bullet one", "- Bullet two"]
    orig = mod.http
    mod.http = fake.http
    try:
        resolved = mod.validate_and_resolve(plan, rendered, dr_lines, "tok")
        buf = io.StringIO()
        with redirect_stdout(buf):
            mod.render_preview(plan, resolved, rendered, "tok")
    finally:
        mod.http = orig
    out = buf.getvalue()
    assert not resolved[0]["in_place"]
    assert "block type changes from paragraph to bulleted_list_item" in out


def test_table_row_bounds_on_append_and_verification(mod):
    fake = FakeNotion()
    rows = [{"type": "table_row",
             "table_row": {"cells": [[{"type": "text", "text": {"content": "r%d" % i}}]]}}
            for i in range(99)]
    pid = fake.add_page("pg_tbl", [
        {"type": "table",
         "table": {"table_width": 1, "has_column_header": True, "has_row_header": False},
         "children": rows},
    ])
    tid = fake.page_children[pid][0]
    cfg = {"_token": "tok"}
    p = {"page_id": pid}
    orig = mod.http
    mod.http = fake.http
    try:
        # 0-row append rejected
        with pytest.raises(SystemExit):
            mod.apply_notion(cfg, p, [{"kind": "table_row", "table_id": tid, "mode": "append",
                                       "row_index": 0, "rows": [], "draft_txt": []}], {})
        # >100-row batch rejected
        with pytest.raises(SystemExit):
            mod.apply_notion(cfg, p, [{"kind": "table_row", "table_id": tid, "mode": "append",
                                       "row_index": 0, "rows": [["x"]] * 101,
                                       "draft_txt": ["| x |"] * 101}], {})
        # pushing total rows past 100 succeeds (99 + 2 = 101)
        mod.apply_notion(cfg, p, [{"kind": "table_row", "table_id": tid, "mode": "append",
                                   "row_index": 0, "rows": [["r99"], ["r100"]],
                                   "draft_txt": ["| r99 |", "| r100 |"]}], {})
        assert len(fake.children[tid]) == 101
        # editing a row in a >100-row table succeeds through apply and verify_readback
        edit_op = [{"kind": "table_row", "table_id": tid, "mode": "edit",
                    "row_index": 5, "rows": [["r5-edited"]],
                    "draft_txt": ["| r5-edited |"]}]
        mod.apply_notion(cfg, p, edit_op, {})
        mod.verify_readback(cfg, p, edit_op, {})
        assert fake.blocks[fake.children[tid][5]]["block"]["table_row"]["cells"][0][0]["text"]["content"] == "r5-edited"
    finally:
        mod.http = orig


def test_fake_notion_rejects_readonly_plain_text_and_href():
    fake = FakeNotion()
    pid = fake.add_page("pg_ro", [
        {"type": "paragraph",
         "paragraph": {"rich_text": [{"type": "text", "text": {"content": "hi"}}]}},
    ])
    bid = fake.page_children[pid][0]
    with pytest.raises(RuntimeError, match="read-only"):
        fake.http("POST", "https://api.notion.com/v1/pages", payload={
            "properties": {},
            "children": [{"object": "block", "type": "paragraph",
                          "paragraph": {"rich_text": [{"type": "text", "text": {"content": "x"},
                                                       "plain_text": "x"}]}}],
        })
    with pytest.raises(RuntimeError, match="read-only"):
        fake.http("PATCH", "https://api.notion.com/v1/blocks/%s/children" % pid, payload={
            "children": [{"object": "block", "type": "paragraph",
                          "paragraph": {"rich_text": [{"type": "text", "text": {"content": "x"},
                                                       "href": "https://example.com"}]}}],
        })
    with pytest.raises(RuntimeError, match="read-only"):
        fake.http("PATCH", "https://api.notion.com/v1/blocks/%s" % bid, payload={
            "object": "block", "type": "paragraph",
            "paragraph": {"rich_text": [{"type": "text", "text": {"content": "y"},
                                         "plain_text": "y"}]},
        })


def test_from_main_changed_detects_mirrored_files_skips_unmapped_and_ignores_local(mod, scratch, monkeypatch):
    base = scratch / "from-main-changed"
    base.mkdir(parents=True, exist_ok=True)
    origin = base / "origin.git"
    subprocess.run(["git", "init", "--bare", "-q", str(origin)], check=True)
    git(origin, "symbolic-ref", "HEAD", "refs/heads/heartbreak-recovery")

    proj = base / "proj"
    proj.mkdir()
    git(proj, "init", "-q", "-b", "heartbreak-recovery")
    git(proj, "config", "user.email", "test@example.invalid")
    git(proj, "config", "user.name", "Changed Flag Test")
    (proj / "docs/product").mkdir(parents=True)
    (proj / "docs/notion-mirror-map.md").write_text("# Mirror Map\n\n- Initial\n")
    (proj / "docs/product/2-define.md").write_text(
        '---\ntitle: "2. Define"\nsource_page_id: "pg_chg1"\n---\n\n## Define v1\n'
    )
    (proj / "docs/product/2-3-hmw.md").write_text(
        '---\nnotion_page_id: "pg_chg2"\n---\n\n## HMW v1\n'
    )
    git(proj, "add", "-A")
    git(proj, "commit", "-q", "-m", "initial")
    git(proj, "remote", "add", "origin", str(origin))
    git(proj, "push", "-q", "-u", "origin", "heartbreak-recovery")

    # Second commit on origin touches two mirrored docs and two non-mirrored docs.
    (proj / "docs/product/2-define.md").write_text(
        '---\ntitle: "2. Define"\nsource_page_id: "pg_chg1"\n---\n\n## Define v2\n\n- Updated on origin\n'
    )
    (proj / "docs/product/2-3-hmw.md").write_text(
        '---\nnotion_page_id: "pg_chg2"\n---\n\n## HMW v2\n\n- Also updated\n'
    )
    (proj / "docs/notion-mirror-map.md").write_text("# Mirror Map\n\n- Updated\n")
    (proj / "docs/notes.md").write_text("# Unmapped Notes\n\n- No front matter\n")
    git(proj, "add", "-A")
    git(proj, "commit", "-q", "-m", "update product docs")
    git(proj, "push", "-q", "origin", "heartbreak-recovery")

    # Unpushed local commit and dirty worktree must be ignored.
    (proj / "docs/product/2-define.md").write_text(
        '---\ntitle: "2. Define"\nsource_page_id: "pg_chg1"\n---\n\n## Local unpushed\n'
    )
    git(proj, "add", "-A")
    git(proj, "commit", "-q", "-m", "local unpushed")
    (proj / "docs/product/2-define.md").write_text(
        '---\ntitle: "2. Define"\nsource_page_id: "pg_chg1"\n---\n\n## Local poison\n'
    )

    fake = FakeNotion()
    fake.add_page("pg_chg1", copy.deepcopy(SIMPLE_BLOCKS))
    fake.add_page("pg_chg2", copy.deepcopy(SIMPLE_BLOCKS))
    monkeypatch.setattr(mod, "http", fake.http)
    monkeypatch.setenv("HOME", str(base))
    monkeypatch.delenv("NOTION_UPDATE_TOKEN_FILE", raising=False)

    # Dry-run previews both mirrored docs, skips unmapped docs, and does not touch Notion.
    code, out, err = run(mod, ["--project", str(proj), "--from-main", "--changed", "--dry-run"])
    assert code == 0, err
    assert "origin/heartbreak-recovery:docs/product/2-define.md" in out
    assert "origin/heartbreak-recovery:docs/product/2-3-hmw.md" in out
    assert "Updated on origin" in out and "Also updated" in out
    assert "notion-mirror-map.md" not in out and "notes.md" not in out
    assert "Local unpushed" not in out and "Local poison" not in out
    assert fake.writes == 0

    # Without --yes or --dry-run, exits ASK_EXIT (3) with 0 writes.
    code_ask, out_ask, err_ask = run(mod, ["--project", str(proj), "--from-main", "--changed"])
    assert code_ask == 3, err_ask
    assert "Ready to mirror 2 page(s)? Re-run with --yes to write." in out_ask
    assert fake.writes == 0

    # --yes mirrors both pages to Notion.
    ops = base / "ops"
    ops.mkdir()
    tok = ops / ".notion-define-updater.token"
    tok.write_text("test-token\n")
    os.chmod(tok, 0o600)

    code_yes, out_yes, err_yes = run(mod, ["--project", str(proj), "--from-main", "--changed", "--yes"])
    assert code_yes == 0, err_yes
    assert "Mirrored 2 page(s) from origin/heartbreak-recovery." in out_yes
    assert [r["md"] for r in mod.fetch_page("tok", "pg_chg1")[1]] == ["## Define v2", "- Updated on origin"]
    assert [r["md"] for r in mod.fetch_page("tok", "pg_chg2")[1]] == ["## HMW v2", "- Also updated"]


def test_from_main_changed_since_empty_and_flag_errors(mod, scratch, monkeypatch):
    base = scratch / "from-main-changed-since"
    base.mkdir(parents=True, exist_ok=True)
    origin = base / "origin.git"
    subprocess.run(["git", "init", "--bare", "-q", str(origin)], check=True)

    proj = base / "proj"
    proj.mkdir()
    git(proj, "init", "-q", "-b", "main")
    git(proj, "config", "user.email", "test@example.invalid")
    git(proj, "config", "user.name", "Changed Since Test")
    (proj / "docs").mkdir(parents=True)
    (proj / "docs/a.md").write_text('---\nsource_page_id: "pg_a"\n---\n\n## A1\n')
    (proj / "docs/b.md").write_text('---\nsource_page_id: "pg_b"\n---\n\n## B1\n')
    git(proj, "add", "-A")
    git(proj, "commit", "-q", "-m", "c1")
    c1_sha = git(proj, "rev-parse", "HEAD")

    (proj / "docs/a.md").write_text('---\nsource_page_id: "pg_a"\n---\n\n## A2\n')
    git(proj, "add", "-A")
    git(proj, "commit", "-q", "-m", "c2")

    (proj / "docs/unmapped.md").write_text("# No page id\n")
    git(proj, "add", "-A")
    git(proj, "commit", "-q", "-m", "c3")
    git(proj, "remote", "add", "origin", str(origin))
    git(proj, "push", "-q", "-u", "origin", "main")

    fake = FakeNotion()
    fake.add_page("pg_a", copy.deepcopy(SIMPLE_BLOCKS))
    monkeypatch.setattr(mod, "http", fake.http)

    # Latest commit c3 only touched unmapped.md -> clean no-op.
    code0, out0, err0 = run(mod, ["--project", str(proj), "--from-main", "--changed", "--dry-run"])
    assert code0 == 0, err0
    assert "No changed mirrored Markdown files" in out0
    assert fake.writes == 0

    # --since c1 catches docs/a.md from c2.
    code1, out1, err1 = run(mod, ["--project", str(proj), "--from-main", "--changed", "--since", c1_sha, "--dry-run"])
    assert code1 == 0, err1
    assert "origin/main:docs/a.md" in out1 and "## A2" in out1
    assert "docs/b.md" not in out1

    # Flag validation errors.
    c_err1, _, e1 = run(mod, ["--project", str(proj), "--changed", "--dry-run"])
    assert c_err1 == 1 and "--changed is only supported with --from-main" in e1
    c_err2, _, e2 = run(mod, ["--project", str(proj), "--from-main", "--since", c1_sha, "--dry-run"])
    assert c_err2 == 1 and "--since is only supported with --changed" in e2
    c_err3, _, e3 = run(mod, ["--project", str(proj), "--from-main", "--changed", "--file", "docs/a.md", "--dry-run"])
    assert c_err3 == 1 and "choose only one of --page, --file, or --changed" in e3
    c_err4, _, e4 = run(mod, ["--project", str(proj), "--from-main", "--changed", "--since", "no-such-ref", "--dry-run"])
    assert c_err4 == 1 and "cannot resolve --since ref no-such-ref" in e4


def test_from_main_changed_skips_unmapped_fences_and_notion_rich_docs(mod, scratch, monkeypatch):
    base = scratch / "from-main-changed-rich"
    base.mkdir(parents=True, exist_ok=True)
    origin = base / "origin.git"
    subprocess.run(["git", "init", "--bare", "-q", str(origin)], check=True)

    proj = base / "proj"
    proj.mkdir()
    git(proj, "init", "-q", "-b", "main")
    git(proj, "config", "user.email", "test@example.invalid")
    git(proj, "config", "user.name", "Changed Rich Test")
    (proj / "docs").mkdir(parents=True)
    (proj / "docs/unmapped-diagram.md").write_text("# Unmapped\n\n<details>\n<summary>X</summary>\n</details>\n")
    (proj / "docs/clean.md").write_text('---\nsource_page_id: "pg_clean"\n---\n\n## Clean doc\n')
    (proj / "docs/rich.md").write_text(
        '---\nsource_page_id: "pg_rich"\n---\n\n## Rich doc\n\n<details>\n<summary>Toggle</summary>\n</details>\n'
    )
    git(proj, "add", "-A")
    git(proj, "commit", "-q", "-m", "initial")
    git(proj, "remote", "add", "origin", str(origin))
    git(proj, "push", "-q", "-u", "origin", "main")

    fake = FakeNotion()
    fake.add_page("pg_clean", copy.deepcopy(SIMPLE_BLOCKS))
    fake.add_page("pg_rich", copy.deepcopy(SIMPLE_BLOCKS))
    monkeypatch.setattr(mod, "http", fake.http)

    # Dry-run previews clean.md, reports rich.md as SKIPPED, and silently ignores unmapped-diagram.md.
    code, out, err = run(mod, ["--project", str(proj), "--from-main", "--changed", "--dry-run"])
    assert code == 0, err
    assert "SKIPPED docs/rich.md" in out and "mirror via Notion connector" in out
    assert "origin/main:docs/clean.md" in out and "## Clean doc" in out
    assert "unmapped-diagram.md" not in out
    assert fake.writes == 0

    # If ONLY Notion-rich mirrored files changed, exits 1 after reporting SKIPPED.
    (proj / "docs/rich.md").write_text(
        '---\nsource_page_id: "pg_rich"\n---\n\n## Rich v2\n\n<details>\n<summary>Updated</summary>\n</details>\n'
    )
    git(proj, "add", "-A")
    git(proj, "commit", "-q", "-m", "rich only")
    git(proj, "push", "-q", "origin", "main")
    code2, out2, err2 = run(mod, ["--project", str(proj), "--from-main", "--changed", "--dry-run"])
    assert code2 == 1
    assert "SKIPPED docs/rich.md" in out2
    assert "need Notion connector" in err2


def test_from_main_mirrors_mermaid_and_code_blocks(mod, scratch, monkeypatch):
    base = scratch / "from-main-mermaid"
    base.mkdir(parents=True, exist_ok=True)
    origin = base / "origin.git"
    subprocess.run(["git", "init", "--bare", "-q", str(origin)], check=True)

    proj = base / "proj"
    proj.mkdir()
    git(proj, "init", "-q", "-b", "main")
    git(proj, "config", "user.email", "test@example.invalid")
    git(proj, "config", "user.name", "Mermaid Test")
    (proj / "docs").mkdir(parents=True)
    (proj / "docs/flow.md").write_text(
        '---\nsource_page_id: "pg_flow"\n---\n\n## Flow\n\n'
        '```mermaid\ngraph TD\n  A[Start] --> B[End | Done]\n  %% # comment\n```\n\n'
        '```py\nprint("ok")\n```\n'
    )
    git(proj, "add", "-A")
    git(proj, "commit", "-q", "-m", "add flow")
    git(proj, "remote", "add", "origin", str(origin))
    git(proj, "push", "-q", "-u", "origin", "main")

    fake = FakeNotion()
    fake.add_page("pg_flow", copy.deepcopy(SIMPLE_BLOCKS))
    monkeypatch.setattr(mod, "http", fake.http)
    monkeypatch.setenv("HOME", str(base))
    monkeypatch.delenv("NOTION_UPDATE_TOKEN_FILE", raising=False)
    ops = base / "ops"
    ops.mkdir()
    tok = ops / ".notion-define-updater.token"
    tok.write_text("test-token\n")
    os.chmod(tok, 0o600)

    code, out, err = run(mod, ["--project", str(proj), "--from-main", "--changed", "--yes"])
    assert code == 0, err
    assert "Notion mirror verified" in out
    _, rendered = mod.fetch_page("tok", "pg_flow")
    assert rendered[0]["md"] == "## Flow"
    assert rendered[1]["type"] == "code" and rendered[1]["block"]["code"]["language"] == "mermaid"
    assert rendered[1]["md"] == "```mermaid\ngraph TD\n  A[Start] --> B[End | Done]\n  %% # comment\n```"
    assert rendered[2]["type"] == "code" and rendered[2]["block"]["code"]["language"] == "python"
