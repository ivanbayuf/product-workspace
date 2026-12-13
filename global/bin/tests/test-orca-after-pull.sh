#!/usr/bin/env bash
# Offline test for orca-after-pull: fake repo + fake ~/.orca, stub launchctl/curl/python/skills-link.
set -u
here="$(cd "$(dirname "$0")/.." && pwd)"
t="$(mktemp -d)"; trap 'rm -rf "$t"' EXIT
fail=0; ok() { echo "ok - $1"; }; bad() { echo "FAIL - $1"; fail=1; }

repo="$t/repo"; mkdir -p "$repo/global/bin" "$repo/global/scripts" "$repo/global/ai-connect/gem-app-bridge"
for f in delegate orca-kit-lib.sh orca-kit-clean repo-guard gather-copy; do echo "new $f" >"$repo/global/bin/$f"; done
echo "new server" >"$repo/global/ai-connect/gem-app-bridge/server.mjs"
echo "new fallback" >"$repo/global/ai-connect/gem-app-bridge/fallback.mjs"
orca="$t/orca"; mkdir -p "$orca/bin" "$orca/gem-app-bridge"
for f in delegate orca-kit-lib.sh orca-kit-clean repo-guard gather-copy; do echo "old $f" >"$orca/bin/$f"; done
echo "old server" >"$orca/gem-app-bridge/server.mjs"; echo "old fallback" >"$orca/gem-app-bridge/fallback.mjs"

stub="$t/stub"; mkdir -p "$stub"; log="$t/calls"
printf '#!/bin/sh\necho "launchctl $*" >>"%s"\n' "$log" >"$stub/launchctl"
printf '#!/bin/sh\necho "python $*" >>"%s"\n' "$log" >"$stub/python"
printf '#!/bin/sh\necho "skills-link" >>"%s"\necho "skills-link: 0 change(s), 0 skipped; source x"\n' "$log" >"$stub/skills-link"
printf '#!/bin/sh\n[ -e "%s/down" ] && exit 22\necho "{\\"ok\\":true}"\n' "$t" >"$stub/curl"
chmod +x "$stub"/*
run() { REPO="$repo" ORCA_HOME="$orca" PYTHON_BIN="$stub/python" NODE_BIN=true LAUNCHCTL_BIN="$stub/launchctl" \
  CURL_BIN="$stub/curl" SKILLS_LINK_BIN="$stub/skills-link" HEALTH_TRIES=2 PATH="/usr/bin:/bin" "$here/orca-after-pull"; }

run >"$t/out1" 2>&1; rc=$?
[ "$rc" -eq 0 ] && ok "first run succeeds" || { bad "first run succeeds (rc $rc)"; cat "$t/out1"; }
[ "$(cat "$orca/bin/delegate")" = "new delegate" ] && [ -x "$orca/bin/delegate" ] && ok "refreshes delegate copy" || bad "refreshes delegate copy"
[ "$(cat "$orca/gem-app-bridge/server.mjs")" = "new server" ] && ok "installs new bridge" || bad "installs new bridge"
grep -q "launchctl kickstart -k gui/.*/com.orca.gem-app-bridge" "$log" && ok "restarts bridge" || bad "restarts bridge"
[ "$(grep -c 'soulgen.py --platform orca' "$log")" -eq 2 ] && grep -q -- '--check' "$log" && ok "rebuilds and checks bot files" || bad "rebuilds and checks bot files"
grep -q "skills-link" "$log" && ok "relinks skills" || bad "relinks skills"

: >"$log"; run >"$t/out2" 2>&1
! grep -q launchctl "$log" && ! grep -q "refreshed" "$t/out2" && ok "nothing changed: no copies, no restart" || bad "nothing changed: no copies, no restart"

echo "newer server" >"$repo/global/ai-connect/gem-app-bridge/server.mjs"; touch "$t/down"; : >"$log"
run >"$t/out3" 2>&1; rc=$?
[ "$rc" -eq 1 ] && [ "$(cat "$orca/gem-app-bridge/server.mjs")" = "new server" ] && ok "failed health check puts old bridge back" || bad "failed health check puts old bridge back"
[ "$(grep -c kickstart "$log")" -eq 2 ] && ok "restarts again after rollback" || bad "restarts again after rollback"
rm -f "$t/down"

rm -rf "$orca/gem-app-bridge"; : >"$log"; run >/dev/null 2>&1; rc=$?
[ "$rc" -eq 0 ] && ! grep -q launchctl "$log" && ok "no bridge installed: skips it" || bad "no bridge installed: skips it"

printf '#!/bin/sh\necho "skip /x: a real folder"\necho "skills-link: 0 change(s), 1 skipped; source x"\nexit 1\n' >"$stub/skills-link"
run >/dev/null 2>&1; rc=$?
[ "$rc" -eq 0 ] && ok "a skipped real skill folder is not a failure" || bad "a skipped real skill folder is not a failure"

printf '#!/bin/sh\nexit 2\n' >"$stub/python"
run >/dev/null 2>&1; rc=$?
[ "$rc" -eq 1 ] && ok "bot file failure exits 1" || bad "bot file failure exits 1"

[ "$fail" -eq 0 ] && echo "ALL CASES PASS" || { echo "SOME CASES FAILED"; exit 1; }
