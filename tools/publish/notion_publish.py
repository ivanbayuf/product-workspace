#!/usr/bin/env python3
"""Git -> Notion publishing utility. Codex is the sole publisher.

Subcommands
  check    Build a dry-run preview plan. Reads Notion (duplicate detection), NEVER writes.
  publish  Execute a Notion write. Refuses unless a valid, unexpired, unused approval
           signature verifies against the pinned public key and matches the CURRENT plan.
  verify   Read back the target page and compare against the preview payload (read only).
  ledger   Print the publishing ledger.

This tool has NO approval-minting capability by design: approvals are RSA-SHA256
signed envelopes created only by the separate trusted handler notion_approve.py,
which requires a private key that this tool neither reads nor accepts as an
argument. CLI arguments, prompt text and unsigned JSON are never authorization.

Design rules (enforced in code, not by convention)
  * Every write requires an approval envelope whose signature verifies and whose
    payload binds plan_hash, artifact, commit SHA, destination and content;
    publish recomputes the plan from the CURRENT artifact, git state, ledger
    and Notion state before trusting any of it.
  * Any change after approval changes the plan hash -> publish refuses (exit 3).
  * Approvals are single-use and carry a signed expiry; they are consumed BEFORE
    the write attempt, so a failed write also requires a fresh approval.
  * Consumption is recorded three ways: envelope used-flag, the append-only
    consumed-approvals registry, and the ledger history.
  * The ledger is written only after a successful read-back verification.
  * Dry-run (check) and verify perform no writes; unsupported Markdown is reported,
    never silently dropped.

Exit codes: 0 ok | 1 execution failure | 2 validation refusal | 3 plan/approval mismatch | 4 verify mismatch
"""
from __future__ import annotations

import argparse
import base64
import difflib
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
import uuid
from datetime import datetime, timezone
from pathlib import Path

NOTION_API_VERSION = "2022-06-28"
DEFAULT_API_BASE = "https://api.notion.com/v1"
DEFAULT_TOKEN_FILE = Path.home() / ".codex" / "notion_token"
TOKEN_RE = re.compile(r"^(secret_|ntn_)[A-Za-z0-9_-]+$")
SUBSET_VERSION = "1.0"

# Notion request hygiene
RICH_TEXT_LIMIT = 2000          # max characters per rich_text element
# Documented Notion limits (developers.notion.com): maxItems: 100 for children
# arrays on both POST /v1/pages and PATCH /v1/blocks/{id}/children; POST /pages
# children items must be FLAT (blockObjectRequest — no nested 'children' key);
# PATCH allows one nested level (blockObjectWithSingleLevelOfChildrenRequest).
CHILDREN_CHUNK = 100
DEFAULT_PAUSE_S = 0.35          # pause between Notion calls (rate limiting; tests set 0)

# Declared supported Markdown subset for subset version 1.0
SUPPORTED_SUBSET = [
    "ATX headings h1-h3 (h4-h6 downgraded to bold paragraph + report)",
    "paragraphs (consecutive lines merged with newline)",
    "inline: bold, italic, strikethrough, inline code, links (non-recursive beyond 3 levels)",
    "bulleted lists, ordered lists (renumbered by position), nesting depth <= 2",
    "to-do items (- [ ] / - [x])",
    "block quotes (consecutive > lines merged)",
    "fenced code blocks ``` with language (unknown language -> plain text + report)",
    "horizontal rules (---, ***, ___)",
    "images on their own line with http(s) URL (external embed)",
]
UNSUPPORTED_SUBSET_V1 = [
    "tables (dropped, reported, requires --acknowledge-unsupported)",
    "raw HTML (dropped, reported, requires --acknowledge-unsupported)",
    "images with relative/local paths (cannot be uploaded via API; dropped, reported)",
    "headings deeper than h3 (converted to bold paragraph, reported as substitution)",
    "list nesting deeper than 2 levels (flattened, reported as substitution)",
    "footnotes, definition lists, frontmatter body rendering (frontmatter parsed for title only)",
]

CODE_LANG_MAP = {
    "": "plain text", "text": "plain text", "txt": "plain text", "plain": "plain text",
    "sh": "bash", "shell": "bash", "zsh": "bash", "bash": "bash",
    "py": "python", "python": "python", "python3": "python",
    "js": "javascript", "javascript": "javascript", "node": "javascript",
    "ts": "typescript", "typescript": "typescript",
    "yml": "yaml", "yaml": "yaml", "json": "json", "md": "markdown", "markdown": "markdown",
    "html": "html", "css": "css", "sql": "sql", "go": "go", "rust": "rust",
    "rb": "ruby", "ruby": "ruby", "php": "php", "java": "java", "c": "c",
    "cpp": "c++", "c++": "c++", "csharp": "c#", "cs": "c#", "c#": "c#",
    "dockerfile": "dockerfile", "docker": "dockerfile", "diff": "diff", "patch": "diff",
    "powershell": "powershell", "ps1": "powershell", "perl": "perl", "lua": "lua",
    "r": "r", "swift": "swift", "kotlin": "kotlin", "scala": "scala", "jsonc": "json",
}

HTML_LINE_RE = re.compile(r"^\s*<[/]?[a-zA-Z][a-zA-Z0-9-]*(\s|>|/|$)")
HR_RE = re.compile(r"^\s*(?:-{3,}|\*{3,}|_{3,})\s*$")
HEADING_RE = re.compile(r"^(#{1,6})\s+(.*)$")
BULLET_RE = re.compile(r"^(\s*)[-*+]\s+(.*)$")
TASK_RE = re.compile(r"^(\s*)[-*+]\s+\[([ xX])\]\s+(.*)$")
ORDERED_RE = re.compile(r"^(\s*)(\d+)[.)]\s+(.*)$")
QUOTE_RE = re.compile(r"^\s*>\s?(.*)$")
TABLE_ROW_RE = re.compile(r"^\s*\|")
IMAGE_LINE_RE = re.compile(r"^\s*!\[([^\]]*)\]\(([^)\s]+)\)\s*$")

LIST_TYPES = {"bulleted_list_item", "numbered_list_item", "to_do"}


# --------------------------------------------------------------------------- utilities

def now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def canonical_json(obj) -> str:
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def sha256_hex(data) -> str:
    if isinstance(data, str):
        data = data.encode("utf-8")
    return hashlib.sha256(data).hexdigest()


def log(msg: str) -> None:
    print(msg, file=sys.stderr)


class Refusal(Exception):
    """Validation refusal: no write was attempted (exit 2)."""

    def __init__(self, msg: str, code: int = 2):
        super().__init__(msg)
        self.code = code


class PlanMismatch(Exception):
    """Plan/approval mismatch: approval invalid for current state (exit 3)."""

    def __init__(self, msg: str):
        super().__init__(msg)
        self.code = 3


class ExecutionFailure(Exception):
    """A Notion write/read failed during execution (exit 1).

    page_id/attempt_id are attached when a partial publication exists so the
    failure report and the journal preserve them for reconciliation."""

    def __init__(self, msg: str, stage: str, page_id: str | None = None,
                 attempt_id: str | None = None):
        super().__init__(msg)
        self.stage = stage
        self.page_id = page_id
        self.attempt_id = attempt_id


# --------------------------------------------------------------------------- git helpers

def run_git(root: Path, *args: str) -> str:
    out = subprocess.run(
        ["git", "-C", str(root), *args],
        capture_output=True, text=True, check=True,
    )
    return out.stdout.strip()


def repo_root() -> Path:
    try:
        out = subprocess.run(
            ["git", "rev-parse", "--show-toplevel"],
            capture_output=True, text=True, check=True, cwd=os.getcwd(),
        )
        root = out.stdout.strip()
        if root:
            return Path(root)
    except Exception:
        pass
    # fallback: this script lives at <repo>/tools/publish/notion_publish.py
    return Path(__file__).resolve().parents[2]


def artifact_git_info(root: Path, artifact: str) -> dict:
    """Resolve artifact path and require it to be committed and clean at HEAD."""
    path = (root / artifact).resolve()
    if not str(path).startswith(str(root.resolve())):
        raise Refusal(f"artifact escapes repository: {artifact}")
    if not path.is_file():
        raise Refusal(f"artifact not found: {artifact}")
    rel = path.relative_to(root.resolve()).as_posix()
    try:
        run_git(root, "ls-files", "--error-unmatch", "--", rel)
    except subprocess.CalledProcessError:
        raise Refusal(f"artifact is not tracked by git — commit it first: {rel}")
    dirty = run_git(root, "status", "--porcelain", "--", rel)
    if dirty:
        raise Refusal(
            f"artifact has uncommitted changes — commit it first so the approval "
            f"binds to an exact SHA: {rel}"
        )
    head = run_git(root, "rev-parse", "HEAD")
    blob = run_git(root, "rev-parse", f"HEAD:{rel}")
    return {"artifact_path": rel, "git_commit_sha": head, "git_blob_sha": blob,
            "artifact_clean": True}


# --------------------------------------------------------------------------- token / HTTP

def load_token(explicit: str | None = None) -> str:
    token_file = Path(explicit or os.environ.get("NOTION_TOKEN_FILE", str(DEFAULT_TOKEN_FILE)))
    if not token_file.is_file():
        raise Refusal(
            f"token file not found: {token_file} (create it with chmod 600; "
            f"never pass the token as an argument or env var)"
        )
    mode = token_file.stat().st_mode & 0o777
    if mode & 0o077:
        raise Refusal(f"token file permissions too open ({oct(mode)}): {token_file} — run: chmod 600 {token_file}")
    token = token_file.read_text().strip()
    if not TOKEN_RE.match(token):
        raise Refusal(
            f"token file content does not look like a Notion internal integration "
            f"secret (expected ntn_/secret_ prefix): {token_file}"
        )
    return token


def _redact(msg: str, token: str | None) -> str:
    if token:
        msg = msg.replace(token, "***TOKEN***")
    return msg


class NotionClient:
    def __init__(self, token: str, api_base: str | None = None):
        self.token = token
        self.base = (api_base or os.environ.get("NOTION_API_BASE", DEFAULT_API_BASE)).rstrip("/")
        self.pause = float(os.environ.get("NOTION_PUBLISH_PAUSE", str(DEFAULT_PAUSE_S)))

    def request(self, method: str, path: str, payload: dict | None = None) -> dict:
        url = f"{self.base}{path}"
        body = json.dumps(payload).encode("utf-8") if payload is not None else None
        req = urllib.request.Request(url, data=body, method=method)
        req.add_header("Authorization", f"Bearer {self.token}")
        req.add_header("Notion-Version", NOTION_API_VERSION)
        if body is not None:
            req.add_header("Content-Type", "application/json")
        if self.pause > 0:
            time.sleep(self.pause)
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            detail = e.read().decode("utf-8", "replace")[:500]
            raise ExecutionFailure(
                _redact(f"Notion API {method} {path} -> HTTP {e.code}: {detail}", self.token),
                stage="notion_api",
            )
        except urllib.error.URLError as e:
            raise ExecutionFailure(
                _redact(f"Notion API {method} {path} unreachable: {e.reason}", self.token),
                stage="notion_api",
            )

    # --- reads -------------------------------------------------------------
    def get_page(self, page_id: str) -> dict:
        return self.request("GET", f"/pages/{page_id}")

    def get_children_page(self, block_id: str, max_pages: int = 40) -> list[dict]:
        results, cursor, pages = [], None, 0
        while pages < max_pages:
            path = f"/blocks/{block_id}/children?page_size=1000"
            if cursor:
                path += f"&start_cursor={cursor}"
            data = self.request("GET", path)
            results.extend(data.get("results", []))
            if not data.get("has_more"):
                break
            cursor = data.get("next_cursor")
            pages += 1
        return results

    def fetch_tree(self, block_id: str, depth: int = 0) -> list[dict]:
        """Fetch children recursively and canonicalize to {type,text,extra,children}."""
        out = []
        for wire in self.get_children_page(block_id):
            can = wire_to_canonical(wire)
            if wire.get("has_children") and depth < 6:
                can["children"] = self.fetch_tree(wire["id"], depth + 1)
            out.append(can)
        return out

    def search_by_title(self, title: str, max_pages: int = 10) -> list[dict]:
        results, cursor, pages = [], None, 0
        while pages < max_pages:
            payload: dict = {
                "query": title,
                "filter": {"property": "object", "value": "page"},
                "page_size": 100,
            }
            if cursor:
                payload["start_cursor"] = cursor
            data = self.request("POST", "/search", payload)
            results.extend(data.get("results", []))
            if not data.get("has_more"):
                break
            cursor = data.get("next_cursor")
            pages += 1
        out = []
        for r in results:
            out.append({
                "id": r.get("id"),
                "title": page_title(r),
                "parent": (r.get("parent") or {}).get("page_id"),
            })
        out.sort(key=lambda c: c["id"] or "")
        return out[:10]

    # --- writes (only ever reached from publish, after approval validation) --
    def create_page(self, parent_id: str, title: str, children: list[dict]) -> dict:
        # POST /pages children must be FLAT (spec: blockObjectRequest), chunks
        # capped at the documented maxItems:100 per request.
        first, rest = children[:CHILDREN_CHUNK], children[CHILDREN_CHUNK:]
        validate_block_shape("POST /v1/pages children", first, allow_nested=False)
        payload = {
            "parent": {"type": "page_id", "page_id": parent_id},
            "properties": {"title": {"title": [{"type": "text", "text": {"content": title}}]}},
            "children": first,
        }
        page = self.request("POST", "/pages", payload)
        if rest:
            self.append_children(page["id"], rest)
        return page

    def append_children(self, block_id: str, children: list[dict]) -> None:
        # PATCH allows exactly ONE nested level (blockObjectWithSingleLevel...),
        # chunks capped at the documented maxItems:100 per request.
        for i in range(0, len(children), CHILDREN_CHUNK):
            chunk = children[i:i + CHILDREN_CHUNK]
            validate_block_shape("PATCH /v1/blocks/{id}/children", chunk,
                                 allow_nested=True)
            self.request("PATCH", f"/blocks/{block_id}/children",
                         {"children": chunk})

    def archive_block(self, block_id: str) -> None:
        self.request("PATCH", f"/blocks/{block_id}", {"archived": True})


# --------------------------------------------------------------------------- canonical blocks

def rt_text(x: dict) -> str:
    if "plain_text" in x:
        return x["plain_text"]
    return (x.get("text") or {}).get("content", "")


def wire_to_canonical(b: dict) -> dict:
    t = b.get("type", "paragraph")
    obj = b.get(t) or {}
    rt = obj.get("rich_text") or []
    text = "".join(rt_text(x) for x in rt)
    extra = ""
    if t == "code":
        extra = str(obj.get("language", ""))
    elif t == "to_do":
        extra = "checked" if obj.get("checked") else "unchecked"
    elif t == "image":
        extra = ((obj.get("external") or {}).get("url")
                 or (obj.get("file") or {}).get("url") or "")
    can = {"type": t, "text": text, "extra": extra}
    if b.get("children"):
        can["children"] = [wire_to_canonical(c) for c in b["children"]]
    return can


def payload_to_canonical(blocks: list[dict]) -> list[dict]:
    return [wire_to_canonical(b) for b in blocks]


def fingerprint(blocks: list[dict], depth: int = 0) -> list[dict]:
    out = []
    for b in blocks:
        out.append({"depth": depth, "type": b["type"], "text": b["text"], "extra": b.get("extra", "")})
        out.extend(fingerprint(b.get("children", []), depth + 1))
    return out


def canonical_to_text_lines(blocks: list[dict], depth: int = 0) -> list[str]:
    lines = []
    for b in blocks:
        prefix = "  " * depth
        lines.append(f"{prefix}{b['type']}: {b['text']}")
        lines.extend(canonical_to_text_lines(b.get("children", []), depth + 1))
    return lines


def page_title(page: dict) -> str:
    props = page.get("properties") or {}
    for key in ("title", "Name", "name"):
        if key in props:
            arr = props[key].get("title") or []
            return "".join(rt_text(x) for x in arr)
    return ""


# --------------------------------------------------------------------------- markdown frontmatter

def parse_frontmatter(text: str) -> tuple[dict, str, int]:
    """Return (meta, body, offset_lines). Offset = number of consumed lines."""
    lines = text.split("\n")
    if not lines or lines[0].strip() != "---":
        return {}, text, 0
    meta, i = {}, 1
    while i < len(lines) and lines[i].strip() != "---":
        m = re.match(r"^([A-Za-z0-9_-]+):\s*(.*)$", lines[i])
        if m:
            meta[m.group(1).lower()] = m.group(2).strip().strip("'\"")
        i += 1
    if i >= len(lines):
        return {}, text, 0  # unclosed frontmatter: treat as content
    body = "\n".join(lines[i + 1:])
    return meta, body, i + 1


# --------------------------------------------------------------------------- inline parsing

INLINE_RE = re.compile(
    r"\[([^\]]+)\]\(([^)\s]+)\)"       # link
    r"|\*\*(.+?)\*\*"                  # bold
    r"|~~(.+?)~~"                      # strike
    r"|`([^`]+)`"                      # code
    r"|\*([^*\n]+)\*"                  # italic *
    r"|(?<!\w)_([^_\n]+)_(?!\w)"      # italic _ (word-bounded: snake_case stays literal)
)


def split_rich_text(content: str, ann: dict, link: str | None) -> list[dict]:
    """Split into rich_text elements respecting Notion's 2000-char limit."""
    out = []
    for i in range(0, len(content), RICH_TEXT_LIMIT):
        chunk = content[i:i + RICH_TEXT_LIMIT]
        seg = {"type": "text", "text": {"content": chunk}, "annotations": dict(ann)}
        if link:
            seg["text"]["link"] = {"url": link}
        out.append(seg)
    return out


def parse_inline(text: str, base_ann: dict | None = None, depth: int = 0) -> list[dict]:
    """Parse inline Markdown into Notion rich_text. Non-nested beyond depth 3."""
    ann = {"bold": False, "italic": False, "strikethrough": False, "code": False,
           "color": "default"}
    if base_ann:
        ann.update({k: v for k, v in base_ann.items() if k != "color"})
    out: list[dict] = []
    pos = 0
    while pos < len(text):
        m = INLINE_RE.search(text, pos)
        if not m:
            out.extend(split_rich_text(text[pos:], ann, None))
            break
        if m.start() > pos:
            out.extend(split_rich_text(text[pos:m.start()], ann, None))
        if m.group(1) is not None:  # link
            inner, url = m.group(1), m.group(2)
            if depth < 3:
                for seg in parse_inline(inner, ann, depth + 1):
                    seg["text"]["link"] = {"url": url}
                    out.append(seg)
            else:
                out.extend(split_rich_text(inner, {**ann}, url))
        elif m.group(3) is not None:  # bold
            out.extend(parse_inline(m.group(3), {**ann, "bold": True}, depth + 1)
                       if depth < 3 else split_rich_text(m.group(3), {**ann, "bold": True}, None))
        elif m.group(4) is not None:  # strike
            out.extend(parse_inline(m.group(4), {**ann, "strikethrough": True}, depth + 1)
                       if depth < 3 else split_rich_text(m.group(4), {**ann, "strikethrough": True}, None))
        elif m.group(5) is not None:  # code
            out.extend(split_rich_text(m.group(5), {**ann, "code": True}, None))
        elif m.group(6) is not None:  # italic *
            out.extend(parse_inline(m.group(6), {**ann, "italic": True}, depth + 1)
                       if depth < 3 else split_rich_text(m.group(6), {**ann, "italic": True}, None))
        elif m.group(7) is not None:  # italic _
            out.extend(parse_inline(m.group(7), {**ann, "italic": True}, depth + 1)
                       if depth < 3 else split_rich_text(m.group(7), {**ann, "italic": True}, None))
        pos = m.end()
    return out or split_rich_text("", ann, None)


def plain_from_rich(rt: list[dict]) -> str:
    return "".join(rt_text(x) for x in rt)


# --------------------------------------------------------------------------- markdown -> blocks

def convert_markdown(body: str, line_offset: int = 0) -> tuple[list[dict], dict]:
    """Convert the declared Markdown subset to Notion blocks.

    Returns (blocks, report). report = {subset_version, supported, substitutions,
    unsupported, notes}. Nothing unsupported is ever dropped without a report entry.
    """
    lines = body.replace("\t", "    ").split("\n")
    report = {
        "subset_version": SUBSET_VERSION,
        "supported": {},
        "substitutions": [],   # converted approximately — content preserved, structure changed
        "unsupported": [],     # dropped from payload — requires approval acknowledgement
        "notes": [],
    }
    blocks: list[dict] = []

    def note(kind_list: str, entry: dict):
        entry["line"] = entry.get("line", 0) + line_offset  # body-relative -> file line
        report[kind_list].append(entry)

    def bump(t: str):
        report["supported"][t] = report["supported"].get(t, 0) + 1

    # list nesting state: stack of parent blocks by depth (0 = top level, 1 = nested)
    list_stack: dict[int, dict] = {}
    ordered_runs: dict[int, int] = {}
    paragraph_buf: list[str] = []
    paragraph_line = 0
    has_ordered = False

    def flush_paragraph():
        nonlocal paragraph_buf, paragraph_line
        if not paragraph_buf:
            return
        text = "\n".join(paragraph_buf)
        block = rich_block("paragraph", text)
        if "![" in text:
            note("substitutions", {
                "type": "inline_image_in_paragraph", "line": paragraph_line,
                "excerpt": text[:80],
                "action": "inline images cannot be embedded mid-paragraph; the marker "
                          "renders as literal text plus a plain link (Notion supports "
                          "images only as standalone blocks)",
            })
        blocks.append(block)
        bump("paragraph")
        paragraph_buf, paragraph_line = [], 0

    def top_append(block: dict, depth: int):
        """Append a list item at depth (0 or 1), clamping deeper nesting."""
        if depth <= 0:
            blocks.append(block)
            list_stack.clear()
            list_stack[0] = block
            return
        parent = list_stack.get(0)
        if parent is not None and parent.get("type") in LIST_TYPES:
            parent.setdefault("children", []).append(block)
            list_stack[1] = block
        else:
            blocks.append(block)
            list_stack.clear()
            list_stack[0] = block

    i = 0
    while i < len(lines):
        raw = lines[i]
        line_no = i + 1

        # fenced code
        m = re.match(r"^```(\S*)\s*$", raw)
        if m:
            flush_paragraph()
            lang = m.group(1).lower()
            code_lines = []
            i += 1
            while i < len(lines) and not re.match(r"^```\s*$", lines[i]):
                code_lines.append(lines[i])
                i += 1
            if i >= len(lines):
                note("unsupported", {"type": "unclosed_code_fence", "line": line_no,
                                     "excerpt": raw[:80],
                                     "reason": "fenced code block never closed"})
                break
            notion_lang = CODE_LANG_MAP.get(lang, "plain text")
            if lang and notion_lang == "plain text" and lang not in ("text", "plain"):
                note("substitutions", {"type": "code_language", "line": line_no,
                                       "excerpt": lang,
                                       "action": f"language '{lang}' not in Notion enum -> plain text"})
            content = "\n".join(code_lines)
            blocks.append(code_block(content, notion_lang))
            bump("code_block")
            i += 1
            continue

        # blank line
        if not raw.strip():
            flush_paragraph()
            list_stack.clear()
            ordered_runs.clear()
            i += 1
            continue

        # horizontal rule
        if HR_RE.match(raw):
            flush_paragraph()
            blocks.append({"object": "block", "type": "divider", "divider": {}})
            bump("divider")
            i += 1
            continue

        # heading
        m = HEADING_RE.match(raw)
        if m:
            flush_paragraph()
            level, text = len(m.group(1)), m.group(2).strip()
            if level <= 3:
                blocks.append(rich_block(f"heading_{level}", text))
                bump(f"heading_{level}")
            else:
                blocks.append(rich_block("paragraph", text, bold=True))
                note("substitutions", {"type": f"heading_{level}", "line": line_no,
                                       "excerpt": text[:80],
                                       "action": "Notion has no h4-h6; rendered as bold paragraph"})
                bump("paragraph_from_heading")
            list_stack.clear()
            i += 1
            continue

        # image on its own line
        m = IMAGE_LINE_RE.match(raw)
        if m:
            flush_paragraph()
            alt, url = m.group(1), m.group(2)
            if re.match(r"^https?://", url):
                img: dict = {"object": "block", "type": "image",
                             "image": {"type": "external", "external": {"url": url}}}
                if alt:
                    img["image"]["caption"] = [{"type": "text", "text": {"content": alt}}]
                blocks.append(img)
                bump("image_external")
                report["notes"].append({
                    "type": "image_public_url_required", "line": line_no + line_offset,
                    "excerpt": url[:120],
                    "note": "Notion embeds this URL; it must be publicly reachable or the "
                            "image will not render (the API cannot host uploads)",
                })
            else:
                note("unsupported", {"type": "image_local_path", "line": line_no,
                                     "excerpt": url[:120],
                                     "reason": "Notion API cannot upload files; only public "
                                               "http(s) URLs render. Upload the image to a "
                                               "public host and update the Markdown."})
            i += 1
            continue

        # blockquote run
        if QUOTE_RE.match(raw):
            flush_paragraph()
            quoted = []
            while i < len(lines) and QUOTE_RE.match(lines[i]):
                quoted.append(QUOTE_RE.match(lines[i]).group(1))
                i += 1
            blocks.append(rich_block("quote", "\n".join(quoted)))
            bump("quote")
            continue

        # table run -> unsupported (reported once for the whole table)
        if TABLE_ROW_RE.match(raw):
            flush_paragraph()
            start = line_no
            first = raw.strip()[:80]
            while i < len(lines) and TABLE_ROW_RE.match(lines[i]):
                i += 1
            note("unsupported", {"type": "table", "line": start,
                                 "excerpt": first,
                                 "reason": "table conversion is not implemented in subset "
                                           "v1.0 — the table content is NOT published. "
                                           "Convert it to a list, or extend the converter "
                                           "and re-run check."})
            continue

        # raw HTML line -> unsupported (reported per line)
        if HTML_LINE_RE.match(raw):
            flush_paragraph()
            note("unsupported", {"type": "raw_html", "line": line_no,
                                 "excerpt": raw.strip()[:80],
                                 "reason": "raw HTML is not converted in subset v1.0 — the "
                                           "line is NOT published."})
            i += 1
            continue

        # to-do item
        m = TASK_RE.match(raw)
        if m:
            flush_paragraph()
            indent = len(m.group(1))
            depth = 0 if indent == 0 else 1
            if indent > 4:
                note("substitutions", {"type": "list_depth", "line": line_no,
                                       "excerpt": raw.strip()[:80],
                                       "action": "nesting deeper than 2 levels flattened"})
            checked = m.group(2).lower() == "x"
            block = rich_block("to_do", m.group(3))
            block["to_do"]["checked"] = checked
            top_append(block, depth)
            bump("to_do")
            i += 1
            continue

        # bulleted item
        m = BULLET_RE.match(raw)
        if m:
            flush_paragraph()
            indent = len(m.group(1))
            depth = 0 if indent == 0 else 1
            if indent > 4:
                note("substitutions", {"type": "list_depth", "line": line_no,
                                       "excerpt": raw.strip()[:80],
                                       "action": "nesting deeper than 2 levels flattened"})
            block = rich_block("bulleted_list_item", m.group(2))
            top_append(block, depth)
            bump("bulleted_list_item")
            i += 1
            continue

        # ordered item
        m = ORDERED_RE.match(raw)
        if m:
            flush_paragraph()
            indent = len(m.group(1))
            depth = 0 if indent == 0 else 1
            if indent > 4:
                note("substitutions", {"type": "list_depth", "line": line_no,
                                       "excerpt": raw.strip()[:80],
                                       "action": "nesting deeper than 2 levels flattened"})
            block = rich_block("numbered_list_item", m.group(3))
            top_append(block, depth)
            bump("numbered_list_item")
            has_ordered = True
            i += 1
            continue

        # default: paragraph accumulation
        if not paragraph_buf:
            paragraph_line = line_no
        paragraph_buf.append(raw)
        i += 1

    flush_paragraph()
    if has_ordered:
        report["notes"].append({
            "type": "ordered_list_renumbered", "line": 0,
            "excerpt": "",
            "note": "ordered list numbers are renumbered by position; source digits ignored",
        })
    report["notes"].append({
        "type": "frontmatter_metadata", "line": 0, "excerpt": "",
        "note": "frontmatter (if any) is parsed for the page title only and is not "
                "rendered into the Notion body; it stays in Git",
    })
    return blocks, report


def rich_block(btype: str, text: str, bold: bool = False) -> dict:
    """Build a text block with inline Markdown parsed into Notion annotations.

    **bold** / *italic* / ~~strike~~ / `code` / [link](url) become real rich_text
    annotations with marker-free content. bold=True forces every segment bold
    (the h4-h6 downgrade path) while still parsing nested markers. Fenced code
    blocks never reach this function — their content stays raw by construction.
    """
    base = {"bold": bold, "italic": False, "strikethrough": False, "code": False,
            "color": "default"}
    rt = parse_inline(text, base)
    return {"object": "block", "type": btype, btype: {"rich_text": rt}}


def code_block(content: str, language: str) -> dict:
    rt = split_rich_text(content, {"bold": False, "italic": False, "strikethrough": False,
                                   "code": False, "color": "default"}, None)
    return {"object": "block", "type": "code",
            "code": {"rich_text": rt, "language": language}}


# --------------------------------------------------------------------------- plan building

def resolve_title(explicit: str | None, meta: dict, body: str, artifact_rel: str) -> tuple[str, str]:
    """Return (title, body_after_h1_removal)."""
    if explicit:
        return explicit, body
    if meta.get("title"):
        return meta["title"], body
    lines = body.split("\n")
    for idx, ln in enumerate(lines):
        m = re.match(r"^#\s+(.*)$", ln)
        if m:
            rest = "\n".join(lines[:idx] + lines[idx + 1:])
            return m.group(1).strip(), rest
        if ln.strip():
            break  # first non-empty line is not an H1 -> fall through to filename
    return Path(artifact_rel).stem.replace("-", " ").replace("_", " ").title(), body


def plan_hash_of(plan: dict) -> str:
    volatile = {"created_at", "plan_hash"}
    return sha256_hex(canonical_json({k: v for k, v in plan.items() if k not in volatile}))


def build_plan(args, root: Path, hint: dict | None = None) -> dict:
    # `check` takes the artifact from the CLI; `publish` takes it from the approved
    # preview (publish has no --artifact flag and must not aim anywhere else).
    artifact_ref = (hint or {}).get("artifact_path") or getattr(args, "artifact", None)
    if not artifact_ref:
        raise Refusal("no artifact specified and none present in the preview hint")
    info = artifact_git_info(root, artifact_ref)

    # --- partial-publication gate (recovery contract) ----------------------
    journal = AttemptJournal(root)
    blocking = journal.blocking_attempt(info["artifact_path"])
    if blocking:
        raise Refusal(
            f"incomplete publication attempt {blocking['attempt_id']} for "
            f"{info['artifact_path']} (status={blocking['status']}, page="
            f"{blocking.get('page_id') or 'not created'}) blocks this artifact. "
            f"Automatic resume and recreation are forbidden. After Ivan's review "
            f"run: python3 tools/publish/notion_publish.py reconcile --attempt "
            f"{blocking['attempt_id']} (read-only) — or --abandon to discard it — "
            f"then re-run check. Any further write needs a new signed approval.")
    recovery = journal.recovery_target(info["artifact_path"])
    artifact_path = root / info["artifact_path"]
    raw = artifact_path.read_text(encoding="utf-8")
    meta, body, offset = parse_frontmatter(raw)

    # Destination/title inputs come from the CLI for `check`, and from the approved
    # preview for `publish` — publish can never aim at a different destination than
    # the one Ivan approved.
    if hint:
        title_explicit = hint.get("title_explicit")
        mode = hint.get("mode") or "replace"
        # Replay the ORIGINAL request that produced this plan so the recompute
        # follows the identical decision path (ledger hit, search adoption, ...)
        # and yields an identical plan hash when nothing changed on either side.
        req = hint.get("requested") or {}
        parent_id = req.get("parent")
        page_id_arg = req.get("page_id")
        requested = {"parent": parent_id, "page_id": page_id_arg}
    else:
        title_explicit = args.title
        mode = args.mode
        parent_id = args.parent
        page_id_arg = args.page_id
        requested = {"parent": args.parent, "page_id": args.page_id}
    title, body = resolve_title(title_explicit, meta, body, info["artifact_path"])
    blocks, report = convert_markdown(body, line_offset=offset)

    ledger = load_ledger(default_ledger_path(root))
    entries = ledger.get("entries", {})
    ledger_entry = entries.get(info["artifact_path"])

    warnings: list[str] = []
    token = load_token(getattr(args, "token_file", None))
    client = NotionClient(token)

    # --- destination / duplicate resolution --------------------------------
    target_page_id = None
    operation = None
    existing = None
    search_candidates = []
    skip_reason = None

    if ledger_entry:
        ledger_page = ledger_entry.get("notion_page_id")
        if page_id_arg and page_id_arg != ledger_page:
            raise Refusal(
                f"destination conflict: this artifact is already published to page "
                f"{ledger_page} in the ledger, but the requested destination says {page_id_arg}. "
                f"Refusing to pick a destination implicitly."
            )
        if (ledger_entry.get("current_git_blob_sha") == info["git_blob_sha"]
                and ledger_entry.get("current_git_commit_sha") == info["git_commit_sha"]):
            operation, skip_reason = "skip", (
                "artifact content already published at this exact commit "
                f"(page {ledger_page}) — nothing to do, no duplicate will be created")
            target_page_id = ledger_page
        else:
            operation, target_page_id = "update", ledger_page
            warnings.append(
                f"ledger shows a previous publication of this artifact to page "
                f"{ledger_page}; this publish will UPDATE that page (never create a second one)")
    elif page_id_arg:
        operation, target_page_id = "update", page_id_arg
        warnings.append(
            f"destination {page_id_arg} given and artifact not in ledger — this will "
            f"UPDATE that existing page after a full read/diff (never blind-overwrite)")
    elif recovery:
        # partial publication recovered: NEVER recreate — converge on the page
        # the failed attempt preserved (append-new-then-archive keeps the final
        # state duplicate-free, including nested groups).
        operation, target_page_id = "update", recovery["page_id"]
        warnings.append(
            f"recovery: reconciled attempt {recovery['attempt_id']} preserved page "
            f"{recovery['page_id']} — publishing will UPDATE that page, never "
            f"recreate it; nested groups are only appended where missing")
    elif parent_id:
        operation = "create"
    else:
        raise Refusal(
            "no destination: pass --parent <notion-page-id> for a new page, or "
            "--page-id <id> for an existing one (or publish the artifact once so the "
            "ledger can remember its page)"
        )

    # --- read destination state --------------------------------------------
    diff_text = None
    diff_summary = None
    if operation == "update":
        page = client.get_page(target_page_id)
        existing_can = client.fetch_tree(target_page_id)
        existing_fingerprint = fingerprint(existing_can)
        existing = {
            "page_id": target_page_id,
            "title": page_title(page),
            "block_count": len(existing_fingerprint),
            "fingerprint": existing_fingerprint,
        }
        proposed_fp = fingerprint(payload_to_canonical(blocks))
        if existing["title"] and existing["title"] != title:
            warnings.append(
                f"existing Notion title '{existing['title']}' differs from artifact title "
                f"'{title}' — v1 does not rename Notion pages; title change stays in Git only")
        diff_lines = list(difflib.unified_diff(
            canonical_to_text_lines(existing_can),
            canonical_to_text_lines(payload_to_canonical(blocks)),
            fromfile="existing-notion", tofile="proposed", lineterm="",
        ))
        diff_text = "\n".join(diff_lines)[:50000]
        added = sum(1 for l in diff_lines if l.startswith("+") and not l.startswith("+++"))
        removed = sum(1 for l in diff_lines if l.startswith("-") and not l.startswith("---"))
        diff_summary = {"added": added, "removed": removed, "total_lines": len(diff_lines)}
        if not diff_lines:
            warnings.append("proposed content is byte-identical to the existing page — "
                            "publishing would be a no-op")
    elif operation == "create":
        search_candidates = client.search_by_title(title)
        adopted = [c for c in search_candidates if c.get("parent") == parent_id]
        if adopted:
            # an existing page with this title already lives under the parent:
            # switch to update instead of creating a duplicate
            operation = "update"
            target_page_id = adopted[0]["id"]
            mode = getattr(args, "mode", None) or "replace"
            warnings.append(
                f"search found an existing page with the same title under the target "
                f"parent ({target_page_id}) — plan switched to UPDATE that page so no "
                f"duplicate is created")
            page = client.get_page(target_page_id)
            existing_can = client.fetch_tree(target_page_id)
            existing_fingerprint = fingerprint(existing_can)
            existing = {
                "page_id": target_page_id,
                "title": page_title(page),
                "block_count": len(existing_fingerprint),
                "fingerprint": existing_fingerprint,
            }
            diff_lines = list(difflib.unified_diff(
                canonical_to_text_lines(existing_can),
                canonical_to_text_lines(payload_to_canonical(blocks)),
                fromfile="existing-notion", tofile="proposed", lineterm="",
            ))
            diff_text = "\n".join(diff_lines)[:50000]
            added = sum(1 for l in diff_lines if l.startswith("+") and not l.startswith("+++"))
            removed = sum(1 for l in diff_lines if l.startswith("-") and not l.startswith("---"))
            diff_summary = {"added": added, "removed": removed, "total_lines": len(diff_lines)}
        elif search_candidates:
            warnings.append(
                "search found similarly-titled pages NOT under the chosen parent — "
                "creating a new page under the requested parent; ledger remains the "
                "primary duplicate guard (Notion search indexing can lag)")
        else:
            warnings.append(
                "search returned no existing page with this title — ledger remains the "
                "primary duplicate guard (Notion search indexing can lag)")

    # local spec validation at DRY-RUN time: a payload Notion would reject must
    # fail `check`, never reach a signed publish (approval stays unburned).
    if operation == "create":
        vflat, vnested = strip_nested(blocks)
        try:
            validate_block_shape("POST /v1/pages children", vflat,
                                 allow_nested=False)
            for vi, vkids in vnested.items():
                validate_block_shape(f"PATCH nested[{vi}]", vkids,
                                     allow_nested=False)
        except ExecutionFailure as e:
            raise Refusal(
                f"payload fails documented Notion constraints: {e} — fix the "
                f"converter or artifact before requesting approval")
    elif operation == "update":
        try:
            validate_block_shape("PATCH /v1/blocks/{id}/children", blocks,
                                 allow_nested=True)
        except ExecutionFailure as e:
            raise Refusal(
                f"payload fails documented Notion constraints: {e} — fix the "
                f"converter or artifact before requesting approval")

    plan = {
        "plan_version": 1,
        "created_at": now_iso(),
        "artifact_path": info["artifact_path"],
        "git_commit_sha": info["git_commit_sha"],
        "git_blob_sha": info["git_blob_sha"],
        "artifact_clean": info["artifact_clean"],
        "title": title,
        "title_explicit": title_explicit,
        "requested": requested,
        "operation": operation,
        "mode": mode if operation == "update" else "none",
        "destination": {"type": "page" if (target_page_id and operation == "update") else "parent",
                        "id": target_page_id if operation == "update" else parent_id},
        "target_page_id": target_page_id,
        "content_sha256": sha256_hex(raw),
        "block_count": len(blocks),
        "blocks": blocks,
        "conversion_report": report,
        "existing": existing,
        "search_candidates": search_candidates,
        "diff": diff_text,
        "diff_summary": diff_summary,
        "ledger_hit": ledger_entry is not None,
        "recovery_attempt_id": recovery["attempt_id"] if recovery else None,
        "skip_reason": skip_reason,
        "warnings": warnings,
    }
    plan["plan_hash"] = plan_hash_of(plan)
    return plan


# --------------------------------------------------------------------------- ledger

def default_ledger_path(root: Path) -> Path:
    """Canonical ledger. No environment override, and check/publish/verify accept
    no path flag for it: replay-history and duplicate-prevention decisions must
    always read this exact file (only the read-only `ledger` display command
    offers --ledger-path, purely for inspection)."""
    return root / "docs" / "publish-ledger.json"


def load_ledger(path: Path) -> dict:
    if not path.is_file():
        return {"version": 1, "entries": {}}
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        raise Refusal(f"ledger is not valid JSON ({e}): {path}")
    data.setdefault("version", 1)
    data.setdefault("entries", {})
    return data


def save_ledger(path: Path, ledger: dict) -> None:
    ledger["updated_at"] = now_iso()
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(ledger, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    os.replace(tmp, path)


# --------------------------------------------------------------------------- attempt journal (recovery)

class AttemptJournal:
    """Append-only journal of publish attempts at docs/publish-attempts.json.

    Purpose (partial-publication recovery, per Ivan's Phase 3 requirements):
    - preserves the created page id the moment it exists,
    - tracks every step (create / nested append) as done or failed,
    - makes `check` REFUSE an unfinished attempt until explicit `reconcile`,
    - ensures a partially published page is NEVER auto-recreated: after
      reconciliation the artifact publishes as an update to the preserved page,
      and nested groups are only ever appended where they are missing.
    """

    BLOCKING_STATUSES = {"in_progress", "failed_partial", "writes_done",
                         "failed_verification"}

    def __init__(self, root: Path):
        self.path = root / "docs" / "publish-attempts.json"

    def _load(self) -> dict:
        if not self.path.is_file():
            return {"version": 1, "attempts": []}
        try:
            data = json.loads(self.path.read_text(encoding="utf-8"))
        except json.JSONDecodeError as e:
            raise Refusal(f"publish-attempts journal is corrupt ({e}): {self.path} "
                          f"— inspect it manually (fail-closed, never publish on doubt)")
        data.setdefault("version", 1)
        data.setdefault("attempts", [])
        return data

    def _save(self, data: dict) -> None:
        self.path.parent.mkdir(parents=True, exist_ok=True)
        tmp = self.path.with_suffix(".json.tmp")
        tmp.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n",
                       encoding="utf-8")
        os.replace(tmp, self.path)

    def begin(self, plan: dict, approval_id: str, preview_path: str) -> str:
        data = self._load()
        attempt_id = uuid.uuid4().hex
        data["attempts"].append({
            "attempt_id": attempt_id,
            "artifact_path": plan["artifact_path"],
            "plan_hash": plan["plan_hash"],
            "approval_id": approval_id,
            "preview_path": preview_path,
            "operation": plan["operation"],
            "title": plan["title"],
            "destination": plan["destination"],
            "page_id": None,
            "status": "in_progress",
            "requires_reconciliation": True,
            "steps": [],
            "started_at": now_iso(),
            "updated_at": now_iso(),
        })
        self._save(data)
        return attempt_id

    def _index(self, data: dict, attempt_id: str) -> int:
        for i, a in enumerate(data["attempts"]):
            if a["attempt_id"] == attempt_id:
                return i
        raise Refusal(f"attempt {attempt_id} not found in {self.path}")

    def set_page_id(self, attempt_id: str, page_id: str) -> None:
        data = self._load()
        a = data["attempts"][self._index(data, attempt_id)]
        a["page_id"] = page_id          # preserved immediately, before any nested push
        a["updated_at"] = now_iso()
        self._save(data)

    def step(self, attempt_id: str, step: str, status: str, **extra) -> None:
        data = self._load()
        a = data["attempts"][self._index(data, attempt_id)]
        a["steps"].append({"step": step, "status": status, "at": now_iso(), **extra})
        a["updated_at"] = now_iso()
        self._save(data)

    def finish(self, attempt_id: str, status: str, error: str | None = None,
               requires_reconciliation: bool = True) -> None:
        data = self._load()
        a = data["attempts"][self._index(data, attempt_id)]
        a["status"] = status
        a["requires_reconciliation"] = requires_reconciliation
        if error:
            a["error"] = error[:600]
        a["updated_at"] = now_iso()
        self._save(data)

    def find(self, attempt_ref: str) -> dict | None:
        data = self._load()
        exact = [a for a in data["attempts"] if a["attempt_id"] == attempt_ref]
        if exact:
            return exact[-1]
        pref = [a for a in data["attempts"]
                if a["attempt_id"].startswith(attempt_ref)]
        return pref[-1] if len(pref) == 1 else None

    def blocking_attempt(self, artifact_path: str) -> dict | None:
        """Latest unfinished attempt for this artifact, if any (check must stop)."""
        data = self._load()
        cands = [a for a in data["attempts"]
                 if a["artifact_path"] == artifact_path
                 and a.get("requires_reconciliation")]
        return cands[-1] if cands else None

    def recovery_target(self, artifact_path: str) -> dict | None:
        """Latest reconciled attempt with a preserved page id (publish resumes
        as an UPDATE to that page — never a recreate)."""
        data = self._load()
        cands = [a for a in data["attempts"]
                 if a["artifact_path"] == artifact_path
                 and a.get("status") == "reconciled" and a.get("page_id")]
        return cands[-1] if cands else None

    def mark(self, attempt_id: str, **fields) -> dict:
        data = self._load()
        i = self._index(data, attempt_id)
        data["attempts"][i].update(fields)
        data["attempts"][i]["updated_at"] = now_iso()
        self._save(data)
        return data["attempts"][i]


# --------------------------------------------------------------------------- payload validation / flattening

def validate_block_shape(kind: str, blocks: list[dict], allow_nested: bool) -> None:
    """Local enforcement of documented Notion request constraints — refuse
    BEFORE any network call instead of surfacing a remote 400:
      * POST /v1/pages children items must be FLAT blockObjectRequest (no
        'children' key) — spec: children.items = blockObjectRequest;
      * PATCH /v1/blocks/{id}/children allows exactly ONE nested level
        (blockObjectWithSingleLevelOfChildrenRequest, "up to two levels of
        nesting in a single request");
      * every child array <= 100 items (spec maxItems);
      * rich_text content <= 2000 chars per segment; blocks well-formed."""
    if len(blocks) > CHILDREN_CHUNK:
        raise ExecutionFailure(
            f"{kind}: {len(blocks)} children exceeds the documented max "
            f"{CHILDREN_CHUNK} per request", stage="payload")
    for i, b in enumerate(blocks):
        if b.get("object") != "block":
            raise ExecutionFailure(f"{kind}: children[{i}] missing object=block",
                                   stage="payload")
        t = b.get("type")
        if not t or t not in b:
            raise ExecutionFailure(
                f"{kind}: children[{i}] has no type-specific key "
                f"(body.children[{i}].{t or '?'} should be defined)", stage="payload")
        if "children" in b:
            if not allow_nested:
                raise ExecutionFailure(
                    f"{kind}: children[{i}].children should be not present — "
                    f"POST /v1/pages children must be flat blockObjectRequest "
                    f"items; nested content is pushed with "
                    f"PATCH /v1/blocks/{{parent_id}}/children", stage="payload")
            kids = b["children"]
            if len(kids) > CHILDREN_CHUNK:
                raise ExecutionFailure(
                    f"{kind}: children[{i}].children has {len(kids)} items "
                    f"(max {CHILDREN_CHUNK})", stage="payload")
            for j, k in enumerate(kids):
                if "children" in k:
                    raise ExecutionFailure(
                        f"{kind}: children[{i}].children[{j}] exceeds the single "
                        f"nested level allowed per request", stage="payload")
                _validate_flat_item(kind, f"children[{i}].children[{j}]", k)
        else:
            _validate_flat_item(kind, f"children[{i}]", b)


# text-bearing block types in the declared subset (media/divider types differ)
TEXT_RICH_TEXT_TYPES = {
    "paragraph", "heading_1", "heading_2", "heading_3",
    "bulleted_list_item", "numbered_list_item", "to_do", "quote", "code",
    "toggle", "callout", "bookmark_preview_placeholder",
}


def _validate_flat_item(kind: str, where: str, b: dict) -> None:
    if b.get("object") != "block":
        raise ExecutionFailure(f"{kind}: {where} missing object=block", stage="payload")
    t = b.get("type")
    if not t or t not in b:
        raise ExecutionFailure(f"{where} should be defined, instead missing "
                               f"type-specific key", stage="payload")
    obj = b[t]
    if not isinstance(obj, dict):
        raise ExecutionFailure(f"{kind}: {where}.{t} must be an object", stage="payload")
    if t in TEXT_RICH_TEXT_TYPES and "rich_text" not in obj:
        raise ExecutionFailure(f"{kind}: {where}.{t}.rich_text missing", stage="payload")
    # segment length limit applies to rich_text AND caption arrays
    for key in ("rich_text", "caption"):
        for seg in obj.get(key) or []:
            content = (seg.get("text") or {}).get("content", "")
            if len(content) > 2000:
                raise ExecutionFailure(
                    f"{kind}: {where}.{key} segment is {len(content)} chars "
                    f"(Notion max 2000)", stage="payload")


def strip_nested(blocks: list[dict]) -> tuple[list[dict], dict[int, list[dict]]]:
    """Split nested children out of a payload for POST /v1/pages (flat only).
    Returns (flat_blocks, {top_index: kids}). Does NOT mutate the input plan."""
    flat, nested = [], {}
    for i, b in enumerate(blocks):
        flat.append({k: v for k, v in b.items() if k != "children"})
        kids = b.get("children")
        if kids:
            sub_flat, deeper = strip_nested(kids)
            if deeper:
                raise ExecutionFailure(
                    "payload nests deeper than the converter's 2-level cap",
                    stage="payload")
            nested[i] = sub_flat
    return flat, nested


# --------------------------------------------------------------------------- preview / approval

def preview_dir() -> Path:
    env = os.environ.get("NOTION_PUBLISH_PREVIEW_DIR")
    if env:
        return Path(env)
    return Path.home() / ".local" / "state" / "notion_publish" / "previews"


def approvals_dir(root: Path) -> Path:
    env = os.environ.get("NOTION_PUBLISH_APPROVALS_DIR")
    if env:
        return Path(env)
    return root / "docs" / "publish-approvals"


def save_preview(plan: dict, pdir: Path) -> Path:
    pdir.mkdir(parents=True, exist_ok=True)
    path = pdir / f"preview-{plan['plan_hash'][:12]}.json"
    payload = {"plan": plan, "plan_hash": plan["plan_hash"], "created_at": plan["created_at"]}
    path.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return path


def load_preview(path: Path) -> dict:
    if not path.is_file():
        raise Refusal(f"preview file not found: {path}")
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        raise Refusal(f"preview is not valid JSON ({e}): {path}")
    plan = data.get("plan")
    if not isinstance(plan, dict):
        raise Refusal(f"preview has no plan object: {path}")
    expected = plan_hash_of(plan)
    if data.get("plan_hash") != expected:
        raise PlanMismatch(
            f"preview integrity check failed: embedded plan_hash "
            f"{str(data.get('plan_hash'))[:12]} != recomputed {expected[:12]} — "
            f"the preview was modified after check; run check again")
    return data


# --- approval authentication (asymmetric: sign with private key, verify with public key)

# Fixed trust-anchor location, resolved from the account home. Deliberately
# NOT overridable by environment variables or arguments: the publisher must
# verify against the exact public key established by the trusted handler.
DEFAULT_KEY_DIR = Path.home() / ".config" / "notion-publish"
DEFAULT_PRIVKEY = DEFAULT_KEY_DIR / "signing_key.pem"
DEFAULT_PUBKEY = DEFAULT_KEY_DIR / "verify_key.pem"


def privkey_path() -> Path:
    """Fixed handler-only location. No environment/argument override exists."""
    return DEFAULT_PRIVKEY


def pubkey_path() -> Path:
    """Fixed verification anchor. No environment/argument override exists."""
    return DEFAULT_PUBKEY


def pubkey_fingerprint() -> str | None:
    """SHA-256 of the verification public key's DER. Included in publish and
    verify reports so Ivan/Hermes can compare it against the fingerprint
    recorded at keygen - substitution is then detectable even if attempted."""
    pub = pubkey_path()
    if not pub.is_file():
        return None
    proc = subprocess.run(
        ["openssl", "pkey", "-pubin", "-in", str(pub), "-outform", "DER"],
        capture_output=True)
    if proc.returncode != 0:
        return None
    return hashlib.sha256(proc.stdout).hexdigest()


def save_approval(path: Path, envelope: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(envelope, indent=2, ensure_ascii=False) + "\n",
                    encoding="utf-8")


def verify_approval_signature(path: Path) -> tuple[dict, dict]:
    """Load an approval envelope and verify its RSA-SHA256 signature against the
    pinned public key. Returns (envelope, payload).

    A fabricated, unsigned, tampered, wrong-key or unverifiable file is NEVER
    treated as authority: any problem raises PlanMismatch (exit 3)."""
    if not path.is_file():
        raise Refusal(f"approval file not found: {path}")
    try:
        envelope = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        raise PlanMismatch(f"approval is not valid JSON ({e}): {path}")
    payload = envelope.get("payload")
    sig_b64 = envelope.get("signature")
    if not isinstance(payload, dict) or not isinstance(sig_b64, str) or not sig_b64:
        raise PlanMismatch(
            "malformed approval envelope: expected {payload, signature} with a "
            "non-empty signature — an unsigned JSON file, a CLI argument or a "
            "prompt instruction is never an authorization")
    pub = pubkey_path()
    if not pub.is_file():
        raise Refusal(
            f"verification public key not found: {pub} — the trusted approval "
            f"handler must run 'notion_approve.py keygen' first")
    try:
        sig = base64.b64decode(sig_b64, validate=True)
    except Exception:
        raise PlanMismatch("approval signature is not valid base64 — refusing")
    data = canonical_json(payload).encode("utf-8")
    with tempfile.TemporaryDirectory(prefix="np-approval-") as td:
        dfile, sfile = Path(td) / "data", Path(td) / "sig"
        dfile.write_bytes(data)
        sfile.write_bytes(sig)
        proc = subprocess.run(
            ["openssl", "dgst", "-sha256", "-verify", str(pub),
             "-signature", str(sfile), str(dfile)],
            capture_output=True, text=True)
    if proc.returncode != 0:
        detail = ((proc.stderr or proc.stdout) or "").strip()[:200]
        raise PlanMismatch(
            "approval signature verification FAILED — this file was not produced "
            f"by the trusted approval handler holding the signing key, or it was "
            f"modified after signing (openssl: {detail})")
    return envelope, payload


def approval_expiry_check(payload: dict) -> None:
    """Reject expired authorizations (every approval carries a signed expiry)."""
    exp = payload.get("expires_at")
    try:
        exp_dt = datetime.fromisoformat(str(exp))
    except (TypeError, ValueError):
        raise PlanMismatch(f"approval carries no valid expiry (expires_at={exp!r}) — refusing")
    if exp_dt.tzinfo is None:
        exp_dt = exp_dt.replace(tzinfo=timezone.utc)
    if datetime.now(timezone.utc) > exp_dt:
        raise PlanMismatch(
            f"approval expired at {exp} — expired authorizations are rejected; "
            "obtain a fresh approval from Ivan")


def consumed_registry_path(root: Path) -> Path:
    """Fixed location beside the approvals. No environment or flag override:
    a publish run must not be able to re-point its own consumption records."""
    return root / "docs" / "publish-approvals" / "consumed-approvals.json"


def approval_already_consumed(approval_id: str, envelope: dict, root: Path) -> str | None:
    """First consumption witness: the envelope's mutable used-flag plus the
    append-only consumed-approvals registry (both written only by publish)."""
    if envelope.get("used"):
        return "the approval file is marked used"
    path = consumed_registry_path(root)
    if path.is_file():
        try:
            reg = json.loads(path.read_text(encoding="utf-8"))
        except json.JSONDecodeError as e:
            raise Refusal(
                f"consumed-approvals registry is corrupt ({e}): {path} — restore "
                f"it before publishing (fail-closed: never publish on doubt)")
        ids = [c.get("approval_id") for c in reg.get("consumed", [])]
        if approval_id in ids:
            return "the approval id is listed in the consumed-approvals registry"
    return None


def register_consumed(approval_id: str, plan_hash: str, root: Path) -> None:
    path = consumed_registry_path(root)
    reg = {"version": 1, "consumed": []}
    if path.is_file():
        reg = json.loads(path.read_text(encoding="utf-8"))
    if not any(c.get("approval_id") == approval_id for c in reg.get("consumed", [])):
        reg.setdefault("consumed", []).append({
            "approval_id": approval_id,
            "plan_hash": plan_hash,
            "consumed_at": now_iso(),
        })
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(reg, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    os.replace(tmp, path)


def approval_in_ledger_history(approval_id: str, root: Path) -> bool:
    """Third consumption witness: approval ids recorded in the CANONICAL git
    ledger (always docs/publish-ledger.json — never a caller-chosen path or an
    environment-selected file)."""
    ledger = load_ledger(default_ledger_path(root))
    for entry in ledger.get("entries", {}).values():
        for h in entry.get("history", []):
            if h.get("approval_id") == approval_id:
                return True
    return False


# --------------------------------------------------------------------------- verification

def compare_fingerprints(expected: list[dict], actual: list[dict]) -> dict:
    mismatches = []
    n = max(len(expected), len(actual))
    for i in range(n):
        e = expected[i] if i < len(expected) else None
        a = actual[i] if i < len(actual) else None
        if e != a:
            mismatches.append({"index": i, "expected": e, "actual": a})
            if len(mismatches) >= 20:
                break
    return {
        "result": "match" if not mismatches else "mismatch",
        "expected_blocks": len(expected),
        "actual_blocks": len(actual),
        "mismatches": mismatches,
    }


# --------------------------------------------------------------------------- commands

def cmd_check(args) -> int:
    root = repo_root()
    vfp = pubkey_fingerprint()   # guaranteed present in check reports too
    plan = build_plan(args, root)
    ppath = save_preview(plan, Path(args.preview_dir) if args.preview_dir else preview_dir())

    report = plan["conversion_report"]
    unsup = len(report["unsupported"])
    subs = len(report["substitutions"])

    if args.json:
        out = {
            "status": "ok",
            "verification_key_fingerprint": vfp,
            "operation": plan["operation"],
            "plan_hash": plan["plan_hash"],
            "preview_path": str(ppath),
            "artifact_path": plan["artifact_path"],
            "git_commit_sha": plan["git_commit_sha"],
            "title": plan["title"],
            "destination": plan["destination"],
            "target_page_id": plan["target_page_id"],
            "block_count": plan["block_count"],
            "unsupported_count": unsup,
            "substitution_count": subs,
            "diff_summary": plan["diff_summary"],
            "warnings": plan["warnings"],
            "skip_reason": plan["skip_reason"],
        }
        print(json.dumps(out, indent=2, ensure_ascii=False))
        return 0

    print(f"DRY RUN — no Notion writes were performed.")
    print(f"  operation   : {plan['operation']}"
          + (f" (mode={plan['mode']})" if plan["operation"] == "update" else ""))
    print(f"  artifact    : {plan['artifact_path']}")
    print(f"  commit      : {plan['git_commit_sha']}")
    print(f"  title       : {plan['title']}")
    print(f"  destination : {plan['destination']['type']} {plan['destination']['id']}")
    if plan["target_page_id"]:
        print(f"  target page : {plan['target_page_id']}")
    print(f"  blocks      : {plan['block_count']} "
          f"(supported: {sum(report['supported'].values())}, "
          f"substitutions: {subs}, unsupported: {unsup})")
    if plan["diff_summary"]:
        d = plan["diff_summary"]
        print(f"  diff        : +{d['added']} / -{d['removed']} lines "
              f"(full diff is inside the preview file)")
    for w in plan["warnings"]:
        print(f"  warning     : {w}")
    for e in report["unsupported"]:
        print(f"  UNSUPPORTED : {e['type']} at line {e['line']} — {e['reason'][:100]}")
    for e in report["substitutions"][:10]:
        print(f"  substituted : {e['type']} at line {e['line']} — {e['action'][:100]}")
    if unsup:
        print(f"\n  ⚠ {unsup} unsupported element(s) will be MISSING from the Notion page.")
        print("    Publishing requires --acknowledge-unsupported on the approval.")
    if plan["skip_reason"]:
        print(f"\n  SKIP: {plan['skip_reason']}")
    print(f"\n  preview : {ppath}")
    print(f"  plan_hash: {plan['plan_hash']}")
    print(f"  key fingerprint (verify against your keygen record): {vfp}")
    print("\nNext: present this preview to Ivan. Only after his explicit approval,")
    print("the trusted approval handler (which holds the signing key) runs:")
    print(f"  python3 tools/publish/notion_approve.py sign --preview {ppath}")
    print("(this tool has no approval capability by design)")
    return 0


def execute_write(client: NotionClient, plan: dict, journal: AttemptJournal,
                  approval_id: str, preview_path: str) -> dict:
    """Perform the Notion write for an approved plan, journaling every step.

    Partial-publication recovery contract:
    - payload shape is validated LOCALLY before any journal write or API call;
    - the page id is journaled the instant a create succeeds, before any
      nested push, and is preserved even if a later append fails;
    - each nested append is journaled start/done/failed individually;
    - a failure NEVER recreates the page and NEVER retries: it reports the
      preserved page id and leaves the attempt blocking until `reconcile`.
    """
    op, mode = plan["operation"], plan["mode"]
    blocks = plan["blocks"]

    # --- pre-flight local validation (no journal entry, no network yet) ----
    if op == "create":
        flat, nested = strip_nested(blocks)
        validate_block_shape("POST /v1/pages children", flat, allow_nested=False)
        for idx, kids in nested.items():
            validate_block_shape(f"PATCH nested[{idx}]", kids, allow_nested=False)
    elif op == "update":
        validate_block_shape("PATCH /v1/blocks/{id}/children", blocks,
                             allow_nested=True)
        flat, nested = None, None
    else:
        raise ExecutionFailure(f"cannot execute operation '{op}'", stage="payload")

    attempt_id = journal.begin(plan, approval_id, preview_path)
    try:
        if op == "create":
            page = client.create_page(plan["destination"]["id"], plan["title"], flat)
            journal.set_page_id(attempt_id, page["id"])   # preserved immediately
            journal.step(attempt_id, "create_page", "done", block_count=len(flat))
            if nested:
                tops = client.get_children_page(page["id"])
                for idx in sorted(nested):
                    if idx >= len(tops):
                        raise ExecutionFailure(
                            f"page {page['id']} created but top-level block {idx} "
                            f"missing on read-back", stage="write",
                            page_id=page["id"], attempt_id=attempt_id)
                    journal.step(attempt_id, f"append_nested_{idx}", "start",
                                 parent_block_id=tops[idx]["id"],
                                 child_count=len(nested[idx]))
                    try:
                        client.append_children(tops[idx]["id"], nested[idx])
                    except ExecutionFailure as e:
                        journal.step(attempt_id, f"append_nested_{idx}", "failed",
                                     error=str(e)[:300])
                        raise ExecutionFailure(
                            f"page {page['id']} WAS CREATED AND PRESERVED; nested "
                            f"append for top-level block {idx} failed: {e}. The page "
                            f"will NOT be recreated and nothing is auto-retried — "
                            f"after Ivan's review run `reconcile --attempt "
                            f"{attempt_id}` (read-only), then a fresh check and a "
                            f"new signed approval are required.", stage="write",
                            page_id=page["id"], attempt_id=attempt_id)
                    journal.step(attempt_id, f"append_nested_{idx}", "done")
            return {"page_id": page["id"], "url": page.get("url"), "mode": "create",
                    "attempt_id": attempt_id}

        # update: PATCH accepts one nested level directly; append-first, then
        # archive ONLY the pre-existing blocks (snapshot taken BEFORE the append,
        # so replace-mode can never archive the freshly appended content).
        page_id = plan["target_page_id"]
        journal.set_page_id(attempt_id, page_id)
        old_children = client.get_children_page(page_id)   # pre-append snapshot
        journal.step(attempt_id, "append_new", "start", mode=mode,
                     block_count=len(blocks), preexisting=len(old_children))
        try:
            client.append_children(page_id, blocks)
        except ExecutionFailure as e:
            journal.step(attempt_id, "append_new", "failed", error=str(e)[:300])
            raise ExecutionFailure(
                f"partial append on preserved page {page_id}: {e}. Nothing was "
                f"archived and the page is NOT recreated — run `reconcile --attempt "
                f"{attempt_id}` after Ivan's review; any further write needs a new "
                f"signed approval.", stage="write", page_id=page_id,
                attempt_id=attempt_id)
        journal.step(attempt_id, "append_new", "done")
        if mode == "replace":
            archived = 0
            for old in old_children:
                if not old.get("archived"):
                    client.archive_block(old["id"])
                    archived += 1
            journal.step(attempt_id, "archive_old", "done", count=archived)
        page = client.get_page(page_id)
        return {"page_id": page_id, "url": page.get("url"),
                "mode": f"update-{mode}", "attempt_id": attempt_id}
    except ExecutionFailure as e:
        journal.finish(attempt_id, "failed_partial", error=str(e),
                       requires_reconciliation=True)
        if e.attempt_id is None:
            e.attempt_id = attempt_id
        raise
    except Exception as e:  # unexpected: journal it, never auto-retry
        journal.finish(attempt_id, "failed_partial",
                       error=f"{type(e).__name__}: {e}",
                       requires_reconciliation=True)
        setattr(e, "attempt_id", attempt_id)
        raise


def cmd_publish(args) -> int:
    root = repo_root()
    stage = "load_inputs"
    approval_consumed = False
    vfp = pubkey_fingerprint()   # guaranteed present in every publish report
    try:
        pv = load_preview(Path(args.preview))

        # ---- approval validation (no writes yet) --------------------------
        # Proof of authorization = a valid RSA-SHA256 signature over the payload
        # by the trusted handler's private key. CLI arguments, prompt text and
        # unsigned JSON are never authority.
        stage = "validate_approval"
        envelope, approval = verify_approval_signature(Path(args.approval))
        approval_id = approval.get("approval_id")
        if not isinstance(approval_id, str) or not approval_id:
            raise PlanMismatch("signed approval payload carries no approval_id — refusing")
        consumed_reason = approval_already_consumed(approval_id, envelope, root)
        if consumed_reason:
            raise PlanMismatch(
                f"approval already consumed ({consumed_reason}) — each approval "
                f"authorizes exactly one publication attempt (including retries "
                f"after a failed write). Obtain a fresh approval from Ivan.")
        if approval.get("approved_by", "") != "ivan":
            raise PlanMismatch("signed approval identity is not Ivan — refusing")
        approval_expiry_check(approval)
        if approval_in_ledger_history(approval_id, root):
            raise PlanMismatch(
                "approval id already appears in the publishing ledger history — "
                "approvals are strictly single-use; obtain a fresh approval from Ivan")

        stage = "recompute_plan"
        fresh = build_plan(args, root, hint=pv["plan"])
        if fresh["operation"] == "skip":
            raise Refusal(f"nothing to publish: {fresh['skip_reason']}")

        checks = [
            ("plan_hash", approval.get("plan_hash"), fresh["plan_hash"]),
            ("preview plan_hash", pv.get("plan_hash"), fresh["plan_hash"]),
            ("artifact_path", approval.get("artifact_path"), fresh["artifact_path"]),
            ("git_commit_sha", approval.get("git_commit_sha"), fresh["git_commit_sha"]),
            ("git_blob_sha", approval.get("git_blob_sha"), fresh["git_blob_sha"]),
            ("content_sha256", approval.get("content_sha256"), fresh["content_sha256"]),
            ("operation", approval.get("operation"), fresh["operation"]),
            ("mode", approval.get("mode"), fresh["mode"]),
            ("destination_id", approval.get("destination_id"), fresh["destination"]["id"]),
            ("target_page_id", approval.get("target_page_id"), fresh["target_page_id"]),
        ]
        mismatches = [f"{name}: approved={a!r} current={b!r}"
                      for name, a, b in checks if a != b]
        if mismatches:
            raise PlanMismatch(
                "approval no longer matches the current publication plan — it is "
                "invalidated (any change to source, commit, destination or proposed "
                "content requires a new approval): " + "; ".join(mismatches))

        unsup = fresh["conversion_report"]["unsupported"]
        if unsup and not approval.get("acknowledge_unsupported"):
            raise PlanMismatch(
                f"plan contains {len(unsup)} unsupported element(s) but the approval "
                f"does not acknowledge them — refusing so nothing is dropped silently")

        # ---- consume approval BEFORE the write -----------------------------
        stage = "consume_approval"
        envelope["used"] = True
        envelope["consumed_at"] = now_iso()
        envelope["consumed_by_operation"] = {
            "artifact_path": fresh["artifact_path"],
            "operation": fresh["operation"],
            "plan_hash": fresh["plan_hash"],
        }
        save_approval(Path(args.approval), envelope)
        approval_consumed = True
        register_consumed(approval_id, approval.get("plan_hash"), root)

        # ---- write ---------------------------------------------------------
        stage = "write"
        token = load_token(getattr(args, "token_file", None))
        client = NotionClient(token)
        journal = AttemptJournal(root)
        result = execute_write(client, fresh, journal, approval["approval_id"],
                               str(args.preview))
        attempt_id = result.get("attempt_id")

        # ---- verify (read-back) -------------------------------------------
        stage = "verify"
        expected_fp = fingerprint(payload_to_canonical(fresh["blocks"]))
        actual_fp = fingerprint(client.fetch_tree(result["page_id"]))
        verification = compare_fingerprints(expected_fp, actual_fp)
        verification["verified_at"] = now_iso()
        verification["method"] = "readback-structural-fingerprint"

        # journal: verification outcome is the attempt's final state
        if verification["result"] == "match":
            journal.finish(attempt_id, "completed", requires_reconciliation=False)
        else:
            journal.finish(attempt_id, "failed_verification",
                           error="read-back mismatch",
                           requires_reconciliation=True)

        report = {
            "status": "published" if fresh["operation"] == "create" else "updated",
            "operation": fresh["operation"],
            "mode": fresh["mode"],
            "artifact_path": fresh["artifact_path"],
            "git_commit_sha": fresh["git_commit_sha"],
            "plan_hash": fresh["plan_hash"],
            "approval_id": approval["approval_id"],
            "attempt_id": attempt_id,
            "verification_key_fingerprint": vfp,
            "approval_consumed": True,
            "page_id": result["page_id"],
            "page_url": result["url"],
            "verification": verification,
            "unsupported_count": len(unsup),
            "substitution_count": len(fresh["conversion_report"]["substitutions"]),
            "warnings": fresh["warnings"],
            "requires_new_approval": False,
            "error": None,
        }

        if verification["result"] != "match":
            report["status"] = "failed_verification"
            report["requires_new_approval"] = True  # a write happened; retry needs approval
            report["ledger_updated"] = False
            print(json.dumps(report, indent=2, ensure_ascii=False))
            return 4

        # ---- ledger update (only after successful verification) ------------
        stage = "ledger"
        try:
            ledger_path = default_ledger_path(root)
            ledger = load_ledger(ledger_path)
            entry = ledger["entries"].get(fresh["artifact_path"], {
                "artifact_path": fresh["artifact_path"],
                "title": fresh["title"],
                "history": [],
            })
            entry.update({
                "notion_page_id": result["page_id"],
                "notion_url": result["url"],
                "current_git_commit_sha": fresh["git_commit_sha"],
                "current_git_blob_sha": fresh["git_blob_sha"],
                "status": "published",
                "verification": {
                    "result": "match",
                    "verified_at": verification["verified_at"],
                    "checked_blocks": verification["expected_blocks"],
                },
                "updated_at": now_iso(),
            })
            entry["history"].append({
                "at": now_iso(),
                "operation": fresh["operation"],
                "mode": fresh["mode"],
                "git_commit_sha": fresh["git_commit_sha"],
                "plan_hash": fresh["plan_hash"],
                "approval_id": approval["approval_id"],
                "verification": "match",
            })
            ledger["entries"][fresh["artifact_path"]] = entry
            save_ledger(ledger_path, ledger)
            report["ledger_updated"] = True
            report["ledger_path"] = str(ledger_path)
        except Exception as e:  # local file problem: report, do not hide
            report["ledger_updated"] = False
            report["ledger_error"] = str(e)

        print(json.dumps(report, indent=2, ensure_ascii=False))
        return 0

    except (Refusal, PlanMismatch) as e:
        report = {
            "status": "refused",
            "verification_key_fingerprint": vfp,
            "stage": stage,
            "error": str(e),
            "approval_consumed": approval_consumed,
            "requires_new_approval": approval_consumed,
            "ledger_updated": False,
            "writes_performed": False,
        }
        print(json.dumps(report, indent=2, ensure_ascii=False))
        log(f"REFUSED ({e.code}): {e}")
        return e.code
    except ExecutionFailure as e:
        report = {
            "status": "failed",
            "verification_key_fingerprint": vfp,
            "stage": e.stage,
            "attempt_id": getattr(e, "attempt_id", None),
            "page_id": getattr(e, "page_id", None),
            "requires_reconciliation": getattr(e, "attempt_id", None) is not None,
            "error": str(e),
            "approval_consumed": approval_consumed,
            "requires_new_approval": approval_consumed,
            "ledger_updated": False,
            "writes_performed": stage == "write",
            "no_automatic_retry": True,
        }
        print(json.dumps(report, indent=2, ensure_ascii=False))
        log(f"FAILED at stage {e.stage}: {e}")
        return 1
    except Exception as e:  # unexpected: still report, never retry
        report = {
            "status": "failed",
            "verification_key_fingerprint": vfp,
            "stage": stage,
            "attempt_id": getattr(e, "attempt_id", None),
            "page_id": getattr(e, "page_id", None),
            "requires_reconciliation": getattr(e, "attempt_id", None) is not None,
            "error": f"{type(e).__name__}: {e}",
            "approval_consumed": approval_consumed,
            "requires_new_approval": approval_consumed,
            "ledger_updated": False,
            "no_automatic_retry": True,
        }
        print(json.dumps(report, indent=2, ensure_ascii=False))
        log(f"UNEXPECTED FAILURE at stage {stage}: {type(e).__name__}: {e}")
        return 1


def cmd_verify(args) -> int:
    root = repo_root()
    pv = load_preview(Path(args.preview))
    plan = pv["plan"]
    if plan.get("operation") == "skip":
        raise Refusal("nothing to verify: plan operation is 'skip'")
    target = plan.get("target_page_id")
    token = load_token(getattr(args, "token_file", None))
    client = NotionClient(token)
    if not target:
        # a create: locate the page by title (read-only)
        candidates = [c for c in client.search_by_title(plan["title"])
                      if c.get("parent") == plan["destination"]["id"]]
        if not candidates:
            print(json.dumps({"status": "not_found",
                              "error": "page not found by title under the parent; "
                                       "run check again",
                              "verification_key_fingerprint": pubkey_fingerprint()},
                             indent=2))
            return 4
        target = candidates[0]["id"]
    expected_fp = fingerprint(payload_to_canonical(plan["blocks"]))
    actual_fp = fingerprint(client.fetch_tree(target))
    verification = compare_fingerprints(expected_fp, actual_fp)
    verification["page_id"] = target
    verification["verified_at"] = now_iso()
    verification["method"] = "readback-structural-fingerprint"
    out = {"status": "verified" if verification["result"] == "match" else "mismatch",
           "verification": verification, "ledger_updated": False,
           "verification_key_fingerprint": pubkey_fingerprint()}
    print(json.dumps(out, indent=2, ensure_ascii=False))
    return 0 if verification["result"] == "match" else 4


def cmd_ledger(args) -> int:
    root = repo_root()
    path = Path(args.ledger_path) if args.ledger_path else default_ledger_path(root)
    ledger = load_ledger(path)
    print(json.dumps(ledger, indent=2, ensure_ascii=False))
    return 0


# --------------------------------------------------------------------------- cli

def cmd_reconcile(args) -> int:
    """READ-ONLY reconciliation of an unfinished publication attempt.

    Never writes to Notion. Marks the attempt 'reconciled' (so check may plan
    an UPDATE against the preserved page) or records that no page was ever
    created. --abandon discards the gate on Ivan's explicit instruction.
    """
    root = repo_root()
    journal = AttemptJournal(root)
    entry = journal.find(args.attempt)
    if not entry:
        raise Refusal(f"attempt '{args.attempt}' not found (exact id or unique "
                      f"prefix required): {journal.path}")
    aid = entry["attempt_id"]
    terminal_states = {"completed", "abandoned", "no_page_found", "reconciled"}

    if args.abandon:
        if entry.get("status") == "completed":
            raise Refusal("attempt already completed — nothing to abandon")
        journal.mark(aid, status="abandoned", requires_reconciliation=False,
                     abandoned_at=now_iso(),
                     note="abandoned on Ivan's explicit instruction; any partial "
                          "page stays as-is and normal search-adoption handles it "
                          "on the next check")
        out = {"status": "abandoned", "attempt_id": aid,
               "page_id": entry.get("page_id"), "writes_performed": False}
        print(json.dumps(out, indent=2) if args.json else
              f"attempt {aid} abandoned — no Notion writes were made")
        return 0

    if entry.get("status") in ("completed", "abandoned", "no_page_found"):
        raise Refusal(f"attempt is already in terminal state "
                      f"'{entry.get('status')}' — nothing to reconcile")

    token = load_token(getattr(args, "token_file", None))
    client = NotionClient(token)
    observed: dict = {}
    page_id = entry.get("page_id")

    if not page_id:
        # nothing journaled as created: confirm via title search under parent
        parent = (entry.get("destination") or {}).get("id")
        cands = [c for c in client.search_by_title(entry.get("title") or "")
                 if c.get("parent") == parent]
        observed["search_candidates"] = cands
        if not cands:
            journal.mark(aid, status="no_page_found",
                         requires_reconciliation=False, reconciled_at=now_iso(),
                         observed=observed,
                         note="read-only reconciliation: this attempt never "
                              "created a page — a fresh check may create anew")
            out = {"status": "no_page_found", "attempt_id": aid,
                   "observed": observed, "writes_performed": False}
            print(json.dumps(out, indent=2) if args.json else
                  f"attempt {aid}: no page was ever created — gate cleared, "
                  f"no Notion writes were made")
            return 0
        if len(cands) > 1:
            out = {"status": "blocked", "attempt_id": aid,
                   "reason": "multiple candidate pages found — Ivan must decide "
                             "(re-run with --abandon only if he says so)",
                   "observed": observed, "writes_performed": False}
            print(json.dumps(out, indent=2))
            return 3
        page_id = cands[0]["id"]
        journal.mark(aid, page_id=page_id)
        entry = journal.find(aid)

    # observe the preserved page (reads only)
    try:
        page = client.get_page(page_id)
        tree = client.fetch_tree(page_id)
    except ExecutionFailure as e:
        observed["error"] = str(e)[:300]
        out = {"status": "blocked", "attempt_id": aid, "page_id": page_id,
               "reason": "preserved page could not be read — Ivan must decide",
               "observed": observed, "writes_performed": False}
        print(json.dumps(out, indent=2))
        return 3
    observed.update({
        "page_exists": True,
        "page_title": page_title(page),
        "top_level_blocks": sum(1 for b in fingerprint(tree) if b["depth"] == 0),
        "total_blocks": len(fingerprint(tree)),
        "fingerprint_sha256": sha256_hex(canonical_json(fingerprint(tree))),
    })

    plan_cmp = None
    pv_path = entry.get("preview_path")
    if pv_path and Path(pv_path).is_file():
        try:
            pv = load_preview(Path(pv_path))
            expected = fingerprint(payload_to_canonical(pv["plan"]["blocks"]))
            exp_top = [(b["type"], b["text"]) for b in expected if b["depth"] == 0]
            act_fp = fingerprint(tree)
            act_top = [(b["type"], b["text"]) for b in act_fp if b["depth"] == 0]
            plan_cmp = {
                "expected_top_level": len(exp_top),
                "actual_top_level": len(act_top),
                "top_level_match": exp_top == act_top,
                "expected_total": len(expected),
                "actual_total": len(act_fp),
                "content_match": expected == act_fp,
            }
        except Exception as e:
            plan_cmp = {"error": f"{type(e).__name__}: {e}"}

    journal.mark(aid, status="reconciled", requires_reconciliation=False,
                 reconciled_at=now_iso(), observed=observed,
                 plan_comparison=plan_cmp)
    out = {"status": "reconciled", "attempt_id": aid, "page_id": page_id,
           "observed": observed, "plan_comparison": plan_cmp,
           "writes_performed": False,
           "next": "re-run check — it will target the preserved page as an "
                   "update (never a recreate); a NEW signed approval is required "
                   "before any publish"}
    if args.json:
        print(json.dumps(out, indent=2))
    else:
        print(f"attempt {aid} reconciled against preserved page {page_id}")
        print(f"  observed: {observed}")
        print(f"  plan comparison: {plan_cmp}")
        print("  no Notion writes were made")
    return 0


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(
        prog="notion_publish.py",
        description="Git -> Notion publishing with per-publication approval enforcement.",
    )
    sub = p.add_subparsers(dest="command", required=True)

    def common(sp, with_artifact: bool):
        if with_artifact:
            sp.add_argument("--artifact", required=True,
                            help="artifact path relative to the repository root")
        sp.add_argument("--preview-dir", default=None, help="override preview directory")
        sp.add_argument("--token-file", default=None,
                        help="override token file (default ~/.codex/notion_token; "
                             "never pass the token itself)")
        sp.add_argument("--json", action="store_true", help="machine-readable stdout")

    sp = sub.add_parser("check", help="dry-run preview; reads Notion, never writes")
    common(sp, with_artifact=True)
    sp.add_argument("--title", default=None, help="page title (default: frontmatter/first H1)")
    sp.add_argument("--parent", default=None, help="parent page id for creation")
    sp.add_argument("--page-id", default=None, help="existing page id to update")
    sp.add_argument("--mode", choices=["replace", "append"], default="replace",
                    help="update mode (default replace; full diff is always shown first)")
    sp.set_defaults(func=cmd_check)

    sp = sub.add_parser("publish", help="execute a Notion write (approval required)")
    sp.add_argument("--preview", required=True)
    sp.add_argument("--approval", required=True,
                    help="signed approval envelope produced by notion_approve.py sign")
    common(sp, with_artifact=False)
    sp.set_defaults(func=cmd_publish)

    sp = sub.add_parser("verify", help="read back and compare (no writes)")
    sp.add_argument("--preview", required=True)
    common(sp, with_artifact=False)
    sp.set_defaults(func=cmd_verify)

    sp = sub.add_parser(
        "reconcile",
        help="READ-ONLY reconciliation of an unfinished publication attempt "
             "(required before check/publish after a partial write)")
    sp.add_argument("--attempt", required=True,
                    help="attempt id (or unique prefix) from the failure report")
    sp.add_argument("--abandon", action="store_true",
                    help="explicitly discard the attempt (still zero Notion writes)")
    sp.add_argument("--token-file", default=None)
    sp.add_argument("--json", action="store_true")
    sp.set_defaults(func=cmd_reconcile)

    sp = sub.add_parser("ledger", help="print the publishing ledger")
    sp.add_argument("--ledger-path", default=None,
                    help="READ-ONLY display of an alternate ledger file. Never "
                         "affects check/publish/verify, which always use "
                         "docs/publish-ledger.json")
    sp.set_defaults(func=cmd_ledger)
    return p


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    try:
        return args.func(args)
    except Refusal as e:
        if getattr(args, "json", False):
            print(json.dumps({"status": "refused", "error": str(e),
                              "verification_key_fingerprint": pubkey_fingerprint(),
                              "writes_performed": False}, indent=2))
        log(f"REFUSED: {e}")
        return e.code
    except PlanMismatch as e:
        if getattr(args, "json", False):
            print(json.dumps({"status": "refused", "error": str(e),
                              "verification_key_fingerprint": pubkey_fingerprint(),
                              "writes_performed": False}, indent=2))
        log(f"MISMATCH: {e}")
        return e.code
    except ExecutionFailure as e:
        if getattr(args, "json", False):
            print(json.dumps({"status": "failed", "stage": e.stage, "error": str(e),
                              "verification_key_fingerprint": pubkey_fingerprint()},
                             indent=2))
        log(f"FAILED: {e}")
        return 1


if __name__ == "__main__":
    sys.exit(main())
