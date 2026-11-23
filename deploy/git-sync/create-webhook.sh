#!/bin/bash
# Create the GitHub push webhook for product-workspace (install step ONLY,
# requires explicit user approval). The secret never appears in argv or logs:
# it is read from the 0600 secret file and placed into a temp payload JSON.
set -euo pipefail

SECRET_FILE="${SECRET_FILE:-$HOME/.config/git-sync/webhook-secret}"
URL="${WEBHOOK_URL:-https://43.128.84.30.sslip.io/webhooks/git}"
REPO="ivanbayuf/product-workspace"

[ -f "$SECRET_FILE" ] || { echo "missing secret file: $SECRET_FILE"; exit 1; }
mode=$(stat -c '%a' "$SECRET_FILE")
[ "$mode" = "600" ] || { echo "secret file mode is $mode, must be 600"; exit 1; }

PAYLOAD=$(mktemp)
trap 'rm -f "$PAYLOAD"' EXIT
python3 - "$SECRET_FILE" "$URL" "$PAYLOAD" <<'PY'
import json, sys
secret_file, url, out = sys.argv[1:4]
secret = open(secret_file).read().strip()
json.dump({
    "name": "webhook",
    "config": {"url": url, "content_type": "json", "secret": secret},
    "events": ["push"],
    "active": True,
}, open(out, "w"))
PY

gh api "repos/$REPO/hooks" -X POST --input "$PAYLOAD" --jq '.id, .config.url, .active'
echo "webhook created; secret file untouched at $SECRET_FILE"
