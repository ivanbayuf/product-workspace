#!/usr/bin/env python3
"""Trusted approval handler for Notion publishing.

This is the ONLY component that can mint a publication authorization, and it
requires the RSA private signing key (default:
~/.config/notion-publish/signing_key.pem, mode 600, outside any workspace).

The publisher tool (notion_publish.py, which Codex runs) contains no approval
capability whatsoever — it can only VERIFY signatures with the public key.
Possession of the private key IS the authority to assert Ivan's approval, so
key custody must stay with the trusted handler (Hermes), never with a publisher.

Subcommands
  keygen       create the keypair (once, on the trusted handler)
  sign         create one single-use, expiring, plan-bound approval for one preview
  fingerprint  print the public key fingerprint

Usage rule: run `sign` ONLY after Ivan's explicit approval of that exact preview
in chat. A CLI argument, prompt instruction, or unsigned JSON file is never
proof of approval — only this signature is.

Exit codes: 0 ok | 2 validation refusal | 3 plan/integrity mismatch
"""
from __future__ import annotations

import argparse
import base64
import hashlib
import json
import os
import subprocess
import sys
import tempfile
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

from notion_publish import (
    DEFAULT_KEY_DIR,
    PlanMismatch,
    Refusal,
    approvals_dir,
    canonical_json,
    load_preview,
    now_iso,
    privkey_path,
    pubkey_path,
    repo_root,
    save_approval,
)

DEFAULT_TTL_HOURS = 24.0


def _openssl(*args: str) -> subprocess.CompletedProcess:
    return subprocess.run(["openssl", *args], capture_output=True, text=True)


def key_fingerprint() -> str:
    """SHA-256 of the public key DER — printed and embedded for auditability."""
    pub = pubkey_path()
    if not pub.is_file():
        raise Refusal(f"verification public key not found: {pub} — run keygen first")
    # DER is binary: run without text mode
    proc = subprocess.run(
        ["openssl", "pkey", "-pubin", "-in", str(pub), "-outform", "DER"],
        capture_output=True)
    if proc.returncode != 0:
        err = proc.stderr.decode("utf-8", "replace").strip()[:200]
        raise Refusal(f"cannot read public key {pub}: {err}")
    return hashlib.sha256(proc.stdout).hexdigest()


def _load_signing_key() -> Path:
    key = privkey_path()
    if not key.is_file():
        raise Refusal(
            f"signing private key not found: {key} — an approval can only be minted "
            f"on the trusted handler that holds the key. The publisher workflow "
            f"(Codex) has no key and therefore no way to authorize itself.")
    mode = key.stat().st_mode & 0o777
    if mode & 0o077:
        raise Refusal(
            f"signing key permissions too open ({oct(mode)}): {key} — run: chmod 600 {key}")
    return key


def cmd_keygen(args) -> int:
    key, pub = privkey_path(), pubkey_path()
    if (key.exists() or pub.exists()) and not args.force:
        raise Refusal(
            f"key material already exists at {key} / {pub} — refusing to overwrite. "
            f"Use --force ONLY to rotate (rotation invalidates every outstanding approval).")
    key.parent.mkdir(parents=True, exist_ok=True)
    os.chmod(key.parent, 0o700)
    proc = _openssl("genpkey", "-algorithm", "RSA",
                    "-pkeyopt", "rsa_keygen_bits:3072", "-out", str(key))
    if proc.returncode != 0:
        raise Refusal(f"key generation failed: {proc.stderr.strip()[:300]}")
    os.chmod(key, 0o600)
    proc = _openssl("pkey", "-in", str(key), "-pubout", "-out", str(pub))
    if proc.returncode != 0:
        raise Refusal(f"public key extraction failed: {proc.stderr.strip()[:300]}")
    os.chmod(pub, 0o644)
    fp = key_fingerprint()
    out = {
        "status": "keygen_ok",
        "private_key": str(key),
        "public_key": str(pub),
        "public_key_fingerprint": fp,
        "note": ("private key = approval authority: keep outside every workspace, "
                 "never commit it, never hand it to a publisher process"),
    }
    if args.json:
        print(json.dumps(out, indent=2))
    else:
        print(f"keypair created.")
        print(f"  private : {key}  (mode 600 — approval authority, handler only)")
        print(f"  public  : {pub}  (mode 644 — safe for the publisher to read)")
        print(f"  fingerprint: {fp}")
    return 0


def cmd_fingerprint(args) -> int:
    fp = key_fingerprint()
    if args.json:
        print(json.dumps({"public_key": str(pubkey_path()),
                          "public_key_fingerprint": fp}, indent=2))
    else:
        print(fp)
    return 0


def cmd_sign(args) -> int:
    pv = load_preview(Path(args.preview))   # integrity: recomputes the plan hash
    plan = pv["plan"]
    if plan.get("operation") == "skip":
        raise Refusal("nothing to approve: plan operation is 'skip' (already published)")
    unsup = plan["conversion_report"]["unsupported"]
    ack = bool(args.acknowledge_unsupported)
    if unsup and not ack:
        raise Refusal(
            f"plan has {len(unsup)} unsupported element(s) that would be MISSING from "
            f"Notion (see conversion_report.unsupported in the preview). If Ivan accepts "
            f"publishing without them, re-run with --acknowledge-unsupported.")

    # expiry: signed into the payload; publish enforces it
    if args.expires_at:
        try:
            exp_dt = datetime.fromisoformat(args.expires_at)
        except ValueError:
            raise Refusal(f"invalid --expires-at (ISO-8601 expected): {args.expires_at}")
        if exp_dt.tzinfo is None:
            exp_dt = exp_dt.replace(tzinfo=timezone.utc)
        expires_at = exp_dt.isoformat()
    else:
        ttl = float(args.ttl_hours)
        if ttl <= 0:
            raise Refusal("--ttl-hours must be greater than 0")
        expires_at = (datetime.now(timezone.utc)
                      + timedelta(hours=ttl)).replace(microsecond=0).isoformat()

    key = _load_signing_key()

    payload = {
        "approval_version": 2,
        "approval_id": uuid.uuid4().hex,
        "plan_hash": plan["plan_hash"],
        "preview_file": Path(args.preview).name,
        "artifact_path": plan["artifact_path"],
        "git_commit_sha": plan["git_commit_sha"],
        "git_blob_sha": plan["git_blob_sha"],
        "content_sha256": plan["content_sha256"],
        "operation": plan["operation"],
        "mode": plan["mode"],
        "destination_id": plan["destination"]["id"],
        "target_page_id": plan["target_page_id"],
        "title": plan["title"],
        "acknowledge_unsupported": ack,
        "unsupported_count": len(unsup),
        "approved_by": "ivan",
        "issued_at": now_iso(),
        "expires_at": expires_at,
        "signing_key_fingerprint": key_fingerprint(),
        "rules": ("signed authorization: single-use, expires at expires_at, bound to "
                  "the exact plan_hash/artifact/SHA/destination/content above; any "
                  "change invalidates it; a failed write also consumes it, so every "
                  "retry requires a new approval"),
    }

    with tempfile.TemporaryDirectory(prefix="np-sign-") as td:
        dfile, sfile = Path(td) / "data", Path(td) / "sig"
        dfile.write_bytes(canonical_json(payload).encode("utf-8"))
        proc = _openssl("dgst", "-sha256", "-sign", str(key),
                        "-out", str(sfile), str(dfile))
        if proc.returncode != 0:
            raise Refusal(f"signing failed: {proc.stderr.strip()[:300]}")
        signature = base64.b64encode(sfile.read_bytes()).decode("ascii")

    envelope = {
        "payload": payload,
        "signature": signature,
        "used": False,
        "consumed_at": None,
    }
    out_dir = Path(args.approvals_dir) if args.approvals_dir else approvals_dir(repo_root())
    path = out_dir / (f"approval-{payload['plan_hash'][:12]}"
                      f"-{payload['approval_id'][:8]}.json")
    save_approval(path, envelope)

    if args.json:
        print(json.dumps({
            "status": "approved",
            "approval_path": str(path),
            "approval_id": payload["approval_id"],
            "plan_hash": payload["plan_hash"],
            "expires_at": expires_at,
            "signing_key_fingerprint": payload["signing_key_fingerprint"],
            "acknowledge_unsupported": ack,
        }, indent=2))
    else:
        print(f"approval signed: {path}")
        print(f"  plan_hash  : {payload['plan_hash']}")
        print(f"  approved   : ivan (asserted by key {payload['signing_key_fingerprint'][:16]}…)")
        print(f"  expires_at : {expires_at}")
        print(f"  single-use : yes (consumed on the next publish attempt)")
        if unsup:
            print(f"  unsupported elements acknowledged: {len(unsup)}")
    return 0


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(
        prog="notion_approve.py",
        description="Trusted approval handler: signs single-use, expiring, "
                    "plan-bound Notion publication authorizations. Requires the "
                    "private signing key; the publisher has no such capability.",
    )
    sub = p.add_subparsers(dest="command", required=True)

    sp = sub.add_parser("keygen", help="create the signing keypair (once)")
    sp.add_argument("--force", action="store_true",
                    help="rotate existing keys (invalidates outstanding approvals)")
    sp.add_argument("--json", action="store_true")
    sp.set_defaults(func=cmd_keygen)

    sp = sub.add_parser(
        "sign",
        help="mint ONE approval for ONE exact preview (run only after Ivan's "
             "explicit approval in chat)")
    sp.add_argument("--preview", required=True, help="preview file produced by check")
    sp.add_argument("--acknowledge-unsupported", action="store_true",
                    help="Ivan explicitly accepts publishing without unsupported elements")
    sp.add_argument("--ttl-hours", default=str(DEFAULT_TTL_HOURS),
                    help=f"validity window in hours (default {DEFAULT_TTL_HOURS})")
    sp.add_argument("--expires-at", default=None,
                    help="explicit ISO-8601 expiry instead of --ttl-hours")
    sp.add_argument("--approvals-dir", default=None)
    sp.add_argument("--json", action="store_true")
    sp.set_defaults(func=cmd_sign)

    sp = sub.add_parser("fingerprint", help="print the public key fingerprint")
    sp.add_argument("--json", action="store_true")
    sp.set_defaults(func=cmd_fingerprint)
    return p


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    try:
        return args.func(args)
    except Refusal as e:
        if getattr(args, "json", False):
            print(json.dumps({"status": "refused", "error": str(e)}, indent=2))
        print(f"REFUSED: {e}", file=sys.stderr)
        return e.code
    except PlanMismatch as e:
        if getattr(args, "json", False):
            print(json.dumps({"status": "refused", "error": str(e)}, indent=2))
        print(f"MISMATCH: {e}", file=sys.stderr)
        return e.code


if __name__ == "__main__":
    sys.exit(main())
