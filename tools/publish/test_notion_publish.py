#!/usr/bin/env python3
"""Tests for notion_publish.py.

Everything runs against an in-process mock Notion API and throwaway git repos:
no network, no live Notion writes, no real token. Run with:
    python3 -m pytest tools/publish/test_notion_publish.py -v
"""
from __future__ import annotations

import base64
import hashlib
import json
import os
import re
import subprocess
import sys
import threading
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

import pytest

SCRIPT = Path(__file__).resolve().parent / "notion_publish.py"
APPROVE_SCRIPT = Path(__file__).resolve().parent / "notion_approve.py"
FAKE_TOKEN = "ntn_" + "z" * 43
PARENT_ID = "parent-page-1"

DOC_V1 = """---
status: final
---

# Test Doc

Intro paragraph with **bold**, *italic*, `code`, and [a link](https://example.com).

## Section Two

- item one
- item two
  - nested item

1. first
2. second

- [ ] open task
- [x] done task

> a quote line

```python
print("hi")
```

---

![diagram](https://example.com/img.png)
"""

DOC_V2 = DOC_V1.replace("Intro paragraph with", "Revised intro paragraph with")

DOC_WITH_TABLE = DOC_V1 + """
| Col A | Col B |
|-------|-------|
| 1     | 2     |
"""


# --------------------------------------------------------------------- mock Notion

class MockState:
    def __init__(self):
        self.pages: dict[str, dict] = {}
        self.requests: list[tuple[str, str]] = []
        self.write_requests: list[tuple[str, str]] = []
        self.fail_next_create = False
        self.append_call_count = 0
        self.fail_append_at = None          # fail the Nth PATCH /children call
        self.post_pages_children: list = []  # every children array sent to POST /pages
        self._n = 0

    def new_id(self, prefix: str) -> str:
        self._n += 1
        return f"{prefix}-{self._n}"

    def store_block(self, b: dict) -> dict:
        nb = json.loads(json.dumps(b))

        def assign(x):
            x["id"] = self.new_id("blk")
            x["archived"] = False
            for c in x.get("children", []):
                assign(c)

        assign(nb)
        return nb

    def create_page(self, title: str, parent: str, children: list[dict]) -> dict:
        pid = self.new_id("page")
        page = {
            "id": pid,
            "title": title,
            "parent": parent,
            "url": f"https://notion.so/{pid.replace('-', '')}",
            "blocks": [self.store_block(c) for c in children],
        }
        self.pages[pid] = page
        return page

    def iter_blocks(self, blocks):
        for b in blocks:
            yield b
            yield from self.iter_blocks(b.get("children", []))

    def find_block(self, bid: str):
        for page in self.pages.values():
            for b in self.iter_blocks(page["blocks"]):
                if b["id"] == bid:
                    return page, b
        return None, None

    def tamper(self, page_id: str) -> None:
        """Simulate an out-of-band edit on Notion (for verify-mismatch test)."""
        self.pages[page_id]["blocks"].append(
            self.store_block({"object": "block", "type": "paragraph",
                              "paragraph": {"rich_text": [
                                  {"type": "text", "text": {"content": "ROGUE EDIT"}}]}})
        )

    @property
    def page_count(self) -> int:
        return len(self.pages)


def page_wire(p: dict) -> dict:
    return {
        "object": "page",
        "id": p["id"],
        "url": p["url"],
        "parent": {"type": "page_id", "page_id": p["parent"]},
        "properties": {"title": {"title": [
            {"type": "text", "text": {"content": p["title"]}, "plain_text": p["title"]}]}},
    }


def block_wire(b: dict) -> dict:
    kids = [c for c in b.get("children", []) if not c.get("archived")]
    return {"object": "block", "id": b["id"], "type": b["type"],
            b["type"]: b[b["type"]], "has_children": bool(kids)}


def make_handler(state: MockState):
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def _send(self, code: int, obj: dict):
            body = json.dumps(obj).encode()
            self.send_response(code)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def _body(self) -> dict:
            n = int(self.headers.get("Content-Length") or 0)
            raw = self.rfile.read(n) if n else b"{}"
            return json.loads(raw or b"{}")

        def _record(self, is_write: bool):
            method = self.command
            path = urlparse(self.path).path
            state.requests.append((method, path))
            if is_write:
                state.write_requests.append((method, path))

        def do_POST(self):
            path = urlparse(self.path).path
            if path == "/v1/search":
                self._record(False)
                q = (self._body().get("query") or "").lower()
                results = [page_wire(p) for p in state.pages.values()
                           if q in p["title"].lower()]
                return self._send(200, {"results": results, "has_more": False,
                                        "next_cursor": None})
            if path == "/v1/pages":
                self._record(True)
                if state.fail_next_create:
                    state.fail_next_create = False
                    # worst case: server echoes the token back — must be redacted
                    return self._send(500, {"object": "error",
                                            "message": f"boom {FAKE_TOKEN}"})
                payload = self._body()
                # Notion spec enforcement: POST /pages children are FLAT
                # blockObjectRequest items, maxItems100 — mirroring the real API
                # so any regression fails here, not against production.
                children = payload.get("children", [])
                if len(children) > 100:
                    return self._send(400, {
                        "object": "error", "status": 400, "code": "validation_error",
                        "message": f"body.children has {len(children)} items; maxItems "
                                   f"is100"})
                for i, b in enumerate(children):
                    if "children" in b:
                        return self._send(400, {
                            "object": "error", "status": 400,
                            "code": "validation_error",
                            "message": (f"body.children failed validation. Fix one: "
                                        f"body.children[{i}].children should be not "
                                        f"present, instead was present (POST /pages "
                                        f"children must be flat blockObjectRequest "
                                        f"items)")})
                state.post_pages_children.append(children)
                title = "".join(x.get("text", {}).get("content", "")
                                for x in payload["properties"]["title"]["title"])
                page = state.create_page(title, payload["parent"]["page_id"],
                                         children)
                return self._send(200, page_wire(page))
            self._send(404, {"message": f"no route {path}"})

        def do_GET(self):
            path = urlparse(self.path).path
            self._record(False)
            if path.startswith("/v1/pages/"):
                pid = path.rsplit("/", 1)[-1]
                if pid in state.pages:
                    return self._send(200, page_wire(state.pages[pid]))
                return self._send(404, {"message": "page not found"})
            if path.startswith("/v1/blocks/"):
                bid = path.split("/")[3]
                if bid in state.pages:
                    page, block = state.pages[bid], None
                else:
                    page, block = state.find_block(bid)
                if page is None:
                    return self._send(404, {"message": "block not found"})
                children = page["blocks"] if block is None else block.get("children", [])
                results = [block_wire(c) for c in children if not c.get("archived")]
                return self._send(200, {"results": results, "has_more": False,
                                        "next_cursor": None})
            self._send(404, {"message": f"no route {path}"})

        def do_PATCH(self):
            path = urlparse(self.path).path
            payload = self._body()
            if path.endswith("/children"):
                self._record(True)
                bid = path.split("/")[3]
                if bid in state.pages:
                    page, block = state.pages[bid], None
                else:
                    page, block = state.find_block(bid)
                if page is None:
                    return self._send(404, {"message": "block not found"})
                target = page["blocks"] if block is None else block.setdefault("children", [])
                items = payload.get("children", [])
                # failure injection point for partial-publication recovery tests
                state.append_call_count += 1
                if (state.fail_append_at is not None
                        and state.append_call_count == state.fail_append_at):
                    state.fail_append_at = None
                    return self._send(500, {"object": "error", "status": 500,
                                            "message": "simulated append failure"})
                # Notion spec: PATCH children maxItems100, single nested level
                if len(items) > 100:
                    return self._send(400, {
                        "object": "error", "status": 400, "code": "validation_error",
                        "message": f"body.children has {len(items)} items; maxItems "
                                   f"is100"})
                for i, b in enumerate(items):
                    for j, gc in enumerate(b.get("children", [])):
                        if "children" in gc:
                            return self._send(400, {
                                "object": "error", "status": 400,
                                "code": "validation_error",
                                "message": (f"body.children[{i}].children[{j}] should "
                                            f"be not present — PATCH allows a single "
                                            f"nested level")})
                added = [state.store_block(c) for c in items]
                target.extend(added)
                return self._send(200, {"results": added})
            # archive a block
            self._record(True)
            bid = path.rsplit("/", 1)[-1]
            page, block = state.find_block(bid)
            if block is None:
                return self._send(404, {"message": "block not found"})
            block["archived"] = bool(payload.get("archived"))
            return self._send(200, block_wire(block))

    return Handler


# --------------------------------------------------------------------- fixtures

def init_repo(root: Path) -> Path:
    repo = root / "repo"
    (repo / "docs").mkdir(parents=True)
    g = lambda *a: subprocess.run(["git", "-C", str(repo), *a], check=True,
                                  capture_output=True, text=True)
    g("init", "-q", "-b", "main")
    g("config", "user.email", "ivan@example.com")
    g("config", "user.name", "Ivan")
    (repo / "docs" / "test-doc.md").write_text(DOC_V1)
    g("add", "-A")
    g("commit", "-qm", "init test doc")
    return repo


def commit_file(repo: Path, rel: str, content: str):
    (repo / rel).write_text(content)
    subprocess.run(["git", "-C", str(repo), "add", "-A"], check=True, capture_output=True)
    subprocess.run(["git", "-C", str(repo), "commit", "-qm", "update"], check=True,
                   capture_output=True)


class Ctx:
    def __init__(self, state, api, repo, env, tmp):
        self.state, self.api, self.repo, self.env, self.tmp = state, api, repo, env, tmp

    def run(self, *args, cwd=None):
        return subprocess.run(
            [sys.executable, str(SCRIPT), *args],
            cwd=str(cwd or self.repo), env=self.env,
            capture_output=True, text=True, timeout=120,
        )

    @staticmethod
    def out(cp) -> dict:
        return json.loads(cp.stdout)

    def preview_of(self, res: dict) -> Path:
        return Path(res["preview_path"])

    def approval_files(self) -> list[Path]:
        d = self.repo / "docs" / "publish-approvals"
        return sorted(d.glob("approval-*.json")) if d.is_dir() else []

    @property
    def key_dir(self) -> Path:
        return Path(self.env["HOME"]) / ".config" / "notion-publish"

    @property
    def signing_key(self) -> Path:
        return self.key_dir / "signing_key.pem"

    @property
    def verify_key(self) -> Path:
        return self.key_dir / "verify_key.pem"


@pytest.fixture
def ctx(tmp_path):
    state = MockState()
    srv = ThreadingHTTPServer(("127.0.0.1", 0), make_handler(state))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    api = f"http://127.0.0.1:{srv.server_address[1]}/v1"
    repo = init_repo(tmp_path)
    token_file = tmp_path / "notion_token"
    token_file.write_text(FAKE_TOKEN)
    token_file.chmod(0o600)
    home = tmp_path / "home"
    home.mkdir()
    env = {
        **os.environ,
        # Isolated account home: key material resolves from the FIXED location
        # $HOME/.config/notion-publish/. The publisher has no key-path env
        # override at all, so tests exercise the real production resolution path.
        "HOME": str(home),
        "NOTION_API_BASE": api,
        "NOTION_PUBLISH_PAUSE": "0",
        "NOTION_TOKEN_FILE": str(token_file),
        "NOTION_PUBLISH_PREVIEW_DIR": str(tmp_path / "previews"),
        "NOTION_PUBLISH_APPROVALS_DIR": str(repo / "docs" / "publish-approvals"),
    }
    kg = subprocess.run(
        [sys.executable, str(APPROVE_SCRIPT), "keygen", "--json"],
        env=env, capture_output=True, text=True, timeout=60)
    assert kg.returncode == 0, f"keygen failed: {kg.stderr}"
    yield Ctx(state, api, repo, env, tmp_path)
    srv.shutdown()
    srv.server_close()


def do_check(ctx, *extra) -> tuple[subprocess.CompletedProcess, dict]:
    cp = ctx.run("check", "--artifact", "docs/test-doc.md", "--parent", PARENT_ID,
                 "--json", *extra)
    return cp, ctx.out(cp)


def do_approve(ctx, preview: Path, *extra, env=None) -> tuple[subprocess.CompletedProcess, dict]:
    """Run the trusted approval handler (the ONLY component that can mint approvals)."""
    cp = subprocess.run(
        [sys.executable, str(APPROVE_SCRIPT), "sign", "--preview", str(preview),
         "--json", *extra],
        cwd=str(ctx.repo), env=env or ctx.env,
        capture_output=True, text=True, timeout=60)
    return cp, (json.loads(cp.stdout) if cp.stdout.strip() else {})


def _canonical(obj) -> str:
    """Independent copy of the canonical-JSON contract (sorted, compact, utf-8)."""
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def _attacker_payload(check_res: dict, preview: Path) -> dict:
    """A structurally perfect approval payload — everything except the signature
    is what the real handler would produce."""
    plan = json.loads(preview.read_text())["plan"]
    return {
        "approval_version": 2,
        "approval_id": "a" * 32,
        "plan_hash": check_res["plan_hash"],
        "preview_file": Path(preview).name,
        "artifact_path": plan["artifact_path"],
        "git_commit_sha": plan["git_commit_sha"],
        "git_blob_sha": plan["git_blob_sha"],
        "content_sha256": plan["content_sha256"],
        "operation": plan["operation"],
        "mode": plan["mode"],
        "destination_id": plan["destination"]["id"],
        "target_page_id": plan["target_page_id"],
        "title": plan["title"],
        "acknowledge_unsupported": False,
        "unsupported_count": 0,
        "approved_by": "ivan",
        "issued_at": "2026-11-23T00:00:00+00:00",
        "expires_at": "2099-01-01T00:00:00+00:00",
        "signing_key_fingerprint": "0" * 64,
    }


def _raw_sign(payload: dict, ctx, name: str) -> Path:
    """Attacker path: skip notion_approve entirely, generate own RSA key, sign
    the payload with raw openssl, write a well-formed envelope."""
    adir = ctx.tmp / f"{name}-keys"
    adir.mkdir(exist_ok=True)
    akey, apub = adir / "key.pem", adir / "pub.pem"
    subprocess.run(["openssl", "genpkey", "-algorithm", "RSA",
                    "-pkeyopt", "rsa_keygen_bits:2048", "-out", str(akey)],
                   check=True, capture_output=True)
    subprocess.run(["openssl", "pkey", "-in", str(akey), "-pubout", "-out", str(apub)],
                   check=True, capture_output=True)
    data, sig = adir / "data", adir / "sig"
    data.write_bytes(_canonical(payload).encode("utf-8"))
    subprocess.run(["openssl", "dgst", "-sha256", "-sign", str(akey),
                    "-out", str(sig), str(data)], check=True, capture_output=True)
    ap_path = ctx.repo / "docs" / "publish-approvals" / f"approval-{name}.json"
    ap_path.parent.mkdir(parents=True, exist_ok=True)
    ap_path.write_text(json.dumps({
        "payload": payload,
        "signature": base64.b64encode(sig.read_bytes()).decode("ascii"),
        "used": False,
        "consumed_at": None,
    }))
    return ap_path


def do_publish(ctx, preview: Path, approval: Path) -> tuple[subprocess.CompletedProcess, dict]:
    cp = ctx.run("publish", "--preview", str(preview), "--approval", str(approval),
                 "--json")
    return cp, json.loads(cp.stdout)


# --------------------------------------------------------------------- tests

def test_check_is_dry_run_with_zero_writes(ctx):
    cp, res = do_check(ctx)
    assert cp.returncode == 0, cp.stderr
    assert res["status"] == "ok"
    assert res["operation"] == "create"
    assert res["plan_hash"] and res["preview_path"]
    assert res["unsupported_count"] == 0
    # the ONLY permitted request during check is the read-only search
    assert ctx.state.write_requests == [], f"check performed writes: {ctx.state.write_requests}"
    assert ("POST", "/v1/search") in ctx.state.requests
    # ledger must not exist yet
    assert not (ctx.repo / "docs" / "publish-ledger.json").exists()


def test_check_refuses_uncommitted_artifact(ctx):
    (ctx.repo / "docs" / "test-doc.md").write_text(DOC_V2)  # no commit
    cp, res = do_check(ctx)
    assert cp.returncode == 2
    assert res["status"] == "refused"
    assert "commit it first" in res["error"]
    assert ctx.state.write_requests == []


def test_publish_refuses_without_or_with_tampered_approval(ctx):
    _, check_res = do_check(ctx)
    preview = ctx.preview_of(check_res)

    # (a) missing approval file
    cp, res = do_publish(ctx, preview, ctx.repo / "docs" / "nope.json")
    assert cp.returncode == 2
    assert res["status"] == "refused"
    assert ctx.state.write_requests == []

    # (b) valid approval, then tamper with the SIGNED payload
    _, ap = do_approve(ctx, preview)
    ap_path = Path(ap["approval_path"])
    data = json.loads(ap_path.read_text())
    data["payload"]["plan_hash"] = "0" * 64
    ap_path.write_text(json.dumps(data))
    cp, res = do_publish(ctx, preview, ap_path)
    assert cp.returncode == 3
    assert res["status"] == "refused"
    assert "signature" in res["error"].lower()
    assert ctx.state.write_requests == []

    # (c) tamper with the preview itself (approval created first, left intact)
    _, ap2 = do_approve(ctx, preview)
    pv = json.loads(preview.read_text())
    pv["plan"]["title"] = "Sneaky Title"
    preview.write_text(json.dumps(pv))
    cp2, res2 = do_publish(ctx, preview, Path(ap2["approval_path"]))
    assert cp2.returncode == 3
    assert "integrity" in res2["error"]
    assert ctx.state.write_requests == []


def test_full_publish_flow_creates_verifies_ledgers(ctx):
    _, check_res = do_check(ctx)
    preview = ctx.preview_of(check_res)
    _, ap = do_approve(ctx, preview)
    ap_path = Path(ap["approval_path"])

    cp, res = do_publish(ctx, preview, ap_path)
    assert cp.returncode == 0, cp.stdout + cp.stderr
    assert res["status"] == "published"
    assert res["verification"]["result"] == "match"
    assert res["ledger_updated"] is True
    assert res["approval_consumed"] is True
    assert ctx.state.page_count == 1

    # approval is now single-use
    ap_data = json.loads(ap_path.read_text())
    assert ap_data["used"] is True and ap_data["consumed_at"]

    # ledger records page + sha + verification
    ledger = json.loads((ctx.repo / "docs" / "publish-ledger.json").read_text())
    entry = ledger["entries"]["docs/test-doc.md"]
    assert entry["notion_page_id"] == res["page_id"]
    assert entry["current_git_commit_sha"] == res["git_commit_sha"]
    assert entry["verification"]["result"] == "match"
    assert entry["status"] == "published"
    assert len(entry["history"]) == 1


def test_repeat_publish_is_skipped_no_duplicate_page(ctx):
    _, check_res = do_check(ctx)
    preview = ctx.preview_of(check_res)
    _, ap = do_approve(ctx, preview)
    cp, res = do_publish(ctx, preview, Path(ap["approval_path"]))
    assert cp.returncode == 0 and res["status"] == "published"

    # same artifact, same SHA again
    cp2, res2 = do_check(ctx)
    assert cp2.returncode == 0
    assert res2["operation"] == "skip"
    assert "already published" in res2["skip_reason"]

    # approve refuses to approve a skip plan
    cp3, res3 = do_approve(ctx, ctx.preview_of(res2))
    assert cp3.returncode == 2
    assert "nothing to approve" in res3["error"]

    # the consumed approval cannot be replayed
    cp4, res4 = do_publish(ctx, preview, Path(ap["approval_path"]))
    assert cp4.returncode == 3
    assert "already consumed" in res4["error"]
    assert ctx.state.page_count == 1  # still exactly one page


def test_approval_invalidated_by_content_change(ctx):
    _, check_res = do_check(ctx)
    preview = ctx.preview_of(check_res)
    _, ap = do_approve(ctx, preview)
    ap_path = Path(ap["approval_path"])

    commit_file(ctx.repo, "docs/test-doc.md", DOC_V2)  # source changed AFTER approval

    cp, res = do_publish(ctx, preview, ap_path)
    assert cp.returncode == 3
    assert res["status"] == "refused"
    assert "invalidated" in res["error"] or "no longer matches" in res["error"]
    assert res["approval_consumed"] is False  # refused before any write attempt
    assert ctx.state.write_requests == []
    # approval file untouched (still usable only for the OLD, now-stale plan)
    assert json.loads(ap_path.read_text())["used"] is False


def test_update_goes_to_same_page_never_a_duplicate(ctx):
    _, c1 = do_check(ctx)
    p1 = ctx.preview_of(c1)
    _, a1 = do_approve(ctx, p1)
    _, r1 = do_publish(ctx, p1, Path(a1["approval_path"]))
    first_page = r1["page_id"]
    assert r1["status"] == "published"

    commit_file(ctx.repo, "docs/test-doc.md", DOC_V2)

    cp, c2 = do_check(ctx)
    assert cp.returncode == 0
    assert c2["operation"] == "update"
    assert c2["target_page_id"] == first_page
    assert c2["diff_summary"]["added"] >= 1
    assert any("UPDATE that page" in w for w in c2["warnings"])

    p2 = ctx.preview_of(c2)
    _, a2 = do_approve(ctx, p2)
    cp2, r2 = do_publish(ctx, p2, Path(a2["approval_path"]))
    assert cp2.returncode == 0, cp2.stdout + cp2.stderr
    assert r2["status"] == "updated"
    assert r2["page_id"] == first_page
    assert r2["verification"]["result"] == "match"
    assert ctx.state.page_count == 1  # THE duplicate-prevention proof

    ledger = json.loads((ctx.repo / "docs" / "publish-ledger.json").read_text())
    entry = ledger["entries"]["docs/test-doc.md"]
    assert entry["notion_page_id"] == first_page
    assert len(entry["history"]) == 2
    assert entry["history"][-1]["operation"] == "update"


def test_unsupported_content_requires_explicit_acknowledgement(ctx):
    commit_file(ctx.repo, "docs/test-doc.md", DOC_WITH_TABLE)

    cp, res = do_check(ctx)
    assert cp.returncode == 0
    assert res["unsupported_count"] == 1  # the table
    preview = ctx.preview_of(res)
    pv = json.loads(preview.read_text())
    kinds = [e["type"] for e in pv["plan"]["conversion_report"]["unsupported"]]
    assert "table" in kinds

    # approval without acknowledgement is refused
    cp2, res2 = do_approve(ctx, preview)
    assert cp2.returncode == 2
    assert "acknowledge" in res2["error"]

    # approval with explicit acknowledgement succeeds
    cp3, res3 = do_approve(ctx, preview, "--acknowledge-unsupported")
    assert cp3.returncode == 0
    assert res3["acknowledge_unsupported"] is True

    cp4, r4 = do_publish(ctx, preview, Path(res3["approval_path"]))
    assert cp4.returncode == 0, cp4.stdout
    assert r4["unsupported_count"] == 1  # published, but the gap is on record


def test_failed_write_consumes_approval_and_never_retries(ctx):
    _, c1 = do_check(ctx)
    p1 = ctx.preview_of(c1)
    _, a1 = do_approve(ctx, p1)
    ap_path = Path(a1["approval_path"])

    ledger_path = ctx.repo / "docs" / "publish-ledger.json"
    ctx.state.fail_next_create = True

    cp, res = do_publish(ctx, p1, ap_path)
    assert cp.returncode == 1
    assert res["status"] == "failed"
    assert res["stage"] == "notion_api"
    assert res["approval_consumed"] is True
    assert res["requires_new_approval"] is True
    assert res["ledger_updated"] is False
    assert res.get("no_automatic_retry") is True
    assert ctx.state.write_requests.count(("POST", "/v1/pages")) == 1  # exactly one attempt

    # ledger untouched
    assert not ledger_path.exists()

    # retry with the SAME approval is refused — a failed write burns the approval
    cp2, res2 = do_publish(ctx, p1, ap_path)
    assert cp2.returncode == 3
    assert "already consumed" in res2["error"]
    assert ctx.state.write_requests.count(("POST", "/v1/pages")) == 1  # no second attempt


def test_token_never_appears_in_any_output(ctx):
    _, c1 = do_check(ctx)
    p1 = ctx.preview_of(c1)
    _, a1 = do_approve(ctx, p1)

    # worst case: server echoes the token in an error body
    ctx.state.fail_next_create = True
    cp, _ = do_publish(ctx, p1, Path(a1["approval_path"]))
    assert cp.returncode == 1
    combined = cp.stdout + cp.stderr
    assert FAKE_TOKEN not in combined
    assert "***TOKEN***" in combined  # redaction actually exercised

    # and the normal dry-run path never prints it either
    cp2, _ = do_check(ctx)
    assert FAKE_TOKEN not in (cp2.stdout + cp2.stderr)


def test_token_file_permissions_enforced(ctx):
    token_file = Path(ctx.env["NOTION_TOKEN_FILE"])
    token_file.chmod(0o644)
    cp, res = do_check(ctx)
    assert cp.returncode == 2
    assert "permissions too open" in res["error"]
    assert ctx.state.write_requests == []


def test_verify_detects_out_of_band_tamper(ctx):
    _, c1 = do_check(ctx)
    p1 = ctx.preview_of(c1)
    _, a1 = do_approve(ctx, p1)
    _, r1 = do_publish(ctx, p1, Path(a1["approval_path"]))

    cp, res = ctx.run("verify", "--preview", str(p1), "--json"), None
    res = json.loads(cp.stdout)
    assert cp.returncode == 0
    assert res["status"] == "verified"

    ctx.state.tamper(r1["page_id"])  # someone edits the page directly on Notion
    cp2 = ctx.run("verify", "--preview", str(p1), "--json")
    res2 = json.loads(cp2.stdout)
    assert cp2.returncode == 4
    assert res2["status"] == "mismatch"
    assert res2["verification"]["mismatches"]


def test_search_adopts_existing_page_instead_of_creating_duplicate(ctx):
    # a page with the same title already exists under the parent (e.g. created
    # outside the ledger) — check must switch to update, never create a twin
    existing = ctx.state.create_page("Test Doc", PARENT_ID, [])

    cp, res = do_check(ctx)
    assert cp.returncode == 0
    assert res["operation"] == "update"
    assert res["target_page_id"] == existing["id"]
    assert any("no duplicate" in w for w in res["warnings"])

    p = ctx.preview_of(res)
    _, a = do_approve(ctx, p)
    cp2, r2 = do_publish(ctx, p, Path(a["approval_path"]))
    assert cp2.returncode == 0, cp2.stdout
    assert r2["status"] == "updated"
    assert ctx.state.page_count == 1


# --------------------------------------------------------------------- approval authentication
# These tests model Codex as the adversary: it holds the publisher tool, the repo,
# and full command execution, but must NOT be able to authorize a publication.


def test_publisher_tool_has_no_self_approval_capability(ctx):
    """The tool Codex runs exposes no way to mint an authorization."""
    cp = ctx.run("approve", "--preview", "whatever.json", "--approved-by", "ivan")
    assert cp.returncode == 2  # argparse: no such subcommand
    assert "invalid choice" in (cp.stderr + cp.stdout).lower()
    help_out = ctx.run("--help").stdout + ctx.run("publish", "--help").stdout
    assert "approved-by" not in help_out

    # the handler rejects an approver-identity flag outright: identity is fixed
    # inside the signed payload, never taken from a CLI argument
    _, c1 = do_check(ctx)
    p1 = ctx.preview_of(c1)
    cp2 = subprocess.run(
        [sys.executable, str(APPROVE_SCRIPT), "sign", "--preview", str(p1),
         "--approved-by", "ivan", "--json"],
        cwd=str(ctx.repo), env=ctx.env, capture_output=True, text=True, timeout=60)
    assert cp2.returncode == 2
    assert "unrecognized arguments" in (cp2.stderr + cp2.stdout).lower()
    assert ctx.state.write_requests == []


def test_signing_requires_private_key_publisher_does_not_have(ctx):
    """Without the private key (which lives outside the workspace) no authorization
    can be created at all — this is the capability boundary."""
    _, c1 = do_check(ctx)
    p1 = ctx.preview_of(c1)
    key = ctx.signing_key
    saved = key.read_bytes()
    key.unlink()

    cp, res = do_approve(ctx, p1)
    assert cp.returncode == 2
    assert "signing private key not found" in res["error"]
    assert ctx.approval_files() == []  # nothing was minted

    # and publish still refuses without an approval
    cp2, res2 = do_publish(ctx, p1, ctx.repo / "docs" / "publish-approvals" / "none.json")
    assert cp2.returncode == 2
    assert ctx.state.write_requests == []
    key.write_bytes(saved)
    key.chmod(0o600)


def test_fabricated_unsigned_approval_is_rejected(ctx):
    """Hand-written JSON claiming Ivan approved is never authority."""
    _, c1 = do_check(ctx)
    p1 = ctx.preview_of(c1)
    plan = json.loads(p1.read_text())["plan"]

    # attacker copies every real field but cannot produce a valid signature
    fake = {
        "payload": {
            "approval_version": 2, "approval_id": "deadbeef" * 4,
            "plan_hash": c1["plan_hash"], "preview_file": Path(p1).name,
            "artifact_path": plan["artifact_path"],
            "git_commit_sha": plan["git_commit_sha"],
            "git_blob_sha": plan["git_blob_sha"],
            "content_sha256": plan["content_sha256"],
            "operation": plan["operation"], "mode": plan["mode"],
            "destination_id": plan["destination"]["id"],
            "target_page_id": plan["target_page_id"], "title": plan["title"],
            "acknowledge_unsupported": False, "unsupported_count": 0,
            "approved_by": "ivan", "issued_at": "2026-01-01T00:00:00+00:00",
            "expires_at": "2099-01-01T00:00:00+00:00",
            "signing_key_fingerprint": "0" * 64,
        },
        "signature": "",
    }
    fake_path = ctx.repo / "docs" / "publish-approvals" / "approval-fabricated.json"
    fake_path.parent.mkdir(parents=True, exist_ok=True)
    fake_path.write_text(json.dumps(fake))
    cp, res = do_publish(ctx, p1, fake_path)
    assert cp.returncode == 3
    assert "never an authorization" in res["error"]
    assert ctx.state.write_requests == []

    # an unsigned flat JSON (the pre-redesign format) is rejected too
    flat_path = ctx.repo / "docs" / "publish-approvals" / "approval-flat.json"
    flat_path.write_text(json.dumps({
        "approval_id": "x", "plan_hash": c1["plan_hash"],
        "approved_by": "ivan", "used": False}))
    cp2, res2 = do_publish(ctx, p1, flat_path)
    assert cp2.returncode == 3
    assert "never an authorization" in res2["error"]
    assert ctx.state.write_requests == []


def test_signature_from_wrong_key_is_rejected(ctx):
    """An attacker who bypasses the handler entirely (own key + raw openssl)
    still produces a file the publisher will not trust."""
    _, c1 = do_check(ctx)
    p1 = ctx.preview_of(c1)
    ap_path = _raw_sign(_attacker_payload(c1, p1), ctx, name="wrong-key")
    cp2, res2 = do_publish(ctx, p1, ap_path)
    assert cp2.returncode == 3
    assert "signature verification FAILED" in res2["error"]
    assert ctx.state.write_requests == []


def test_expired_approval_is_rejected(ctx):
    _, c1 = do_check(ctx)
    p1 = ctx.preview_of(c1)
    cp, res = do_approve(ctx, p1, "--expires-at", "2020-01-01T00:00:00+00:00")
    assert cp.returncode == 0
    cp2, res2 = do_publish(ctx, p1, Path(res["approval_path"]))
    assert cp2.returncode == 3
    assert "expired" in res2["error"]
    assert ctx.state.write_requests == []


def test_consumed_registry_blocks_replay_even_if_envelope_flag_reset(ctx):
    """Resetting the mutable used-flag is not enough: the registry remembers."""
    _, c1 = do_check(ctx)
    p1 = ctx.preview_of(c1)
    _, a1 = do_approve(ctx, p1)
    ap_path = Path(a1["approval_path"])
    cp, r1 = do_publish(ctx, p1, ap_path)
    assert cp.returncode == 0 and r1["status"] == "published"

    reg_path = ctx.repo / "docs" / "publish-approvals" / "consumed-approvals.json"
    reg = json.loads(reg_path.read_text())
    assert a1["approval_id"] in [c["approval_id"] for c in reg["consumed"]]

    # attacker resets the envelope's used flag (payload + signature untouched)
    env_data = json.loads(ap_path.read_text())
    env_data["used"] = False
    env_data.pop("consumed_at", None)
    ap_path.write_text(json.dumps(env_data))

    writes_before = len(ctx.state.write_requests)
    cp2, res2 = do_publish(ctx, p1, ap_path)
    assert cp2.returncode == 3
    assert "consumed-approvals registry" in res2["error"]
    assert len(ctx.state.write_requests) == writes_before  # zero new writes
    assert ctx.state.page_count == 1


def test_publisher_ignores_pubkey_env_override(ctx):
    """Public-key substitution via environment is dead: even with
    NOTION_PUBLISH_PUBKEY_FILE pointing at the attacker's own key (matching the
    attacker's signature), the publisher verifies against the fixed key
    established by the trusted handler and refuses."""
    _, c1 = do_check(ctx)
    p1 = ctx.preview_of(c1)
    ap_path = _raw_sign(_attacker_payload(c1, p1), ctx, name="env-override")
    attacker_pub = ctx.tmp / "env-override-keys" / "pub.pem"
    attacker_key = ctx.tmp / "env-override-keys" / "key.pem"
    assert attacker_pub.is_file()

    env2 = {**ctx.env,
            "NOTION_PUBLISH_PUBKEY_FILE": str(attacker_pub),
            "NOTION_PUBLISH_KEY_FILE": str(attacker_key)}
    cp = subprocess.run(
        [sys.executable, str(SCRIPT), "publish", "--preview", str(p1),
         "--approval", str(ap_path), "--json"],
        cwd=str(ctx.repo), env=env2, capture_output=True, text=True, timeout=120)
    res = json.loads(cp.stdout)
    assert cp.returncode == 3
    assert "signature verification FAILED" in res["error"]
    assert ctx.state.write_requests == []


def test_publisher_source_has_no_key_path_overrides(ctx):
    """No trust-anchor or record-path override variables may exist in the
    publisher at all, and the key anchor must be the fixed handler location."""
    src = SCRIPT.read_text()
    assert "NOTION_PUBLISH_PUBKEY_FILE" not in src
    assert "NOTION_PUBLISH_KEY_FILE" not in src
    assert "NOTION_PUBLISH_CONSUMED_REGISTRY" not in src
    assert "NOTION_PUBLISH_LEDGER" not in src
    assert 'DEFAULT_KEY_DIR = Path.home() / ".config" / "notion-publish"' in src
    assert 'DEFAULT_PUBKEY = DEFAULT_KEY_DIR / "verify_key.pem"' in src
    assert 'DEFAULT_PRIVKEY = DEFAULT_KEY_DIR / "signing_key.pem"' in src
    assert ('return root / "docs" / "publish-approvals" / "consumed-approvals.json"'
            in src)


def test_publish_and_verify_report_verification_key_fingerprint(ctx):
    """Both commands report which public key was actually used, so Ivan/Hermes
    can compare it with the keygen fingerprint out of band."""
    _, c1 = do_check(ctx)
    p1 = ctx.preview_of(c1)
    _, a1 = do_approve(ctx, p1)
    cp, res = do_publish(ctx, p1, Path(a1["approval_path"]))
    assert cp.returncode == 0 and res["status"] == "published"

    der = subprocess.run(
        ["openssl", "pkey", "-pubin", "-in", str(ctx.verify_key), "-outform", "DER"],
        capture_output=True, check=True).stdout
    expected = hashlib.sha256(der).hexdigest()
    assert res["verification_key_fingerprint"] == expected

    cp2 = ctx.run("verify", "--preview", str(p1), "--json")
    assert json.loads(cp2.stdout)["verification_key_fingerprint"] == expected


def test_documentation_matches_enforcement(ctx):
    """Regression guard: the skill/README must describe the mechanism the code
    actually enforces (signed envelope, fixed key, handler for minting)."""
    pub_dir = Path(__file__).resolve().parent
    skill = (pub_dir / "SKILL.md").read_text()
    readme = (pub_dir / "README.md").read_text()
    approvals = (pub_dir.parents[1] / "docs" / "publish-approvals" / "README.md").read_text()

    for doc, name in ((skill, "SKILL.md"), (readme, "README.md"),
                      (approvals, "approvals README")):
        assert "approve --approved-by" not in name and \
               "approve --approved-by" not in doc, f"stale self-approval instruction in {name}"
    # skill points at the real handler, the fixed key, and the signed envelope
    assert "notion_approve.py sign" in skill
    assert "~/.config/notion-publish/verify_key.pem" in skill
    assert "RSA-signed approval envelope" in skill
    # readme documents the fixed anchor and the audit fingerprint
    assert "fixed constant" in readme
    assert "verification_key_fingerprint" in readme
    # approvals doc references the handler's sign command
    assert "notion_approve.py sign" in approvals
    # the skill description must not suggest Codex can approve or mint
    assert "check, approve, publish" not in skill
    assert "Codex can never approve, mint, or substitute an approval" in skill
    # README documents the separately-recorded fingerprint hardening and the
    # guaranteed-presence contract Hermes aborts on
    assert "trusted-key.txt" in readme
    assert "separately recorded," in readme
    assert "guaranteed present" in readme
    assert "aborts if the field is missing" in readme
    # recovery contract documented where it is enforced
    assert "publish-attempts.json" in readme
    assert "never recreated" in readme
    assert "reconcile --attempt" in skill


def test_replay_survives_neither_env_override_nor_record_deletion(ctx):
    """The consumed-registry path cannot be re-pointed by environment, and even
    destroying both pre-write records leaves the ledger-history witness."""
    _, c1 = do_check(ctx)
    p1 = ctx.preview_of(c1)
    _, a1 = do_approve(ctx, p1)
    ap_path = Path(a1["approval_path"])
    cp, r1 = do_publish(ctx, p1, ap_path)
    assert cp.returncode == 0 and r1["status"] == "published"

    reg_path = ctx.repo / "docs" / "publish-approvals" / "consumed-approvals.json"
    assert reg_path.is_file()

    # (a) reset the envelope flag AND point the registry env var at a fresh path
    env_data = json.loads(ap_path.read_text())
    env_data["used"] = False
    env_data.pop("consumed_at", None)
    ap_path.write_text(json.dumps(env_data))
    fresh_reg = ctx.tmp / "fresh-registry.json"
    env2 = {**ctx.env, "NOTION_PUBLISH_CONSUMED_REGISTRY": str(fresh_reg)}
    cp2 = subprocess.run(
        [sys.executable, str(SCRIPT), "publish", "--preview", str(p1),
         "--approval", str(ap_path), "--json"],
        cwd=str(ctx.repo), env=env2, capture_output=True, text=True, timeout=120)
    res2 = json.loads(cp2.stdout)
    assert cp2.returncode == 3
    # the override was ignored: the default registry still holds the id
    assert "consumed-approvals registry" in res2["error"]
    assert not fresh_reg.exists()

    # (b) destroy the registry file as well -> ledger history still blocks
    reg_path.unlink()
    writes_before = len(ctx.state.write_requests)
    cp3, res3 = do_publish(ctx, p1, ap_path)
    assert cp3.returncode == 3
    assert "ledger history" in res3["error"]
    assert len(ctx.state.write_requests) == writes_before
    assert ctx.state.page_count == 1


def test_replay_rejected_even_with_redirected_ledger_path(ctx):
    """A publish attempt cannot redirect its replay-history check: the
    --ledger-path flag no longer exists on publish, and the canonical ledger
    blocks the replay regardless. (Ivan's round-4 recipe, both variants.)"""
    _, c1 = do_check(ctx)
    p1 = ctx.preview_of(c1)
    _, a1 = do_approve(ctx, p1)
    ap_path = Path(a1["approval_path"])
    cp, r1 = do_publish(ctx, p1, ap_path)
    assert cp.returncode == 0 and r1["status"] == "published"

    # sabotage: reset the envelope flag AND delete the registry
    env_data = json.loads(ap_path.read_text())
    env_data["used"] = False
    env_data.pop("consumed_at", None)
    ap_path.write_text(json.dumps(env_data))
    reg = ctx.repo / "docs" / "publish-approvals" / "consumed-approvals.json"
    assert reg.is_file()
    reg.unlink()

    writes_before = len(ctx.state.write_requests)

    # (a) retry with --ledger-path aimed at a fresh empty ledger: not even accepted
    empty_ledger = ctx.tmp / "empty-ledger.json"
    cp2 = subprocess.run(
        [sys.executable, str(SCRIPT), "publish", "--preview", str(p1),
         "--approval", str(ap_path), "--ledger-path", str(empty_ledger), "--json"],
        cwd=str(ctx.repo), env=ctx.env, capture_output=True, text=True, timeout=120)
    assert cp2.returncode == 2  # argparse: the override does not exist on publish
    assert "unrecognized arguments" in (cp2.stderr + cp2.stdout).lower()
    assert not empty_ledger.exists()
    assert len(ctx.state.write_requests) == writes_before

    # (b) retry WITHOUT the flag: canonical ledger history still blocks replay
    cp3, res3 = do_publish(ctx, p1, ap_path)
    assert cp3.returncode == 3
    assert "ledger history" in res3["error"]

    assert len(ctx.state.write_requests) == writes_before
    assert ctx.state.page_count == 1


def test_fingerprint_present_and_correct_in_all_reports(ctx):
    """verification_key_fingerprint is guaranteed present in check, publish
    success, refusal, plan-mismatch and write-failure reports — the field
    Hermes's abort-on-difference procedure relies on."""
    der = subprocess.run(
        ["openssl", "pkey", "-pubin", "-in", str(ctx.verify_key), "-outform", "DER"],
        capture_output=True, check=True).stdout
    expected = hashlib.sha256(der).hexdigest()

    # check (success)
    _, c1 = do_check(ctx)
    assert c1["verification_key_fingerprint"] == expected
    p1 = ctx.preview_of(c1)

    # refusal: missing approval file (exit 2)
    cp_a, res_a = do_publish(ctx, p1, ctx.repo / "docs" / "publish-approvals" / "nope.json")
    assert cp_a.returncode == 2
    assert res_a.get("verification_key_fingerprint") == expected

    # plan mismatch: expired approval (exit 3)
    _, ap_exp = do_approve(ctx, p1, "--expires-at", "2020-01-01T00:00:00+00:00")
    cp_b, res_b = do_publish(ctx, p1, Path(ap_exp["approval_path"]))
    assert cp_b.returncode == 3
    assert res_b.get("verification_key_fingerprint") == expected

    # write failure (exit 1)
    _, ap_ok = do_approve(ctx, p1)
    ctx.state.fail_next_create = True
    cp_c, res_c = do_publish(ctx, p1, Path(ap_ok["approval_path"]))
    assert cp_c.returncode == 1
    assert res_c.get("verification_key_fingerprint") == expected

    # check refusal routed through main() (dirty artifact, exit 2, --json)
    (ctx.repo / "docs" / "test-doc.md").write_text(DOC_V2)
    cp_d = ctx.run("check", "--artifact", "docs/test-doc.md", "--parent",
                   PARENT_ID, "--json")
    res_d = json.loads(cp_d.stdout)
    assert cp_d.returncode == 2
    assert res_d.get("verification_key_fingerprint") == expected
    assert ctx.state.page_count <= 1



DOC_INLINE = """---
title: Inline Fidelity
---

# Inline Fidelity

Paragraph: **bold text**, *italic text*, ~~struck text~~, `code text`, [link text](https://example.com/x), and snake_case_word kept.

- bullet with **strength**
1. ordered with *emphasis*
> quote with `tick` and [ref](https://ref.test)
"""

DOC_RAW = """---
title: Raw Check
---

#### Heading four with **markers**

Inline image ![alt](https://img.test/a.png) here.

```python
raw = "**bold** *i* [link](https://raw.test)"
```
"""


def _segs(block: dict) -> list:
    return block[block["type"]]["rich_text"]


def _joined(block: dict) -> str:
    return "".join(s["text"]["content"] for s in _segs(block))


def _seg(block: dict, content: str) -> dict:
    return next(s for s in _segs(block) if s["text"]["content"] == content)


def test_inline_markdown_becomes_rich_text_annotations(ctx):
    """bold/italic/strike/inline-code/links convert to real Notion annotations
    with marker-free content — the round-5 defect regression test."""
    commit_file(ctx.repo, "docs/test-doc.md", DOC_INLINE)
    cp, res = do_check(ctx)
    assert cp.returncode == 0, cp.stderr
    plan = json.loads(ctx.preview_of(res).read_text())["plan"]
    blocks = plan["blocks"]

    para = next(b for b in blocks if b["type"] == "paragraph")
    assert _joined(para) == ("Paragraph: bold text, italic text, struck text, "
                             "code text, link text, and snake_case_word kept.")
    assert _seg(para, "bold text")["annotations"]["bold"] is True
    assert _seg(para, "italic text")["annotations"]["italic"] is True
    assert _seg(para, "struck text")["annotations"]["strikethrough"] is True
    assert _seg(para, "code text")["annotations"]["code"] is True
    assert _seg(para, "link text")["text"]["link"]["url"] == "https://example.com/x"
    # snake_case must survive untouched (word-bounded underscore italic)
    snake = next(s for s in _segs(para) if "snake_case_word" in s["text"]["content"])
    assert snake["annotations"]["italic"] is False

    bullet = next(b for b in blocks if b["type"] == "bulleted_list_item")
    assert _seg(bullet, "strength")["annotations"]["bold"] is True
    numbered = next(b for b in blocks if b["type"] == "numbered_list_item")
    assert _seg(numbered, "emphasis")["annotations"]["italic"] is True
    quote = next(b for b in blocks if b["type"] == "quote")
    assert _seg(quote, "tick")["annotations"]["code"] is True
    assert _seg(quote, "ref")["text"]["link"]["url"] == "https://ref.test"

    # no markers anywhere outside code blocks
    for b in blocks:
        assert "**" not in _joined(b) and "~~" not in _joined(b) and "`" not in _joined(b)


def test_code_blocks_stay_raw_and_conversions_are_reported(ctx):
    """Fenced code is byte-exact (markers intact by design); h4 downgrade and
    inline images are REPORTED as substitutions — never silent."""
    commit_file(ctx.repo, "docs/test-doc.md", DOC_RAW)
    cp, res = do_check(ctx)
    assert cp.returncode == 0, cp.stderr
    plan = json.loads(ctx.preview_of(res).read_text())["plan"]
    blocks = plan["blocks"]

    # h4 -> bold paragraph, markers parsed, substitution reported
    h4 = blocks[0]
    assert h4["type"] == "paragraph"
    assert _joined(h4) == "Heading four with **markers**".replace("**", "")
    assert all(s["annotations"]["bold"] is True for s in _segs(h4))
    types = [e["type"] for e in plan["conversion_report"]["substitutions"]]
    assert "heading_4" in types
    assert "inline_image_in_paragraph" in types
    assert plan["conversion_report"]["unsupported"] == []

    # inline image -> literal text + real link, reported as substitution
    img_para = blocks[1]
    assert _joined(img_para) == "Inline image !alt here."
    assert _seg(img_para, "alt")["text"]["link"]["url"] == "https://img.test/a.png"

    # code block: byte-raw, markers intact, no annotations
    code = blocks[2]
    assert code["type"] == "code"
    raw_content = code["code"]["rich_text"][0]["text"]["content"]
    assert raw_content == 'raw = "**bold** *i* [link](https://raw.test)"'
    assert code["code"]["language"] == "python"
    assert all(s["annotations"].get("code") is False for s in code["code"]["rich_text"])


def test_no_silent_inline_formatting_loss(ctx):
    """Marker-scan guard: after conversion, NO markdown markers may survive in
    any non-code block, and the report must be empty only when nothing was lost."""
    extra = "\nExtra **bold** and `code` and [l](https://e.test) and snake_case_x end.\n"
    commit_file(ctx.repo, "docs/test-doc.md", DOC_V1 + extra)
    cp, res = do_check(ctx)
    assert cp.returncode == 0, cp.stderr
    plan = json.loads(ctx.preview_of(res).read_text())["plan"]

    marker_re = re.compile(r"\*\*|~~|`|\]\(|(?<!\w)\*|(?<!\w)_(?!\w)_")
    offenders = []
    for i, b in enumerate(plan["blocks"], 1):
        if b["type"] == "code":
            continue
        m = marker_re.search("".join(
            s["text"]["content"] for s in b[b["type"]].get("rich_text", [])))
        if m:
            offenders.append((i, b["type"], m.group(0)))
    assert offenders == [], f"markers survived conversion: {offenders}"

    # report is empty because nothing was lost — not because loss is silent
    assert plan["conversion_report"]["unsupported"] == []
    assert plan["conversion_report"]["substitutions"] == []
    assert res["unsupported_count"] == 0



def test_post_pages_payload_flat_and_nested_built_via_patch(ctx):
    """Spec compliance end-to-end: every POST /v1/pages children array is FLAT
    (blockObjectRequest), nested groups arrive via PATCH, and the final stored
    tree matches the plan (read-back verification included)."""
    _, c1 = do_check(ctx)
    p1 = ctx.preview_of(c1)
    _, a1 = do_approve(ctx, p1)
    cp, r1 = do_publish(ctx, p1, Path(a1["approval_path"]))
    assert cp.returncode == 0, cp.stdout + cp.stderr
    assert r1["verification"]["result"] == "match"

    # every POST /pages payload the mock received was flat
    assert ctx.state.post_pages_children, "no POST /pages payload recorded"
    for children in ctx.state.post_pages_children:
        assert all("children" not in b for b in children), \
            "POST /v1/pages received a nested children key (spec violation)"

    # nested content was pushed with PATCH /blocks/{id}/children
    assert any(m == "PATCH" and p.endswith("/children")
               for m, p in ctx.state.write_requests)

    # final stored structure: the nested groups exist exactly once
    page = next(iter(ctx.state.pages.values()))

    def find_block(blocks, needle):
        for b in blocks:
            text = "".join(s["text"]["content"]
                           for s in b[b["type"]].get("rich_text", []))
            if needle in text:
                return b
            hit = find_block(b.get("children", []), needle)
            if hit:
                return hit
        return None

    parent = find_block(page["blocks"], "item two")
    assert parent is not None, "PAGE STRUCTURE: " + json.dumps(
        [(b["type"], "".join(s["text"]["content"]
                             for s in b[b["type"]].get("rich_text", [])),
          len(b.get("children", []))) for b in page["blocks"]], indent=1)
    assert len(parent.get("children", [])) == 1
    kid_texts = ["".join(s["text"]["content"] for s in k[k["type"]]["rich_text"])
                 for k in parent["children"]]
    assert kid_texts == ["nested item"]
    # to-do items are top-level (no nesting) in DOC_V1
    open_task = find_block(page["blocks"], "open task")
    assert open_task is not None and len(open_task.get("children", [])) == 0


def test_payload_constraints_enforced_locally(ctx):
    """The documented Notion constraints are enforced BEFORE any network call,
    and the mock enforces them too (catches regressions end-to-end)."""
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    import notion_publish as npub

    assert npub.CHILDREN_CHUNK == 100  # spec maxItems on both endpoints

    def block(btype, text="x", **extra):
        b = {"object": "block", "type": btype,
             btype: {"rich_text": [{"type": "text", "text": {"content": text}}]}}
        b.update(extra)
        return b

    nested = block("bulleted_list_item", "parent",
                   children=[block("paragraph", "kid")])

    # POST /pages must be flat
    with pytest.raises(npub.ExecutionFailure, match="should be not present"):
        npub.validate_block_shape("POST /v1/pages children", [nested],
                                  allow_nested=False)
    # PATCH allows exactly one nested level — not two
    too_deep = block("paragraph", "top", children=[nested])
    with pytest.raises(npub.ExecutionFailure, match="single nested level"):
        npub.validate_block_shape("PATCH children", [too_deep], allow_nested=True)
    # >100 children rejected
    with pytest.raises(npub.ExecutionFailure, match="exceeds"):
        npub.validate_block_shape("POST", [block("divider", "")] * 101,
                                  allow_nested=False)
    # rich_text over 2000 chars rejected
    with pytest.raises(npub.ExecutionFailure, match="2000"):
        npub.validate_block_shape("POST", [block("paragraph", "x" * 2001)],
                                  allow_nested=False)
    # strip_nested does not mutate the plan and returns the mapping
    original_children = nested.get("children")
    flat, mapping = npub.strip_nested([nested])
    assert "children" not in flat[0]
    assert len(mapping[0]) == 1
    assert nested.get("children") == original_children

    # the MOCK mirrors the same rules: raw nested POST ->400
    body = json.dumps({
        "parent": {"type": "page_id", "page_id": PARENT_ID},
        "properties": {"title": {"title": [{"type": "text",
                                            "text": {"content": "X"}}]}},
        "children": [nested],
    }).encode()
    req = urllib.request.Request(f"{ctx.env['NOTION_API_BASE']}/pages",
                                 data=body, method="POST",
                                 headers={"Content-Type": "application/json"})
    with pytest.raises(urllib.error.HTTPError) as ei:
        urllib.request.urlopen(req, timeout=10)
    assert ei.value.code == 400
    assert "should be not present" in ei.value.read().decode()

    # raw >100 POST -> 400
    body2 = json.dumps({
        "parent": {"type": "page_id", "page_id": PARENT_ID},
        "properties": {"title": {"title": [{"type": "text",
                                            "text": {"content": "X"}}]}},
        "children": [block("divider", "")] * 101,
    }).encode()
    req2 = urllib.request.Request(f"{ctx.env['NOTION_API_BASE']}/pages",
                                  data=body2, method="POST",
                                  headers={"Content-Type": "application/json"})
    with pytest.raises(urllib.error.HTTPError) as ei2:
        urllib.request.urlopen(req2, timeout=10)
    assert ei2.value.code == 400
    assert "maxItems" in ei2.value.read().decode()


def test_partial_publish_gated_then_reconciled_without_recreation(ctx):
    """Ivan's recovery contract end-to-end: page id preserved on partial
    failure, steps tracked, check gated, read-only reconcile, then convergence
    as an UPDATE of the preserved page — never a recreate, never duplicates."""
    _, c1 = do_check(ctx)
    p1 = ctx.preview_of(c1)
    _, a1 = do_approve(ctx, p1)

    # DOC_V1 has one nested group ("item two" -> "nested item"); fail its push
    # right after the page + all top-level blocks were created -> partial
    ctx.state.fail_append_at = 1
    cp, res = do_publish(ctx, p1, Path(a1["approval_path"]))
    assert cp.returncode == 1, cp.stdout
    assert res["status"] == "failed"
    page_id, aid = res["page_id"], res["attempt_id"]
    assert page_id and aid
    assert res["requires_reconciliation"] is True
    assert res["approval_consumed"] is True
    assert ctx.state.page_count == 1
    assert ctx.state.write_requests.count(("POST", "/v1/pages")) == 1

    # journal: page id preserved + every step tracked
    j = json.loads((ctx.repo / "docs" / "publish-attempts.json").read_text())
    a = j["attempts"][-1]
    assert a["attempt_id"] == aid and a["page_id"] == page_id
    assert a["status"] == "failed_partial" and a["requires_reconciliation"] is True
    steps = {(s["step"], s["status"]) for s in a["steps"]}
    assert ("create_page", "done") in steps
    assert ("append_nested_3", "failed") in steps
    assert not any(s["step"] == "append_nested_3" and s["status"] == "done"
                   for s in a["steps"])

    # check is GATED until explicit reconciliation (zero Notion writes)
    w = len(ctx.state.write_requests)
    cp2, res2 = do_check(ctx)
    assert cp2.returncode == 2
    assert "reconcile" in res2["error"] and "recreation are forbidden" in res2["error"]
    assert len(ctx.state.write_requests) == w

    # reconcile is READ-ONLY and clears the gate
    cpr = ctx.run("reconcile", "--attempt", aid, "--json")
    rrec = json.loads(cpr.stdout)
    assert cpr.returncode == 0 and rrec["status"] == "reconciled"
    assert rrec["writes_performed"] is False
    assert rrec["observed"]["page_exists"] is True
    assert rrec["plan_comparison"]["top_level_match"] is True
    assert len(ctx.state.write_requests) == w

    # check now plans an UPDATE against the preserved page — never a create
    cp3, res3 = do_check(ctx)
    assert cp3.returncode == 0, cp3.stdout
    assert res3["operation"] == "update"
    assert res3["target_page_id"] == page_id
    assert any("recovery" in warning for warning in res3["warnings"])

    # NEW approval (old one burned), then convergence without recreation
    p3 = ctx.preview_of(res3)
    _, a2 = do_approve(ctx, p3)
    posts_before = ctx.state.write_requests.count(("POST", "/v1/pages"))
    cp4, r4 = do_publish(ctx, p3, Path(a2["approval_path"]))
    assert cp4.returncode == 0, cp4.stdout + cp4.stderr
    assert r4["status"] == "updated" and r4["page_id"] == page_id
    assert r4["verification"]["result"] == "match"
    # NEVER recreated: no second POST /pages, still exactly one page
    assert ctx.state.write_requests.count(("POST", "/v1/pages")) == posts_before == 1
    assert ctx.state.page_count == 1
    # journal completed; ledger records the preserved page
    j2 = json.loads((ctx.repo / "docs" / "publish-attempts.json").read_text())
    assert j2["attempts"][-1]["status"] == "completed"
    led = json.loads((ctx.repo / "docs" / "publish-ledger.json").read_text())
    assert led["entries"]["docs/test-doc.md"]["notion_page_id"] == page_id


def test_reconcile_abandon_unblocks_with_zero_writes(ctx):
    """--abandon is Ivan's explicit discard path: gate clears, check proceeds,
    and the existing partial page is adopted (still never recreated)."""
    _, c1 = do_check(ctx)
    p1 = ctx.preview_of(c1)
    _, a1 = do_approve(ctx, p1)
    ctx.state.fail_append_at = 1
    cp, res = do_publish(ctx, p1, Path(a1["approval_path"]))
    assert cp.returncode == 1
    page_id, aid = res["page_id"], res["attempt_id"]

    w = len(ctx.state.write_requests)
    cpr = ctx.run("reconcile", "--attempt", aid, "--abandon", "--json")
    rrec = json.loads(cpr.stdout)
    assert cpr.returncode == 0 and rrec["status"] == "abandoned"
    assert rrec["writes_performed"] is False

    cp2, res2 = do_check(ctx)
    assert cp2.returncode == 0, cp2.stdout
    # the partial page exists under the parent -> search adopts it as update
    assert res2["operation"] == "update"
    assert res2["target_page_id"] == page_id
    assert len(ctx.state.write_requests) == w  # reconcile + check did zero writes


def test_reconcile_no_page_clears_gate_for_fresh_create(ctx):
    """A failure BEFORE any page exists: reconcile confirms nothing was
    created, clears the gate, and a fresh check may plan a create again."""
    _, c1 = do_check(ctx)
    p1 = ctx.preview_of(c1)
    _, a1 = do_approve(ctx, p1)
    ctx.state.fail_next_create = True
    cp, res = do_publish(ctx, p1, Path(a1["approval_path"]))
    assert cp.returncode == 1
    assert res["page_id"] is None and res["attempt_id"]
    assert res["requires_reconciliation"] is True

    w = len(ctx.state.write_requests)
    cp2, res2 = do_check(ctx)
    assert cp2.returncode == 2 and "reconcile" in res2["error"]
    assert len(ctx.state.write_requests) == w

    cpr = ctx.run("reconcile", "--attempt", res["attempt_id"], "--json")
    rrec = json.loads(cpr.stdout)
    assert cpr.returncode == 0 and rrec["status"] == "no_page_found"
    assert rrec["writes_performed"] is False

    cp3, res3 = do_check(ctx)
    assert cp3.returncode == 0
    assert res3["operation"] == "create"   # nothing exists -> fresh create is safe
    assert len(ctx.state.write_requests) == w


def test_plan_hash_is_deterministic_across_recompute(ctx):
    """check twice on unchanged state -> identical plan_hash (publish recompute must match)."""
    _, r1 = do_check(ctx)
    _, r2 = do_check(ctx)
    assert r1["plan_hash"] == r2["plan_hash"]
