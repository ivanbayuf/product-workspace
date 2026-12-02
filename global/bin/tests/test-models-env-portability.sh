#!/usr/bin/env bash
# PIPE-010: models.env portability tests. No model calls, no network.
# Checks: (A) without a per-machine models.env the repo copy is sourced and
# WS_ROOT is derived per machine; (B) a per-machine models.env still wins;
# (C) a pre-set WS_ROOT wins; (D) bash 3.2 syntax on both changed files.
set -u
here="$(cd "$(dirname "$0")" && pwd)"
lib="$here/../orca-kit-lib.sh"
pass=0; fail=0
ok()   { pass=$((pass+1)); echo "  ok: $1"; }
bad()  { fail=$((fail+1)); echo "  BAD: $1"; }

bash -n "$lib" && ok "bash -n orca-kit-lib.sh" || bad "bash -n orca-kit-lib.sh"
bash -n "$here/../../config/models.env" && ok "bash -n models.env" || bad "bash -n models.env"

# Build a repo-like tree in a sandbox HOME: the lib falls back to
# <script dir>/../config/models.env, so the real worktree copy is used as-is.
new_home() {  # $1 = which workspace exists: code|vps|none
  h="$(mktemp -d)/home"; mkdir -p "$h"
  case "$1" in
    code) mkdir -p "$h/code/product-workspace/global/process" ;;
    vps)  mkdir -p "$h/product-workspace/global/process" ;;
  esac
  mkdir -p "$h/kit"
  printf '%s' "$h"
}

# A: no per-machine models.env, Mac-style workspace -> WS_ROOT=$HOME/code/product-workspace
h="$(new_home code)"
out="$(env -u WS_ROOT HOME="$h" KIT_HOME="$h/kit" bash -c '. "'"$lib"'"; echo "$CODE_DIR|$PROCESS_DIR"')"
[ "$out" = "$h/code/product-workspace|$h/code/product-workspace/global/process" ] \
  && ok "A: Mac home derives code/product-workspace" || bad "A: got '$out'"

# B: no per-machine models.env, VPS-style workspace -> WS_ROOT=$HOME/product-workspace
h="$(new_home vps)"
out="$(env -u WS_ROOT HOME="$h" KIT_HOME="$h/kit" bash -c '. "'"$lib"'"; echo "$CODE_DIR|$PROCESS_DIR"')"
[ "$out" = "$h/product-workspace|$h/product-workspace/global/process" ] \
  && ok "B: VPS home derives product-workspace" || bad "B: got '$out'"

# C: neither workspace exists -> falls back to $HOME/product-workspace
h="$(new_home none)"
out="$(env -u WS_ROOT HOME="$h" KIT_HOME="$h/kit" bash -c '. "'"$lib"'"; echo "$CODE_DIR"')"
[ "$out" = "$h/product-workspace" ] && ok "C: no workspace -> default root" || bad "C: got '$out'"

# D: pre-set WS_ROOT in the environment wins over derivation
h="$(new_home code)"
out="$(env HOME="$h" KIT_HOME="$h/kit" WS_ROOT="$h/forced" bash -c '. "'"$lib"'"; echo "$CODE_DIR"')"
[ "$out" = "$h/forced" ] && ok "D: WS_ROOT override wins" || bad "D: got '$out'"

# E: a per-machine $KIT_HOME/models.env still wins over the repo copy
h="$(new_home code)"
printf 'CODE_DIR="/per-machine"\n' > "$h/kit/models.env"
out="$(env -u WS_ROOT HOME="$h" KIT_HOME="$h/kit" bash -c '. "'"$lib"'"; echo "$CODE_DIR"')"
[ "$out" = "/per-machine" ] && ok "E: per-machine models.env wins" || bad "E: got '$out'"

echo "$pass passed, $fail failed"
[ "$fail" -eq 0 ]
