#!/usr/bin/env bash
# Offline test for orca-after-pull: fake repo + fake ~/.orca, stub python/skills-link.
set -u
here="$(cd "$(dirname "$0")/.." && pwd)"
t="$(mktemp -d)"; trap 'rm -rf "$t"' EXIT
fail=0; ok() { echo "ok - $1"; }; bad() { echo "FAIL - $1"; fail=1; }

repo="$t/repo"; mkdir -p "$repo/global/bin" "$repo/global/scripts"
for f in delegate orca-kit-lib.sh orca-kit-clean repo-guard; do echo "new $f" >"$repo/global/bin/$f"; done
orca="$t/orca"; mkdir -p "$orca/bin"
for f in delegate orca-kit-lib.sh orca-kit-clean repo-guard; do echo "old $f" >"$orca/bin/$f"; done

stub="$t/stub"; mkdir -p "$stub"; log="$t/calls"
printf '#!/bin/sh\necho "python $*" >>"%s"\n' "$log" >"$stub/python"
printf '#!/bin/sh\necho "skills-link" >>"%s"\necho "skills-link: 0 change(s), 0 skipped; source x"\n' "$log" >"$stub/skills-link"
chmod +x "$stub"/*
run() { REPO="$repo" ORCA_HOME="$orca" PYTHON_BIN="$stub/python" SKILLS_LINK_BIN="$stub/skills-link" PATH="/usr/bin:/bin" "$here/orca-after-pull"; }

run >"$t/out1" 2>&1; rc=$?
[ "$rc" -eq 0 ] && ok "first run succeeds" || { bad "first run succeeds (rc $rc)"; cat "$t/out1"; }
[ "$(cat "$orca/bin/delegate")" = "new delegate" ] && [ -x "$orca/bin/delegate" ] && ok "refreshes delegate copy" || bad "refreshes delegate copy"
[ "$(grep -c 'soulgen.py --platform orca' "$log")" -eq 2 ] && grep -q -- '--check' "$log" && ok "rebuilds and checks bot files" || bad "rebuilds and checks bot files"
grep -q "skills-link" "$log" && ok "relinks skills" || bad "relinks skills"

: >"$log"; run >"$t/out2" 2>&1
! grep -q "refreshed" "$t/out2" && ok "nothing changed: no copies" || bad "nothing changed: no copies"

printf '#!/bin/sh\necho "skip /x: a real folder"\necho "skills-link: 0 change(s), 1 skipped; source x"\nexit 1\n' >"$stub/skills-link"
run >/dev/null 2>&1; rc=$?
[ "$rc" -eq 0 ] && ok "a skipped real skill folder is not a failure" || bad "a skipped real skill folder is not a failure"

printf '#!/bin/sh\nexit 2\n' >"$stub/python"
run >/dev/null 2>&1; rc=$?
[ "$rc" -eq 1 ] && ok "bot file failure exits 1" || bad "bot file failure exits 1"

[ "$fail" -eq 0 ] && echo "ALL CASES PASS" || { echo "SOME CASES FAILED"; exit 1; }
