#!/usr/bin/env bash
# Offline test for skills-link (PIPE-075): fake HOME and a fake vendor folder; nothing outside the sandbox is touched.
set -u
here="$(cd "$(dirname "$0")" && pwd)"
SB="$(mktemp -d)"; trap 'rm -rf "$SB"' EXIT
mkdir -p "$SB/kit/bin" "$SB/kit/skills/multi-model-pipeline" "$SB/kit/skills/worker-operations" "$SB/kit/skills-vendor/alpha" "$SB/kit/skills-vendor/beta" "$SB/home/.claude/skills" "$SB/home/.codex" "$SB/home/.hermes" "$SB/home/.agents"
cp "$here/../skills-link" "$SB/kit/bin/"
SRC="$(cd -P "$SB/kit/skills-vendor" && pwd)"
OWN="$(cd -P "$SB/kit/skills" && pwd)"
mkdir "$SB/home/.claude/skills/beta"                                  # real folder: must be left alone
ln -s /elsewhere/alpha "$SB/home/.codex/skills-old" 2>/dev/null || true
ln -s "$SRC/gone" "$SB/home/.claude/skills/gone"                       # our link, skill removed from repo
ln -s "$OWN/gone-own" "$SB/home/.hermes/skills/gone-own" 2>/dev/null || true
ln -s /tmp "$SB/home/.claude/skills/other"                            # someone else's link: kept
PASS=0; FAIL=0
ck() { if [ "$2" = "$3" ]; then PASS=$((PASS+1)); echo "  ok   $1"; else FAIL=$((FAIL+1)); echo "  FAIL $1: want [$2] got [$3]"; fi; }
run() { HOME="$SB/home" bash "$SB/kit/bin/skills-link" "$@"; }

run --check >/dev/null; ck "--check exits 1 when changes are needed" 1 "$?"
ck "--check changed nothing" 0 "$([ -e "$SB/home/.claude/skills/alpha" ] && echo 1 || echo 0)"
out="$(run)"; ck "run exits 1 while a real folder blocks a link" 1 "$?"
ck "claude alpha linked" "$SRC/alpha" "$(readlink "$SB/home/.claude/skills/alpha")"
ck "real folder left alone" 0 "$([ -L "$SB/home/.claude/skills/beta" ] && echo 1 || echo 0)"
ck "real folder reported" 1 "$(printf '%s' "$out" | grep -c 'skip .*beta: a real folder')"
ck "codex skills folder created + linked" "$SRC/beta" "$(readlink "$SB/home/.codex/skills/beta")"
PIPE="$(cd -P "$SB/kit/skills/multi-model-pipeline" && pwd)"
WOPS="$(cd -P "$SB/kit/skills/worker-operations" && pwd)"
ck "pipeline skill linked for codex" "$PIPE" "$(readlink "$SB/home/.codex/skills/multi-model-pipeline")"
ck "pipeline skill linked for claude" "$PIPE" "$(readlink "$SB/home/.claude/skills/multi-model-pipeline")"
ck "hermes skills folder created + linked (vendor)" "$SRC/alpha" "$(readlink "$SB/home/.hermes/skills/alpha")"
ck "hermes skills folder linked (first-party)" "$WOPS" "$(readlink "$SB/home/.hermes/skills/worker-operations")"
ck "agents skills folder created + linked" "$PIPE" "$(readlink "$SB/home/.agents/skills/multi-model-pipeline")"
ck "gemini not installed: no folder made" 0 "$([ -e "$SB/home/.gemini" ] && echo 1 || echo 0)"
ck "dangling link into skills-vendor removed" 0 "$([ -L "$SB/home/.claude/skills/gone" ] && echo 1 || echo 0)"
ln -s "$OWN/gone-own" "$SB/home/.hermes/skills/gone-own"; run >/dev/null
ck "dangling link into global/skills removed" 0 "$([ -L "$SB/home/.hermes/skills/gone-own" ] && echo 1 || echo 0)"
ck "someone else's link kept" /tmp "$(readlink "$SB/home/.claude/skills/other")"
ln -sfn /old/place "$SB/home/.codex/skills/alpha"; run >/dev/null
ck "wrong link relinked" "$SRC/alpha" "$(readlink "$SB/home/.codex/skills/alpha")"
run --check >/dev/null; ck "second --check: still out of sync (real folder)" 1 "$?"
rm -rf "$SB/home/.claude/skills/beta"; run >/dev/null; ck "real folder gone: run exits 0" 0 "$?"
run --check >/dev/null; ck "then --check: nothing to do" 0 "$?"
mkdir -p "$SB/lbin"; ln -s "$SB/kit/bin/skills-link" "$SB/lbin/skills-link"
HOME="$SB/home" bash "$SB/lbin/skills-link" --check >/dev/null; ck "called through a ~/.local/bin link: finds the repo" 0 "$?"
( cd "$SB/kit" && git init -q && touch skills-vendor/alpha/SKILL.md && git add -A && git -c user.email=t@t -c user.name=t commit -qm x && git worktree add -q "$SB/wt" ) >/dev/null 2>&1
HOME="$SB/home" bash "$SB/wt/bin/skills-link" >/dev/null 2>&1; ck "real run from a worktree refused" 2 "$?"
HOME="$SB/home" bash "$SB/wt/bin/skills-link" --check >/dev/null 2>&1; st=$?; ck "--check from a worktree allowed" 1 "$([ "$st" -ne 2 ] && echo 1 || echo 0)"
HOME="$SB/home" bash "$SB/kit/bin/skills-link" >/dev/null 2>&1; ck "real run from the main checkout allowed" 0 "$?"
run --bogus >/dev/null 2>&1; ck "bad argument exits 2" 2 "$?"

echo "checks passed: $PASS, failed: $FAIL"
[ "$FAIL" -eq 0 ] && echo "ALL CASES PASS" && exit 0; exit 1
