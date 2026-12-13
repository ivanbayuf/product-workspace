#!/usr/bin/env bash
# Offline test for codex-relogin: stub codex + hermes, check the message, the lock and the success note.
set -u
here="$(cd "$(dirname "$0")/.." && pwd)"
t="$(mktemp -d)"; trap 'rm -rf "$t"' EXIT
fail=0; ok() { echo "ok - $1"; }; bad() { echo "FAIL - $1"; fail=1; }

cat >"$t/codex" <<'EOF'
#!/usr/bin/env bash
printf '1. Open this link\n   \033[94mhttps://auth.openai.com/codex/device\033[0m\n2. Enter this one-time code\n   \033[94mABCD-12345\033[0m\n'
sleep "${STUB_WAIT:-0}"; echo "Successfully logged in"
EOF
cat >"$t/hermes" <<EOF
#!/usr/bin/env bash
echo "\$*" >>"$t/sent"
EOF
chmod +x "$t/codex" "$t/hermes"
export CODEX_RELOGIN_CODEX="$t/codex" CODEX_RELOGIN_HERMES="$t/hermes" CODEX_RELOGIN_LOCK="$t/lock"

"$here/codex-relogin"
grep -q "https://auth.openai.com/codex/device" "$t/sent" && grep -q "ABCD-12345" "$t/sent" && ok "sends link and code" || bad "sends link and code"
grep -q "Codex is back" "$t/sent" && ok "confirms login" || bad "confirms login"
[ ! -e "$t/lock" ] && ok "lock released" || bad "lock released"

: >"$t/sent"
STUB_WAIT=3 "$here/codex-relogin" & p=$!
sleep 1.5
"$here/codex-relogin"
wait $p
[ "$(grep -c "ABCD-12345" "$t/sent")" -eq 1 ] && ok "second failure while waiting sends nothing" || bad "second failure while waiting sends nothing"

CODEX_RELOGIN_HERMES="$t/none" "$here/codex-relogin" 2>"$t/err"
grep -q "codex login --device-auth" "$t/err" && ok "no hermes: prints the command" || bad "no hermes: prints the command"

[ "$fail" -eq 0 ] && echo "ALL CASES PASS" || { echo "SOME CASES FAILED"; exit 1; }
