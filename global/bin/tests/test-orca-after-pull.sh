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
printf '#!/bin/sh\necho "launchctl $*" >>"%s"\nexit 0\n' "$log" >"$stub/launchctl"
chmod +x "$stub"/*
run() { REPO="$repo" ORCA_HOME="$orca" PYTHON_BIN="$stub/python" SKILLS_LINK_BIN="$stub/skills-link" PATH="$stub:/usr/bin:/bin" "$here/orca-after-pull"; }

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

# Branch/worktree auto-prune test (offline bare remote + local clone).
printf '#!/bin/sh\nexit 0\n' >"$stub/python"
printf '#!/bin/sh\necho "skills-link: 0 change(s), 0 skipped; source x"\n' >"$stub/skills-link"
bare="$t/bare.git"; grepo="$t/grepo"
git init -q --bare "$bare"
git init -q -b main "$grepo"
git -C "$grepo" config user.email "t@example.com"; git -C "$grepo" config user.name "Test"
mkdir -p "$grepo/global/bin" "$grepo/global/scripts"
echo "init" >"$grepo/README.md"
git -C "$grepo" add README.md && git -C "$grepo" commit -q -m "init"
git -C "$grepo" remote add origin "$bare"
git -C "$grepo" push -q -u origin main
# 1) Squash-merged branch whose remote is deleted ([gone]) — should be pruned
git -C "$grepo" checkout -q -b feat/gone-branch
echo "gone" >"$grepo/gone.txt" && git -C "$grepo" add gone.txt && git -C "$grepo" commit -q -m "gone"
git -C "$grepo" push -q -u origin feat/gone-branch
git -C "$grepo" checkout -q main
git -C "$grepo" merge -q --squash feat/gone-branch && git -C "$grepo" commit -q -m "squash gone (#1)"
git -C "$grepo" push -q origin main
git -C "$bare" branch -D feat/gone-branch >/dev/null 2>&1
# 1b) Unmerged branch whose remote is deleted ([gone]) — must be kept!
git -C "$grepo" checkout -q -b feat/gone-unmerged
echo "unmerged" >"$grepo/unmerged.txt" && git -C "$grepo" add unmerged.txt && git -C "$grepo" commit -q -m "unmerged"
git -C "$grepo" push -q -u origin feat/gone-unmerged
git -C "$grepo" checkout -q main
git -C "$bare" branch -D feat/gone-unmerged >/dev/null 2>&1
git -C "$grepo" fetch -q --prune origin
# 2) Merged local branch
git -C "$grepo" checkout -q -b feat/merged-branch
git -C "$grepo" checkout -q main
# 3) Active unmerged branch (must be kept)
git -C "$grepo" checkout -q -b feat/keep-me
echo "keep" >"$grepo/keep.txt" && git -C "$grepo" add keep.txt && git -C "$grepo" commit -q -m "keep"
git -C "$grepo" checkout -q main

REPO="$grepo" ORCA_HOME="$orca" PYTHON_BIN="$stub/python" SKILLS_LINK_BIN="$stub/skills-link" PATH="$stub:/usr/bin:/bin" "$here/orca-after-pull" >"$t/out3" 2>&1; rc=$?
[ "$rc" -eq 0 ] && ok "git repo run succeeds" || { bad "git repo run succeeds (rc $rc)"; cat "$t/out3"; }
[ "$(git -C "$grepo" config --bool --get fetch.prune)" = "true" ] && ok "enables fetch.prune" || bad "enables fetch.prune"
! git -C "$grepo" show-ref --verify --quiet refs/heads/feat/gone-branch && ok "prunes squash-merged gone branch" || bad "prunes squash-merged gone branch"
git -C "$grepo" show-ref --verify --quiet refs/heads/feat/gone-unmerged && ok "keeps unmerged gone branch" || bad "keeps unmerged gone branch"
grep -q "kept gone branch feat/gone-unmerged" "$t/out3" && ok "warns about kept unmerged gone branch" || bad "warns about kept unmerged gone branch"
! git -C "$grepo" show-ref --verify --quiet refs/heads/feat/merged-branch && ok "prunes merged branch" || bad "prunes merged branch"
git -C "$grepo" show-ref --verify --quiet refs/heads/feat/keep-me && ok "keeps active unmerged branch" || bad "keeps active unmerged branch"

# Pinned gemini-app-cli version sync test (offline stub npm).
mkdir -p "$repo/global/ai-connect/gem-app-bridge"
echo "// server" >"$repo/global/ai-connect/gem-app-bridge/server.mjs"
echo "0.1.13" >"$repo/global/ai-connect/gem-app-bridge/cli-version.txt"
printf '{"name":"gemini-app-cli","version":"0.1.11"}\n' >"$t/pkg.json"
printf '#!/bin/sh\necho "npm $*" >>"%s"\nprintf '\''{"name":"gemini-app-cli","version":"0.1.13"}\n'\'' >"%s"\n' "$log" "$t/pkg.json" >"$stub/npm"
chmod +x "$stub/npm"
: >"$log"
REPO="$repo" ORCA_HOME="$orca" PYTHON_BIN="$stub/python" SKILLS_LINK_BIN="$stub/skills-link" GEM_APP_CLI_PKG="$t/pkg.json" NPM_BIN="$stub/npm" PATH="$stub:/usr/bin:/bin" "$here/orca-after-pull" >"$t/out4" 2>&1; rc=$?
[ "$rc" -eq 0 ] && grep -q "npm install -g gemini-app-cli@0.1.13" "$log" && ok "upgrades gemini-app-cli when behind cli-version.txt" || { bad "upgrades gemini-app-cli when behind cli-version.txt"; cat "$t/out4"; }
: >"$log"
REPO="$repo" ORCA_HOME="$orca" PYTHON_BIN="$stub/python" SKILLS_LINK_BIN="$stub/skills-link" GEM_APP_CLI_PKG="$t/pkg.json" NPM_BIN="$stub/npm" PATH="$stub:/usr/bin:/bin" "$here/orca-after-pull" >"$t/out5" 2>&1; rc=$?
[ "$rc" -eq 0 ] && ! grep -q "npm install" "$log" && ok "skips npm when gemini-app-cli matches cli-version.txt" || { bad "skips npm when gemini-app-cli matches cli-version.txt"; cat "$t/out5"; }

[ "$fail" -eq 0 ] && echo "ALL CASES PASS" || { echo "SOME CASES FAILED"; exit 1; }
