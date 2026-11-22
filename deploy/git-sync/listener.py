#!/usr/bin/env python3
"""Git webhook listener — main -> VPS/Hermes synchronization (Gate 5).

Implements architecture handoff section 6:
  verify signature -> reject unexpected repo/ref -> dedupe by delivery id ->
  queue -> single serialized sync worker -> fetch authoritative main ->
  recovery point -> reconcile hermes/work without discarding work ->
  record outcome. Conflicts pause and notify; nothing is force-pushed,
  reset, or discarded.

Security: HMAC-SHA256 signature check (constant-time), secrets read from a
0600 file and never logged, listener binds 127.0.0.1 only (Caddy fronts it).

Manual catch-up (no webhook):  python3 listener.py --sync-now
"""
import argparse
import fcntl
import hashlib
import hmac
import json
import os
import queue
import subprocess
import sys
import threading
import time
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

LISTEN_HOST = "127.0.0.1"           # never bind 0.0.0.0 — Caddy is the only front door
LISTEN_PORT = 9876
SECRET_FILE = os.environ.get(
    "GIT_SYNC_SECRET_FILE", os.path.expanduser("~/.config/git-sync/webhook-secret"))
STATE_DIR = os.environ.get(
    "GIT_SYNC_STATE_DIR", os.path.expanduser("~/.local/state/git-sync"))
REPO_DIR = os.environ.get("GIT_SYNC_REPO", "/home/ubuntu/product-workspace")
EXPECTED_REPO = "ivanbayuf/product-workspace"
EXPECTED_REF = "refs/heads/main"
MAX_BODY = 5 * 1024 * 1024
BACKUP_KEEP = 10                    # recovery points retained (open item: retention)

SEEN_FILE = os.path.join(STATE_DIR, "seen-deliveries")
SEEN_LOCK = os.path.join(STATE_DIR, "seen.lock")
LAST_SYNC_FILE = os.path.join(STATE_DIR, "last-synced-commit")
LOG_FILE = os.path.join(STATE_DIR, "sync.log")
NOTIFY_DIR = os.path.join(STATE_DIR, "notifications")
SYNC_LOCK = os.path.join(STATE_DIR, "sync.lock")   # serializes syncs across instances

_queue = queue.Queue()
_secret = None


# ---------------------------------------------------------------- helpers
def utcnow():
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def log(line):
    """Append-only audit log. Never write secrets here."""
    os.makedirs(STATE_DIR, exist_ok=True)
    with open(LOG_FILE, "a") as f:
        f.write(f"{utcnow()} {line}\n")


def notify(kind, message):
    """Drop a notification file; the Hermes cron poller delivers it to chat."""
    os.makedirs(NOTIFY_DIR, exist_ok=True)
    name = f"{int(time.time())}-{kind}.txt"
    with open(os.path.join(NOTIFY_DIR, name), "w") as f:
        f.write(message)
    log(f"notify kind={kind} file={name}")


def load_secret():
    global _secret
    if _secret is not None:
        return _secret
    try:
        st = os.stat(SECRET_FILE)
        if st.st_mode & 0o077:
            log(f"ERROR secret file {SECRET_FILE} is group/world accessible — refusing")
            sys.exit(1)
        with open(SECRET_FILE) as f:
            _secret = f.read().strip()
    except FileNotFoundError:
        log(f"ERROR secret file missing: {SECRET_FILE}")
        sys.exit(1)
    if len(_secret) < 32:
        log("ERROR secret too short — refusing")
        sys.exit(1)
    return _secret


LAST_ERR = ""


def git(*args, cwd=REPO_DIR):
    """Run git; return (rc, stdout). Merge commits get a stable identity."""
    global LAST_ERR
    env = dict(os.environ)
    env.setdefault("GIT_AUTHOR_NAME", "Hermes Sync")
    env.setdefault("GIT_AUTHOR_EMAIL", "hermes-sync@localhost")
    env.setdefault("GIT_COMMITTER_NAME", "Hermes Sync")
    env.setdefault("GIT_COMMITTER_EMAIL", "hermes-sync@localhost")
    p = subprocess.run(["git", *args], cwd=cwd, env=env,
                       capture_output=True, text=True, timeout=120)
    LAST_ERR = p.stderr.strip()
    return p.returncode, p.stdout.strip()


def sha_exists(sha):
    return git("cat-file", "-e", f"{sha}^{{commit}}")[0] == 0


# ------------------------------------------------------- dedupe (at-most-once)
def already_seen(delivery_id):
    """True if this GitHub delivery id was processed before. Check-and-mark
    is atomic under an flock, so concurrent duplicates collapse to one."""
    os.makedirs(STATE_DIR, exist_ok=True)
    with open(SEEN_LOCK, "w") as lk:
        fcntl.flock(lk, fcntl.LOCK_EX)
        seen = set()
        if os.path.exists(SEEN_FILE):
            with open(SEEN_FILE) as f:
                seen = set(line.strip() for line in f if line.strip())
        if delivery_id in seen:
            return True
        with open(SEEN_FILE, "a") as f:
            f.write(delivery_id + "\n")
        return False


# ------------------------------------------------------------ sync worker
def do_sync(reason):
    """Serialized reconcile of hermes/work with origin/main.
    Invariants: fetch first (never trust the payload), recovery point before
    any mutation, no force-push, no reset, no clean, conflict -> abort+pause."""
    with open(SYNC_LOCK, "w") as lk:
        fcntl.flock(lk, fcntl.LOCK_EX)
        return _sync_locked(reason)


def _sync_locked(reason):
    rc, _ = git("fetch", "origin", "main")
    if rc != 0:
        detail = LAST_ERR.splitlines()[0] if LAST_ERR else ""
        log(f"outcome=error reason={reason} step=fetch detail={detail}")
        notify("sync-error", f"Hermes sync: git fetch origin main failed ({reason}). See {LOG_FILE}")
        return "error"

    rc, new_head = git("rev-parse", "origin/main")
    if rc != 0:
        log(f"outcome=error reason={reason} step=rev-parse origin/main")
        return "error"

    last = ""
    if os.path.exists(LAST_SYNC_FILE):
        with open(LAST_SYNC_FILE) as f:
            last = f.read().strip()
    if new_head == last:
        log(f"outcome=idempotent-skip reason={reason} commit={new_head[:7]}")
        return "skipped"

    rc, wt_branch = git("rev-parse", "--abbrev-ref", "HEAD")
    if wt_branch == "hermes/work":
        log("outcome=paused reason=shared-worktree-on-hermes/work")
        notify("sync-paused",
               "Hermes sync paused: the shared clone has hermes/work checked out "
               "(a worker may be active). Switch it to main and re-run sync.")
        return "paused"

    # Recovery point: local backup ref at the current hermes/work head.
    rc, wt_head = git("rev-parse", "hermes/work")
    if rc != 0:
        log("outcome=error reason=no-local-hermes-work")
        return "error"
    ts = int(time.time())
    backup = f"backup/pre-sync-{ts}"
    git("update-ref", f"refs/heads/{backup}", wt_head)
    rc, refs = git("for-each-ref", "--sort=-creatordate",
                   "--format=%(refname)", "refs/heads/backup/")
    if rc == 0:
        for stale in refs.splitlines()[BACKUP_KEEP:]:
            git("update-ref", "-d", stale)

    # Dedicated worktree so the shared clone's checked-out tree is never touched.
    worktree = os.path.join(STATE_DIR, "worktree")
    if not os.path.exists(worktree):
        rc, _ = git("worktree", "add", worktree, "hermes/work")
        if rc != 0:
            log("outcome=error reason=worktree-add-failed")
            notify("sync-error", "Hermes sync: could not create sync worktree. See log.")
            return "error"

    # Reconcile: merge origin/main INTO hermes/work (never the reverse).
    rc, out = git("merge", "--no-edit", "origin/main", cwd=worktree)
    if rc != 0:
        git("merge", "--abort", cwd=worktree)   # leave BOTH sides intact
        log(f"outcome=conflict reason={reason} main={new_head[:7]} "
            f"hermes/work={wt_head[:7]} detail={out.splitlines()[-1] if out else ''}")
        notify("sync-conflict",
               f"Hermes sync PAUSED: merge conflict between main ({new_head[:7]}) "
               f"and hermes/work ({wt_head[:7]}). No work was discarded — both "
               f"sides preserved, backup ref {backup} created. Needs your decision.")
        return "conflict"

    rc, merged = git("rev-parse", "HEAD", cwd=worktree)
    if rc != 0:
        return "error"

    # Publish the reconciled branch (fast-forward only; pre-push hook also guards).
    rc, _ = git("push", "origin", "hermes/work", cwd=worktree)
    if rc != 0:
        log(f"outcome=error reason=push-failed commit={merged[:7]}")
        notify("sync-error", f"Hermes sync: reconciled locally but push to hermes/work failed. See log.")
        return "error"

    with open(LAST_SYNC_FILE, "w") as f:
        f.write(new_head + "\n")
    log(f"outcome=synced reason={reason} old={wt_head[:7]} main={new_head[:7]} "
        f"merged={merged[:7]} backup={backup}")
    return "synced"


# ------------------------------------------------------------- HTTP layer
class Handler(BaseHTTPRequestHandler):
    def log_message(self, *a):        # default server log goes to stderr; ours to file
        pass

    def _reply(self, code, msg):
        body = json.dumps({"result": msg}).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        if self.path != "/webhooks/git":
            return self._reply(404, "not found")
        length = int(self.headers.get("Content-Length") or 0)
        if length <= 0 or length > MAX_BODY:
            return self._reply(400, "bad length")
        body = self.rfile.read(length)

        # 1. signature (constant-time compare)
        sig = self.headers.get("X-Hub-Signature-256", "")
        want = "sha256=" + hmac.new(load_secret().encode(), body, hashlib.sha256).hexdigest()
        if not sig or not hmac.compare_digest(sig, want):
            log("outcome=rejected reason=bad-signature")
            return self._reply(401, "bad signature")

        # 2. expected event / repository / ref
        event = self.headers.get("X-GitHub-Event", "")
        delivery = self.headers.get("X-GitHub-Delivery", "")
        if not delivery:
            return self._reply(400, "missing delivery id")
        if event == "ping":
            return self._reply(200, "pong")
        if event != "push":
            log(f"outcome=ignored event={event} delivery={delivery}")
            return self._reply(200, "event ignored")
        try:
            payload = json.loads(body)
        except ValueError:
            return self._reply(400, "bad json")
        if payload.get("repository", {}).get("full_name") != EXPECTED_REPO:
            log(f"outcome=rejected reason=unexpected-repo delivery={delivery}")
            return self._reply(401, "unexpected repository")
        if payload.get("ref") != EXPECTED_REF:
            log(f"outcome=ignored ref={payload.get('ref')} delivery={delivery}")
            return self._reply(200, "ref ignored")

        # 3. dedupe (at-most-once), then enqueue; respond fast
        if already_seen(delivery):
            log(f"outcome=duplicate delivery={delivery}")
            return self._reply(200, "duplicate ignored")
        _queue.put((delivery, payload.get("after", "")))
        return self._reply(200, "accepted")


def worker():
    while True:
        delivery, after = _queue.get()
        try:
            do_sync(f"delivery={delivery} after={after[:7]}")
        except Exception as e:                      # never die silently
            log(f"outcome=error reason=exception detail={type(e).__name__}: {e}")
            notify("sync-error", f"Hermes sync exception: {e}. See {LOG_FILE}")


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--sync-now", action="store_true",
                    help="run one sync immediately (manual catch-up), no HTTP")
    args = ap.parse_args()

    load_secret()                                   # fail fast at startup
    os.makedirs(STATE_DIR, exist_ok=True)
    log(f"listener starting host={LISTEN_HOST} port={LISTEN_PORT} repo={REPO_DIR}")

    if args.sync_now:
        print(do_sync("manual"))
        return

    threading.Thread(target=worker, daemon=True).start()
    server = ThreadingHTTPServer((LISTEN_HOST, LISTEN_PORT), Handler)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        log("listener stopped")


if __name__ == "__main__":
    main()
