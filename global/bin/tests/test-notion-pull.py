#!/usr/bin/env python3
"""Offline tests for global/bin/notion-pull. A fake Notion in memory; no network, no real key.
Files go to ./.scratch/notion-pull-tests/ in this checkout."""
import importlib.machinery
import importlib.util
import json
import os
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[3]
TOOL = ROOT / "global/bin/notion-pull"
DELEGATE = ROOT / "global/bin/delegate"
HOME_ID = "11111111-1111-1111-1111-111111111111"


def load():
    loader = importlib.machinery.SourceFileLoader("notion_pull", str(TOOL))
    spec = importlib.util.spec_from_loader("notion_pull", loader)
    mod = importlib.util.module_from_spec(spec)
    loader.exec_module(mod)
    return mod


def rt(text, bold=False):
    return {"type": "text", "plain_text": text, "href": None,
            "annotations": {"bold": bold, "italic": False, "code": False, "strikethrough": False}}


def para(text, **kw):
    return {"id": "b-" + text[:10], "type": "paragraph", "has_children": False, "paragraph": {"rich_text": [rt(text, **kw)]}}


class Fake:
    """Pages: id -> {title, edited, blocks}; databases: id -> {title, rows:[page ids]}."""

    def __init__(self):
        self.pages, self.dbs, self.calls, self.hidden = {}, {}, [], set()

    def add_page(self, pid, title, blocks, edited="2026-12-01T00:00:00.000Z"):
        self.pages[pid] = {"title": title, "edited": edited, "blocks": blocks}

    def page_obj(self, pid):
        p = self.pages[pid]
        return {"object": "page", "id": pid, "url": "https://notion.so/" + pid.replace("-", ""),
                "last_edited_time": p["edited"], "archived": False,
                "properties": {"Name": {"type": "title", "title": [rt(p["title"])]},
                               **p.get("props", {})}}

    def http(self, method, url, token, payload=None):
        path = url.split("/v1/", 1)[1].split("?")[0]
        self.calls.append((method, path))
        parts = path.split("/")
        mod = load_mod()
        if parts[0] == "pages":
            if parts[1] in self.hidden or parts[1] not in self.pages:
                raise mod.NotionError(404, "Could not find page")
            return self.page_obj(parts[1])
        if parts[0] == "blocks":
            bid = parts[1]
            if bid in self.pages:
                return {"results": self.pages[bid]["blocks"], "has_more": False}
            raise mod.NotionError(404, "no block")
        if parts[0] == "databases" and method == "GET":
            d = self.dbs[parts[1]]
            return {"object": "database", "id": parts[1], "url": "u", "title": [rt(d["title"])],
                    "last_edited_time": "2026-12-01T00:00:00.000Z"}
        if parts[0] == "databases":
            return {"results": [self.page_obj(r) for r in self.dbs[parts[1]]["rows"]], "has_more": False}
        raise AssertionError(path)


_MOD = None


def load_mod():
    global _MOD
    if _MOD is None:
        _MOD = load()
    return _MOD


def child(kind, cid, title):
    t = "child_page" if kind == "page" else "child_database"
    return {"id": cid, "type": t, "has_children": True, t: {"title": title}}


@pytest.fixture()
def env(monkeypatch):
    mod = load_mod()
    base = ROOT / ".scratch" / "notion-pull-tests"
    shutil.rmtree(base, ignore_errors=True)
    base.mkdir(parents=True)
    tok = base / "token"
    tok.write_text("secret-test-key\n")
    tok.chmod(0o600)
    monkeypatch.setenv("NOTION_PULL_TOKEN_FILE", str(tok))
    monkeypatch.setenv("NOTION_COPY_DIR", str(base / "copy"))
    fake = Fake()
    fake.add_page(HOME_ID, "Heartbreak Recovery App", [para("Home intro"),
        child("page", "p-disc", "1. Discover"), child("page", "p-def", "2. Define")])
    fake.add_page("p-disc", "1. Discover", [para("Research synthesis"), child("db", "db-int", "User Interviews")])
    fake.add_page("p-def", "2. Define", [para("Problem statements", bold=True), child("page", "p-hmw", "Define 2.3: HMW")])
    fake.add_page("p-hmw", "Define 2.3: HMW", [para("How might we")])
    fake.add_page("r1", "P01 Ana", [para("quote from Ana")])
    fake.pages["r1"]["props"] = {"Age": {"type": "number", "number": 24}}
    fake.dbs["db-int"] = {"title": "User Interviews", "rows": ["r1"]}
    monkeypatch.setattr(mod, "http", fake.http)
    yield mod, fake, base / "copy" / "heartbreak-recovery"
    shutil.rmtree(base, ignore_errors=True)


def run(mod, *args):
    return mod.main(["heartbreak-recovery", "--root", HOME_ID, *args])


def test_first_copy_writes_tree_index_and_markers(env):
    mod, fake, dest = env
    assert run(mod) == 0
    home = (dest / "_home.md").read_text()
    assert home.startswith("<!-- notion-copy -->\n# Heartbreak Recovery App")
    assert "[1. Discover](./1-discover.md)" in home
    d = (dest / "1-discover.md").read_text()
    assert d.startswith("<!-- notion-copy: research -->")
    row = (dest / "1-discover" / "user-interviews" / "p01-ana.md").read_text()
    assert row.startswith("<!-- notion-copy: research -->") and "**Age:** 24" in row and "quote from Ana" in row
    hmw = (dest / "2-define" / "define-2-3-hmw.md").read_text()
    assert hmw.startswith("<!-- notion-copy -->\n") and "How might we" in hmw
    assert "**Problem statements**" in (dest / "2-define.md").read_text()
    idx = (dest / "INDEX.md").read_text()
    assert "1-discover/user-interviews/p01-ana.md" in idx
    assert "secret-test-key" not in "".join(p.read_text() for p in dest.rglob("*") if p.is_file())


def test_second_copy_reads_no_unchanged_page_content(env):
    mod, fake, dest = env
    run(mod)
    fake.calls.clear()
    run(mod)
    assert not [c for c in fake.calls if c[1].startswith("blocks/")]


def test_edited_page_is_rewritten_and_removed_page_is_deleted(env):
    mod, fake, dest = env
    run(mod)
    fake.pages["p-hmw"]["blocks"] = [para("New HMW text")]
    fake.pages["p-hmw"]["edited"] = "2026-12-02T00:00:00.000Z"
    run(mod)
    assert "New HMW text" in (dest / "2-define" / "define-2-3-hmw.md").read_text()
    fake.pages["p-def"]["blocks"] = [para("Problem statements")]
    fake.pages["p-def"]["edited"] = "2026-12-03T00:00:00.000Z"
    run(mod)
    assert not (dest / "2-define" / "define-2-3-hmw.md").exists()
    assert not (dest / "2-define").exists()


def test_page_the_key_cannot_see_is_listed_not_fatal(env):
    mod, fake, dest = env
    fake.hidden.add("p-hmw")
    assert run(mod) == 0
    assert "define-2-3-hmw.md: page not shared" in (dest / "INDEX.md").read_text()


def test_home_page_unreachable_stops(env):
    mod, fake, dest = env
    fake.hidden.add(HOME_ID)
    with pytest.raises(SystemExit):
        run(mod)


def test_token_file_must_be_private(env, monkeypatch):
    mod, fake, dest = env
    tok = Path(os.environ["NOTION_PULL_TOKEN_FILE"])
    tok.chmod(0o644)
    with pytest.raises(SystemExit):
        run(mod)


def test_delegate_keeps_research_copy_from_muse(env):
    mod, fake, dest = env
    run(mod)
    research = dest / "1-discover.md"
    env_vars = dict(os.environ, MUSE_APP_ENABLED="1", MUSE_USAGE_SCOPE="personal", MUSE_NO_THIRD_PARTY_DATA="1")
    r = subprocess.run(["bash", str(DELEGATE), "muse-app", "summarise", "--in", str(research),
                        "--out", str(dest.parent / "out.md")], capture_output=True, text=True, env=env_vars,
                       cwd=str(ROOT), timeout=60)
    assert r.returncode != 0
    assert "research from Notion" in r.stderr and "Muse is prohibited" in r.stderr
