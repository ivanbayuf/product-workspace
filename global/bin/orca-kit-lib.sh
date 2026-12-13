#!/usr/bin/env bash
# Shared helpers for orca-kit commands. Bash 3.2 compatible (macOS default).

# A caller-provided KIT_HOME wins (the tests point it inside the worktree).
KIT_HOME="${KIT_HOME:-${ORCA_KIT_HOME:-$HOME/.config/orca-kit}}"
KIT_ENV_MODEL_PROFILE="${MODEL_PROFILE:-}"
# Repo defaults bootstrap older local configs; local values still override ordinary settings.
KIT_LIB_DIR="$(cd -P "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
[ -f "$KIT_LIB_DIR/../config/models.env" ] && . "$KIT_LIB_DIR/../config/models.env"
# shellcheck source=/dev/null
[ -f "$KIT_HOME/models.env" ] && . "$KIT_HOME/models.env"
MODEL_PROFILE="${ORCA_KIT_PROFILE:-${KIT_ENV_MODEL_PROFILE:-${MODEL_PROFILE:-subscriptions}}}"
case "$MODEL_PROFILE" in
  subscriptions)
    ROLE_PRODUCT=claude ROLE_UX=agy-sonnet ROLE_UI=claude ROLE_DEV=codex
    CODEX_FALLBACK=agy-neon
    TIER_CHEAP_READ='codex agy claude' TIER_CHEAP_EDIT='codex claude agy'
    TIER_CHEAP_EXTRACT_READ='codex agy claude' TIER_CHEAP_EXTRACT_EDIT='codex claude agy'
    TIER_CHEAP_NEWCODE_READ='codex agy claude' TIER_CHEAP_NEWCODE_EDIT='codex claude agy'
    TIER_MEDIUM_READ='claude agy-sonnet codex' TIER_MEDIUM_EDIT='claude agy-sonnet codex'
    TIER_HIGH_READ='claude agy-neon codex' TIER_HIGH_EDIT='claude agy-neon codex'
    TIER_STAR_READ='agy-opus claude-opus agy-neon' TIER_STAR_EDIT='agy-opus claude-opus agy-neon'
    CHEAP_MODELS=''
    CRITICS_PRODUCT='gem-app-hydrogen agy-sonnet' CRITICS_UX='gem-app-hydrogen agy-sonnet' CRITICS_DEV='gem-app-hydrogen agy-sonnet'
    CRITIC_FALLBACK_PRODUCT='muse-app agy-sonnet claude' CRITIC_FALLBACK_UX='muse-app agy-sonnet claude'
    CRITIC_FALLBACK_DEV='muse-app agy-sonnet claude' ;;
  legacy)
    ROLE_PRODUCT=ds-flash ROLE_UX=claude ROLE_UI=claude ROLE_DEV=ds-flash
    CODEX_FALLBACK=agy-neon
    TIER_CHEAP_READ='glm-flash hy4-flash agy' TIER_CHEAP_EDIT='glm-flash agy claude'
    TIER_CHEAP_EXTRACT_READ='luna-oc glm-flash agy' TIER_CHEAP_EXTRACT_EDIT='luna-oc glm-flash agy'
    TIER_CHEAP_NEWCODE_READ='glm-flash hy4-flash agy' TIER_CHEAP_NEWCODE_EDIT='ds-flash glm-flash agy'
    TIER_MEDIUM_READ='agy agy-neon claude' TIER_MEDIUM_EDIT='agy agy-sonnet claude'
    TIER_HIGH_READ='agy-sonnet agy-neon claude' TIER_HIGH_EDIT='agy-sonnet agy-neon claude'
    TIER_STAR_READ='agy-opus claude-opus agy-neon' TIER_STAR_EDIT='agy-opus claude-opus agy-neon'
    CHEAP_MODELS='ds-flash glm-flash hy4-flash luna-oc'
    CRITICS_PRODUCT='hy4-flash glm-flash' CRITICS_UX='hy4-flash glm-flash' CRITICS_DEV=agy-neon
    CRITIC_FALLBACK_PRODUCT='luna-oc agy-neon claude' CRITIC_FALLBACK_UX='luna-oc agy-neon claude'
    CRITIC_FALLBACK_DEV='glm-flash hy4-flash claude' ;;
  *) echo "error: MODEL_PROFILE must be subscriptions or legacy (got '$MODEL_PROFILE')" >&2; exit 2 ;;
esac
# shellcheck source=/dev/null
[ -f "$KIT_HOME/keys.env" ] && { set -a; . "$KIT_HOME/keys.env"; set +a; }
# Names exported from keys.env; headless claude runs start without them (they never need them).
KIT_KEY_VARS=""
[ -f "$KIT_HOME/keys.env" ] && KIT_KEY_VARS="$(sed -nE 's/^[[:space:]]*(export[[:space:]]+)?([A-Za-z_][A-Za-z0-9_]*)=.*/\2/p' "$KIT_HOME/keys.env")"

ORCA_BIN="${ORCA_CLI_COMMAND:-orca}"

die() { echo "error: $*" >&2; exit 1; }

# Longest a delegated step or critique may run (seconds). Override in models.env or with --timeout.
DELEGATE_TIMEOUT="${DELEGATE_TIMEOUT:-600}"
CHEAP_TIMEOUT="${CHEAP_TIMEOUT:-300}"
INLINE_MAX="${INLINE_MAX:-90000}"
# Model metadata (Stage 2): the same table as MODEL_META in global/config/models.env, used when that file is
# not beside the scripts (a copied kit). Columns: alias family cap effort sec g3 edit use (see models.env).
MODEL_META_DEFAULT="
agy-med      gemini     1   medium full     0  1    any
agy          gemini     2   high   full     0  1    any
codex        gpt        3   medium full     0  1    any
claude       claude     3   medium full     0  1    any
agy-sonnet   claude     3   medium full     0  1    any
agy-neon     gemini     3   high   full     1  1    any
agy-opus     claude     3   medium full     1  star star
claude-opus  claude     3   high   full     1  1    star
gem-app      gemini     2   high   bot      0  0    named
gem-app-hydrogen gemini  2   high   bot      0  0    named
muse-app     muse       2   medium personal 0  0    named
luna-oc      gpt        1   low    full     0  1    any
ds-flash     deepseek   1   low    full     0  1    any
codex-ds     deepseek   1   low    full     0  1    any
hy4-flash    hy4        1   low    full     0  1    any
glm-flash    glm        1   low    full     0  1    any
codex-glm    glm        1   low    full     0  1    any
glm          glm        2   medium full     0  1    any
"
: "${MODEL_META:=$MODEL_META_DEFAULT}"
# Tier chains (PIPE-088, PIPE-091): defaults when models.env doesn't set them; models.env is where Ivan changes them.
: "${TIER_CHEAP_READ:=glm-flash hy4-flash agy}" "${TIER_CHEAP_EDIT:=glm-flash agy claude}"
: "${TIER_CHEAP_EXTRACT_READ:=luna-oc glm-flash agy}" "${TIER_CHEAP_EXTRACT_EDIT:=luna-oc glm-flash agy}"
: "${TIER_CHEAP_NEWCODE_READ:=glm-flash hy4-flash agy}" "${TIER_CHEAP_NEWCODE_EDIT:=ds-flash glm-flash agy}"
: "${TIER_MEDIUM_READ:=agy agy-neon claude}" "${TIER_MEDIUM_EDIT:=agy agy-sonnet claude}"
: "${TIER_HIGH_READ:=agy-sonnet agy-neon claude}" "${TIER_HIGH_EDIT:=agy-sonnet agy-neon claude}"
: "${TIER_STAR_READ:=agy-opus claude-opus agy-neon}" "${TIER_STAR_EDIT:=agy-opus claude-opus agy-neon}"
: "${CHEAP_MODELS:=ds-flash glm-flash hy4-flash luna-oc}" "${BIG_INPUT_KB:=100}"
: "${CRITIC_FALLBACK_PRODUCT:=luna-oc agy-neon claude}" "${CRITIC_FALLBACK_UX:=luna-oc agy-neon claude}" "${CRITIC_FALLBACK_DEV:=glm-flash hy4-flash claude}"

# run_limited <seconds> "<command string>" [watch-file]
# Runs the command in its own process group and kills the whole group on timeout (exit 142).
# With a watch file, it also stops the group (exit 0) once that file ends with a finish marker and stops growing.
# Uses perl, which every Mac has (macOS has no `timeout` command). It execs: call it only inside a ( subshell ).
run_limited() { # <secs> <cmd> [watch-file]
  exec perl -MPOSIX=:sys_wait_h -e 'my ($t,$c,$f)=@ARGV; my $p=fork(); die "fork failed\n" unless defined $p;
    if(!$p){ setpgrp(0,0); exec("bash","-c",$c); exit 127 }
    sub stop { kill("TERM",-$p); select(undef,undef,undef,2); kill("KILL",-$p); waitpid($p,0); exit $_[0] }
    # Killed by the caller (e.g. a shell-tool timeout): stop the model too, never leave it running unseen (PIPE-071).
    $SIG{TERM}=$SIG{INT}=$SIG{HUP}=sub{ stop(143) };
    my $end=time+$t; my ($sz,$at)=(-1,time);
    while(1){
      if(waitpid($p,WNOHANG)==$p){ my $s=$?; exit(($s & 127) ? 128+($s & 127) : ($s >> 8)) }
      stop(142) if time>=$end;
      # Watch file: a finish marker near the end and no growth for 5s means the answer is done; stop a process that hangs on (PIPE-072).
      if(length $f){ my $n=-s $f; $n=-1 unless defined $n;
        if($n!=$sz){ ($sz,$at)=($n,time) }
        elsif($n>0 && time-$at>=5 && open(my $h,"<",$f)){ seek($h,-800,2) or seek($h,0,0); local $/; my $tail=<$h>; close $h; stop(0) if $tail=~/^\s*===(END|FAILED)===\s*$/m }
      }
      select(undef,undef,undef,0.5);
    }' "$1" "$2" "${3:-}"
}

repo_root() { git rev-parse --show-toplevel 2>/dev/null || pwd; }

today() { date +%Y-%m-%d; }
now()   { date "+%Y-%m-%d %H:%M"; }

# Current epoch. DELEGATE_NOW_EPOCH overrides it (tests with fake dates only).
now_epoch() {
  if [ -n "${DELEGATE_NOW_EPOCH:-}" ]; then printf '%s\n' "$DELEGATE_NOW_EPOCH"; else date +%s; fi
}
iso_utc() {
  if date -u -d "@$1" "+%Y-%m-%dT%H:%M:%SZ" >/dev/null 2>&1; then
    date -u -d "@$1" "+%Y-%m-%dT%H:%M:%SZ"            # GNU (Linux)
  else
    date -u -r "$1" "+%Y-%m-%dT%H:%M:%SZ" 2>/dev/null  # BSD (macOS)
  fi
}

# epoch_from_utc "<YYYY-MM-DD[ T]HH:MM:SS>" -> epoch seconds (input is UTC).
# GNU first, with a round-trip check: `date -d` silently normalizes invalid dates
# (Feb 31 -> Mar 3), so only trust it when it echoes the input back unchanged.
epoch_from_utc() {
  uin="${1// /T}"
  if gu="$(date -u -d "$uin" "+%Y-%m-%dT%H:%M:%S" 2>/dev/null)" && [ "$gu" = "$uin" ]; then
    date -u -d "$uin" "+%s"
  else
    date -u -j -f "%Y-%m-%dT%H:%M:%S" "$uin" "+%s" 2>/dev/null
  fi
}

# epoch_from_local "<YYYY-MM-DD HH:MM:SS>" -> epoch seconds (input is machine-local).
epoch_from_local() {
  if gu="$(date -d "$1" "+%Y-%m-%d %H:%M:%S" 2>/dev/null)" && [ "$gu" = "$1" ]; then
    date -d "$1" "+%s"
  else
    date -j -f "%Y-%m-%d %H:%M:%S" "$1" "+%s" 2>/dev/null
  fi
}

# parse_reset_epoch "<model error text>" -> epoch, or nothing when no reset time is readable.
# Understands ISO dates/times (with or without Z), a date alone (midnight UTC), a bare
# "03:00 UTC" / "03:00 GMT" / "03:00Z" time (today UTC, or tomorrow if already past), and the
# codex limit style "Dec 15th, 2026 3:24 PM" (abbreviated month + ordinal day + 12h time,
# parsed in the machine's LOCAL time).
parse_reset_epoch() {
  prt="$1"
  prd="$(printf '%s' "$prt" | grep -oE '[0-9]{4}-[0-9]{2}-[0-9]{2}[T ][0-9]{2}:[0-9]{2}(:[0-9]{2})?(Z|[+-][0-9]{2}:?[0-9]{2})?' | head -n1)"
  if [ -n "$prd" ]; then
    proff="$(printf '%s' "$prd" | sed -nE 's/.*([+-][0-9]{2}:?[0-9]{2})$/\1/p')"
    prn="$(printf '%s' "$prd" | tr ' ' 'T' | sed -E 's/(Z|[+-][0-9]{2}:?[0-9]{2})$//')"
    case "$prn" in *:*:* ) ;; *) prn="$prn:00" ;; esac
    pre="$(epoch_from_utc "$prn")" && [ -n "$pre" ] && {
      if [ -n "$proff" ]; then
        po="${proff#?}"; po="${po/:/}"
        ph=$((10#${po%??})); pm=$((10#${po#??}))
        off=$((ph * 3600 + pm * 60))
        case "$proff" in +*) pre=$((pre - off)) ;; -*) pre=$((pre + off)) ;; esac
      fi
      printf '%s\n' "$pre"; return 0
    }
  fi
  prd="$(printf '%s' "$prt" | grep -oE '[0-9]{4}-[0-9]{2}-[0-9]{2}' | head -n1)"
  if [ -n "$prd" ]; then
    pre="$(epoch_from_utc "${prd}T00:00:00")" && [ -n "$pre" ] && { printf '%s\n' "$pre"; return 0; }
  fi
  prt2="$(printf '%s' "$prt" | grep -oiE '[0-9]{1,2}:[0-9]{2}[[:space:]]*(UTC|GMT|Z)' | head -n1 | grep -oE '[0-9]{1,2}:[0-9]{2}')"
  if [ -n "$prt2" ]; then
    hh="${prt2%%:*}"; mm="${prt2##*:}"; hh="${hh#0}"; [ -n "$hh" ] || hh=0
    hh="$(printf '%02d' "$hh")"
    du="$(date -u "+%Y-%m-%d")"
    pre="$(epoch_from_utc "$du $hh:$mm:00")" && [ -n "$pre" ] || return 1
    [ "$pre" -le "$(now_epoch)" ] && pre=$((pre + 86400))
    printf '%s\n' "$pre"; return 0
  fi
  # Codex style (no timezone -> local): abbreviated month, ordinal day, year, 12h AM/PM.
  prm="$(printf '%s' "$prt" | grep -oiE '(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*[[:space:]]+[0-9]{1,2}(st|nd|rd|th)?,?[[:space:]]+[0-9]{4}[[:space:]]+[0-9]{1,2}:[0-9]{2}[[:space:]]*(AM|PM)' | head -n1 | tr 'a-z' 'A-Z')"
  if [ -n "$prm" ]; then
    pmon="$(printf '%s' "$prm" | sed -E 's/^([A-Za-z]{3}).*/\1/' | tr 'A-Z' 'a-z')"
    pday="$(printf '%s' "$prm" | sed -E 's/^[A-Za-z]+[[:space:]]+([0-9]{1,2})(st|nd|rd|th)?.*/\1/')"
    pyr="$(printf '%s' "$prm" | grep -oE '[0-9]{4}' | head -n1)"
    ptm="$(printf '%s' "$prm" | grep -oE '[0-9]{1,2}:[0-9]{2}[[:space:]]*(AM|PM)' | head -n1)"
    case "$pmon" in
      jan) pmo=01 ;; feb) pmo=02 ;; mar) pmo=03 ;; apr) pmo=04 ;; may) pmo=05 ;; jun) pmo=06 ;;
      jul) pmo=07 ;; aug) pmo=08 ;; sep) pmo=09 ;; oct) pmo=10 ;; nov) pmo=11 ;; dec) pmo=12 ;;
      *)   pmo="" ;;
    esac
    if [ -n "$pmo" ]; then
      phh="$(printf '%s' "$ptm" | sed -E 's/^([0-9]{1,2}):.*/\1/')"
      pmi="$(printf '%s' "$ptm" | sed -E 's/^[0-9]{1,2}:([0-9]{2}).*/\1/')"
      pap="$(printf '%s' "$ptm" | sed -E 's/.*[[:space:]]*(AM|PM)$/\1/' | tr 'a-z' 'A-Z')"
      phh=$((10#$phh))
      case "$pap" in
        AM) [ "$phh" -eq 12 ] && phh=0 ;;
        PM) [ "$phh" -ne 12 ] && phh=$((phh + 12)) ;;
      esac
      pday="$(printf '%02d' "$((10#$pday))")"
      phh="$(printf '%02d' "$phh")"
      pre="$(epoch_from_local "$pyr-$pmo-$pday $phh:$pmi:00")" && [ -n "$pre" ] && { printf '%s\n' "$pre"; return 0; }
    fi
  fi
  # Antigravity style: relative duration "Resets in 1h7m46s" (case-insensitive, h/m/s parts optional).
  prr="$(printf '%s' "$prt" | grep -oiE 'resets[[:space:]]+in[[:space:]]+[0-9]+(h|m|s)([[:space:]]*[0-9]+(h|m|s))*' | head -n1)"
  if [ -n "$prr" ]; then
    prh="$(printf '%s' "$prr" | grep -oE '[0-9]+h' | head -n1 | tr -d 'h')"
    prm="$(printf '%s' "$prr" | grep -oE '[0-9]+m' | head -n1 | tr -d 'm')"
    prs="$(printf '%s' "$prr" | grep -oE '[0-9]+s' | head -n1 | tr -d 's')"
    pre=$(( $(now_epoch) + 10#${prh:-0} * 3600 + 10#${prm:-0} * 60 + 10#${prs:-0} ))
    printf '%s\n' "$pre"; return 0
  fi
  return 1
}

# Quota pool key: aliases that share an underlying subscription quota pool are tracked together.
pool_key() {
  case "$1" in
    claude|claude-opus)       echo "claude" ;;
    codex|codex-med)          echo "codex" ;;
    agy|agy-med|agy-neon)     echo "agy-gemini" ;;
    agy-sonnet|agy-opus)      echo "agy-claude" ;;
    gem-app|gem-app-hydrogen) echo "gem-app" ;;
    muse-app)                 echo "muse-app" ;;
    *)                        echo "$1" ;;
  esac
}

# Blocked-until notes live in $KIT_HOME (runtime state, never in the repo):
#   <pool>=<epoch>|<alias that took over, or none>
block_file() { printf '%s\n' "$KIT_HOME/model-blocks.env"; }
block_get() {
  bf="$(block_file)"; [ -f "$bf" ] || return 0
  k="$(pool_key "$1")"
  sed -n "s/^$k=\([0-9][0-9]*\).*$/\1/p" "$bf" | tail -n1
}
block_taken_by() {
  bf="$(block_file)"; [ -f "$bf" ] || return 0
  k="$(pool_key "$1")"
  sed -n "s/^$k=[0-9][0-9]*|\(.*\)$/\1/p" "$bf" | tail -n1
}
block_set() {
  bf="$(block_file)"; mkdir -p "$KIT_HOME"; bft="$bf.tmp.$$"
  k="$(pool_key "$1")"
  { [ -f "$bf" ] && sed "/^$k=/d" "$bf"; printf '%s=%s|%s\n' "$k" "$2" "${3:-none}"; } > "$bft" && mv "$bft" "$bf"
}
block_clear() {
  bf="$(block_file)"; [ -f "$bf" ] || return 0
  k="$(pool_key "$1")"
  bft="$bf.tmp.$$"; sed "/^$k=/d" "$bf" > "$bft" && mv "$bft" "$bf"
}

# Known aliases, for menus and validation.
ALIASES="claude-opus claude codex codex-ds codex-glm luna-oc ds-flash hy4-flash glm-flash glm agy agy-med agy-neon agy-sonnet agy-opus gem-app gem-app-hydrogen muse-app"

is_alias() { case " $ALIASES " in *" $1 "*) return 0;; esac; return 1; }
profile_allows_alias() {
  [ "$MODEL_PROFILE" = legacy ] && return 0
  case "$1" in codex|claude|claude-opus|agy|agy-med|agy-neon|agy-sonnet|agy-opus|gem-app|gem-app-hydrogen|muse-app) return 0 ;; esac
  return 1
}

# CLI binary required to run an alias headlessly.
alias_cli_bin() {
  case "$1" in
    claude|claude-opus) echo "claude" ;;
    codex|codex-ds|codex-glm) echo "codex" ;;
    agy|agy-med|agy-neon|agy-sonnet|agy-opus) echo "agy" ;;
    gem-app|gem-app-hydrogen) echo "gemini-app" ;;
    muse-app) echo "$KIT_LIB_DIR/muse-app" ;;
    luna-oc|ds-flash|hy4-flash|glm-flash|glm) echo "opencode" ;;
    *) return 1 ;;
  esac
}

# Pre-call availability check: profile allowed, not kill-switched, shared pool unblocked, CLI present.
# Returns 0 when available; prints a concise reason to stdout when unavailable if $2="--reason".
alias_available() {
  aa_a="$1"; aa_mode="${2:-}"; aa_now="${3:-$(now_epoch)}"
  if ! is_alias "$aa_a"; then
    [ "$aa_mode" = "--reason" ] && echo "unknown alias '$aa_a'"
    return 1
  fi
  if ! profile_allows_alias "$aa_a"; then
    [ "$aa_mode" = "--reason" ] && echo "unavailable in $MODEL_PROFILE profile"
    return 1
  fi
  if { [ "$aa_a" = "gem-app" ] || [ "$aa_a" = "gem-app-hydrogen" ]; } && [ "${GEM_APP_OFF:-0}" = 1 ]; then
    [ "$aa_mode" = "--reason" ] && echo "disabled by GEM_APP_OFF=1"
    return 1
  fi
  aa_bu="$(block_get "$aa_a")"
  if [ -n "$aa_bu" ] && [ "$aa_bu" -gt "$aa_now" ]; then
    [ "$aa_mode" = "--reason" ] && echo "pool $(pool_key "$aa_a") blocked until $(iso_utc "$aa_bu")"
    return 1
  fi
  if [ -z "${DELEGATE_TEST_RUN:-}" ]; then
    aa_bin="$(alias_cli_bin "$aa_a" 2>/dev/null || true)"
    case "$aa_a" in
      codex)
        if [ -n "${DELEGATE_CODEX_EXEC:-}" ]; then
          aa_first="${DELEGATE_CODEX_EXEC%% *}"
          command -v "$aa_first" >/dev/null 2>&1 || [ -x "$aa_first" ] || { [ "$aa_mode" = "--reason" ] && echo "CLI '$aa_first' not found"; return 1; }
        elif ! command -v codex >/dev/null 2>&1 && [ ! -x /Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex ]; then
          [ "$aa_mode" = "--reason" ] && echo "CLI 'codex' not found"
          return 1
        fi ;;
      muse-app)
        [ -x "$aa_bin" ] || { [ "$aa_mode" = "--reason" ] && echo "CLI '$aa_bin' not executable"; return 1; } ;;
      *)
        if [ -n "$aa_bin" ] && ! command -v "$aa_bin" >/dev/null 2>&1; then
          [ "$aa_mode" = "--reason" ] && echo "CLI '$aa_bin' not found"
          return 1
        fi ;;
    esac
  fi
  return 0
}

# --- Model metadata (Stage 2, spec v1.1 §4/§7) ---
# model_meta <alias> <field>: prints one MODEL_META column (family cap effort sec g3 edit use); 1 when unknown.
model_meta() {
  case "$2" in
    family) mm_c=2 ;; cap) mm_c=3 ;; effort) mm_c=4 ;; sec) mm_c=5 ;; g3) mm_c=6 ;; edit) mm_c=7 ;; use) mm_c=8 ;;
    *) return 1 ;;
  esac
  printf '%s\n' "$MODEL_META" | awk -v a="$1" -v c="$mm_c" '
    $1 == a && NF >= 8 { print $c; f = 1; exit }
    END { exit (f ? 0 : 1) }'
}
# Aliases that have a metadata row, in table order (the resolver's cost-efficient order).
model_meta_aliases() { printf '%s\n' "$MODEL_META" | awk 'NF >= 8 && $1 !~ /^#/ { print $1 }'; }
# G3 (★ steps): capability + security metadata, not model names. Needs g3=1, cap=3 and sec=full.
model_g3_eligible() {
  [ "$(model_meta "$1" g3 2>/dev/null)" = 1 ] && [ "$(model_meta "$1" cap 2>/dev/null)" = 3 ] &&
    [ "$(model_meta "$1" sec 2>/dev/null)" = full ]
}
# ★-reserved models (use=star: the Opus aliases). G3 runs them first.
model_star_reserved() { [ "$(model_meta "$1" use 2>/dev/null)" = star ]; }
g3_models() { for gm_a in $(model_meta_aliases); do model_g3_eligible "$gm_a" && printf '%s ' "$gm_a"; done; echo; }
tier_need() { case "$1" in cheap*) echo 1 ;; medium) echo 2 ;; *) echo 3 ;; esac; }

# resolve_chain <tier> <read|edit> [--available]
# The one availability-aware resolver for --tier steps. Keeps the tier's preference order (TIER_* in models.env),
# then, in the subscriptions profile, adds one qualified model for each shared quota pool the chain does not cover,
# taking the first available one in MODEL_META order. Qualified: profile allows it, use=any, sec=full, cap >= the
# tier's need, may --edit on edit steps; on star only G3-eligible models. So an exhausted pool on one provider fails
# over to another provider, with no model-to-model tables. ORCA_RESOLVE_EXTEND=0 keeps the preference list only.
# With --available, models that are unavailable right now (blocked pool, missing CLI, profile) are left out.
resolve_chain() {
  rc_tier="$1"; rc_mode="${2:-read}"; rc_avail="${3:-}"
  rc_tv="TIER_$(printf '%s' "$rc_tier" | tr a-z- A-Z_)_$( [ "$rc_mode" = edit ] && echo EDIT || echo READ)"
  rc_pref="$(eval "echo \${$rc_tv:-}")"
  [ -n "$rc_pref" ] || return 1
  rc_out=""
  for rc_m in $rc_pref; do case " $rc_out " in *" $rc_m "*) ;; *) rc_out="$rc_out $rc_m" ;; esac; done
  if [ "$MODEL_PROFILE" = subscriptions ] && [ "${ORCA_RESOLVE_EXTEND:-1}" != 0 ]; then
    rc_need="$(tier_need "$rc_tier")"; rc_pools=""
    for rc_m in $rc_out; do rc_pools="$rc_pools $(pool_key "$rc_m")"; done
    for rc_m in $(model_meta_aliases); do
      case " $rc_out " in *" $rc_m "*) continue ;; esac
      rc_pk="$(pool_key "$rc_m")"
      case " $rc_pools " in *" $rc_pk "*) continue ;; esac
      is_alias "$rc_m" && profile_allows_alias "$rc_m" || continue
      if [ "$rc_tier" = star ]; then
        model_g3_eligible "$rc_m" || continue
      else
        [ "$(model_meta "$rc_m" use)" = any ] && [ "$(model_meta "$rc_m" sec)" = full ] || continue
        [ "$(model_meta "$rc_m" cap)" -ge "$rc_need" ] 2>/dev/null || continue
      fi
      if [ "$rc_mode" = edit ]; then
        rc_e="$(model_meta "$rc_m" edit)"
        [ "$rc_e" = 1 ] || { [ "$rc_e" = star ] && [ "$rc_tier" = star ]; } || continue
      fi
      alias_available "$rc_m" "" || continue
      rc_out="$rc_out $rc_m"; rc_pools="$rc_pools $rc_pk"
    done
  fi
  if [ "$rc_avail" = --available ]; then
    rc_keep=""; for rc_m in $rc_out; do alias_available "$rc_m" "" && rc_keep="$rc_keep $rc_m"; done
    rc_out="$rc_keep"
  fi
  echo $rc_out
}

# Passive telemetry (spec v1.1 §1, Stage 2): one JSON line per run in $KIT_HOME/telemetry.jsonl (runtime state,
# never the repo). Arguments are key=value; a key ending in _n is written as a number (null when not a number).
# ORCA_TELEMETRY=0 turns it off; ORCA_TELEMETRY_FILE moves it. A failed write never fails the step.
telemetry_record() {
  [ "${ORCA_TELEMETRY:-1}" = 0 ] && return 0
  tr_f="${ORCA_TELEMETRY_FILE:-$KIT_HOME/telemetry.jsonl}"
  tr_line="{"; tr_sep=""
  for tr_kv in "$@"; do
    tr_k="${tr_kv%%=*}"; tr_v="${tr_kv#*=}"
    case "$tr_k" in
      *_n) case "$tr_v" in ''|*[!0-9]*) tr_v=null ;; esac; tr_line="$tr_line$tr_sep\"${tr_k%_n}\":$tr_v" ;;
      *)   if [ -z "$tr_v" ]; then tr_line="$tr_line$tr_sep\"$tr_k\":null"
           else tr_line="$tr_line$tr_sep\"$tr_k\":\"$(json_esc "$tr_v")\""; fi ;;
    esac
    tr_sep=","
  done
  { mkdir -p "$(dirname "$tr_f")" && printf '%s}\n' "$tr_line" >> "$tr_f"; } 2>/dev/null || true
  return 0
}

# Model family for cross-family review checks (G6). MODEL_META decides; the case list covers aliases without a row.
family() {
  fm_f="$(model_meta "$1" family 2>/dev/null || true)"
  [ -n "$fm_f" ] && { echo "$fm_f"; return 0; }
  case "$1" in
    agy-sonnet|agy-opus|claude|claude-opus) echo claude ;;
    agy|agy-med|agy-neon|gem-app|gem-app-hydrogen) echo gemini ;;
    luna-oc|codex)                          echo gpt ;;
    muse-app)                               echo muse ;;
    unresolved-path)                        echo unverified ;;
    glm-flash|glm|codex-glm)                echo glm ;;
    ds-flash|codex-ds)                      echo deepseek ;;
    hy4-flash)                              echo hy4 ;;
    *)                                      echo "$1" ;;
  esac
}

# Backward-compatible error classifier for legacy callers: quota vs temporary.
classify_err() {
  lc="$(printf '%s' "$1" | tr 'A-Z' 'a-z')"
  case "$lc" in
    *quota*|*"usage limit"*|*"rate limit"*|*"too many requests"*|*429*|*"insufficient_quota"*|*"limit reached"*|*"exceeded your"*|*resets*|*"try again after"*) echo quota ;;
    *) echo temporary ;;
  esac
}

# 6-class deterministic failure classifier (Stage 1):
#   quota | security | compatibility | environment | syntax | quality
classify_failure() { # <error-text> [exit-code]
  cf_lc="$(printf '%s' "${1:-}" | tr 'A-Z' 'a-z')"
  cf_rc="${2:-0}"
  # Quota takes precedence when explicit 429 / quota signals appear (matches Case 55).
  case "$cf_lc" in
    *quota*|*"usage limit"*|*"rate limit"*|*"too many requests"*|*429*|*"insufficient_quota"*|*"limit reached"*|*"exceeded your"*|*resets*|*"try again after"*)
      echo quota; return 0 ;;
  esac
  case "$cf_lc" in
    *"permission rejected"*|*"rejected permission"*|*"not signed in"*|*"account warning"*|*"unauthorized"*|*"forbidden"*|*" 401"*|*" 403"*|*"repo-guard"*|*"refusing --in"*|*"policy violation"*|*"blocked by security"*)
      echo security; return 0 ;;
  esac
  if [ "$cf_rc" -eq 77 ] || [ "$cf_rc" -eq 78 ]; then
    echo compatibility; return 0
  fi
  case "$cf_lc" in
    *"unsupported"*|*"unknown option"*|*"unknown flag"*|*"not supported"*|*"incompatible"*|*"same family"*|*"cannot edit"*|*"unavailable in the"*)
      echo compatibility; return 0 ;;
  esac
  if [ "$cf_rc" -eq 127 ] || [ "$cf_rc" -eq 142 ]; then
    echo environment; return 0
  fi
  case "$cf_lc" in
    *"command not found"*|*"no such file"*|*"enoent"*|*"timed out"*|*"timeout"*|*"econnrefused"*|*"connection refused"*|*"502 "*|*"503 "*|*"504 "*|*"service unavailable"*|*"overloaded"*|*"network"*)
      echo environment; return 0 ;;
  esac
  case "$cf_lc" in
    *"syntax error"*|*"parse error"*|*"jsondecodeerror"*|*"invalid json"*|*"unexpected token"*|*"unterminated"*)
      echo syntax; return 0 ;;
  esac
  echo quality
}

# Deterministic recovery action for each failure class.
failure_recovery() { # <class>
  case "$1" in
    quota)         echo "block-pool-and-fallback" ;;
    environment)   echo "retry-once-or-fallback" ;;
    syntax)        echo "repair-or-fallback" ;;
    quality)       echo "revise-or-escalate" ;;
    compatibility) echo "skip-and-fallback" ;;
    security)      echo "stop-or-skip-no-retry" ;;
    *)             echo "fallback" ;;
  esac
}

# Cap quota blocks at 30m (1800s); unknown resets also default to 1800s.
quota_block_reset() {
  q_cap=$(( $(now_epoch) + 1800 ))
  q_reset="$(parse_reset_epoch "$1")"
  if [ -z "$q_reset" ] || [ "$q_reset" -gt "$q_cap" ]; then
    q_reset="$q_cap"
  fi
  printf '%s\n' "$q_reset"
}

# gem-app: block until Google's own reset (no 30m cap), or retries would keep hitting an empty quota.
# Takes the latest reset of any used-up window, else the earliest; 5h when the quota can't be read.
gem_quota_reset() {
  gq=""
  if [ -z "${DELEGATE_TEST_RUN:-}" ] && command -v gemini-app >/dev/null 2>&1; then
    gq="$(gemini-app quota --json 2>/dev/null | python3 -c '
import sys, json, re, datetime
rows = re.findall(r"(\d+)% remaining.*?resets: (\S+?Z)", json.load(sys.stdin).get("text", ""))
ts = [(int(p), datetime.datetime.fromisoformat(r.replace("Z", "+00:00")).timestamp()) for p, r in rows]
out = [t for p, t in ts if p == 0]
print(int(max(out) if out else min(t for _, t in ts)))' 2>/dev/null)"
  fi
  [ -n "$gq" ] && [ "$gq" -gt "$(now_epoch)" ] && { echo "$gq"; return; }
  echo $(( $(now_epoch) + 18000 ))
}

# gem-app account warning signs (sign-in, terms, unusual activity): block for 7 days and alert loudly.
# Not plain 'verification': '[NATIVE_TURN_ABORTED] Native response failed verification' is a temporary reply error.
is_gem_account_warning() {
  printf '%s' "${1:-}" | grep -qiE 'not signed in|precondition|terms of service|unusual|captcha|verify (it.?s|that it.?s) you|verify your (identity|account)|suspend|disabled|unauthenticated|permission_denied|invalid_grant|reauth|sign in again'
}

# True on Hermes Linux VPS (or when HERMES_* session vars are set outside Orca); Figma is unavailable there.
is_hermes_runtime() {
  [ "${DELEGATE_FORCE_HERMES:-0}" = 1 ] && return 0
  [ "${DELEGATE_FORCE_ORCA:-0}" = 1 ] && return 1
  [ -n "${ORCA_AGENT_SESSION_ID:-}" ] && return 1
  [ "$(uname -s 2>/dev/null)" != Darwin ] && return 0
  [ -n "${HERMES_PROFILE:-}${HERMES_PROFILE_NAME:-}${HERMES_SESSION_PROFILE:-}" ] && return 0
  return 1
}

# Human label of the model actually behind an alias (for logs).
alias_model() {
  case "$1" in
    claude-opus) echo "claude $CLAUDE_OPUS_MODEL" ;;
    claude)      echo "claude $CLAUDE_MODEL" ;;
    codex)       echo "Codex subscription" ;;
    codex-ds)    echo "codex + $CODEX_DS_MODEL (OpenCode Go)" ;;
    codex-glm)   echo "codex + $CODEX_GLM_MODEL (OpenCode Go)" ;;
    luna-oc)     echo "$M_LUNA" ;;
    ds-flash)    echo "$M_DS_FLASH" ;;
    hy4-flash)   echo "${M_HY4_FLASH:-opencode-go/hy4-flash}" ;;
    glm-flash)   echo "$M_GLM_FLASH" ;;
    glm)         echo "$M_GLM" ;;
    agy-med)     echo "antigravity (${M_AGY_MED:-gemini-4-hydrogen-medium})" ;;
    agy)         echo "antigravity (${M_AGY:-gemini-4-hydrogen-high})" ;;
    agy-neon)    echo "antigravity (${M_AGY_NEON:-gemini-4-neon-high})" ;;
    agy-sonnet)  echo "antigravity (${M_AGY_SONNET:-claude-sonnet-5-5-medium})" ;;
    agy-opus)    echo "antigravity (${M_AGY_OPUS:-claude-opus-5-5-medium})" ;;
    muse-app)    echo "Muse consumer (model and quota unverified)" ;;
    gem-app)     echo "gemini app (${M_GEM_APP:-gemini-neon}, bot account)" ;;
    gem-app-hydrogen) echo "gemini app (${M_GEM_APP_HYDROGEN:-gemini-hydrogen}, same bot account)" ;;
    *)           echo "$1" ;;
  esac
}

# Headless command. Writes the model's final answer to $3.
# $4 = "edit" lets the model change files in the repo; otherwise read-only (where the tool supports it).
# $5 = optional run-log file: codex's banner (which names the model it really used) is saved there.
# DELEGATE_WEB=1 lets claude/claude-opus use web search and fetch, and codex live web search (desk research).
sq() { printf '%s' "$1" | sed "s/'/'\\\\''/g"; }

json_esc() { printf '%s' "$1" | perl -pe 's/\\/\\\\/g; s/"/\\"/g; s/[\x00-\x1f]/sprintf("\\u%04x",ord($&))/ge'; }

opencode_in_folders() {
  oc_in="${1:-}"
  [ -n "$oc_in" ] || return 0
  if [ -d "$oc_in" ]; then
    oc_in_clean="${oc_in%/}"; [ -n "$oc_in_clean" ] || oc_in_clean="/"
    oc_in_log="$(cd -L -- "$oc_in_clean" 2>/dev/null && pwd || true)"
    if [ -z "$oc_in_log" ]; then
      case "$oc_in_clean" in /*) oc_in_log="$oc_in_clean" ;; *) oc_in_log="$(pwd)/$oc_in_clean" ;; esac
    fi
    oc_in_real="$(cd -P -- "$oc_in_clean" 2>/dev/null && pwd -P || true)"
    for oc_cand in "$oc_in_log" "$oc_in_real"; do
      [ -n "$oc_cand" ] || continue
      printf '%s\n' "$oc_cand"
    done
  else
    oc_dir="$(dirname -- "$oc_in")"
    oc_dir_log="$(cd -L -- "$oc_dir" 2>/dev/null && pwd || true)"
    if [ -z "$oc_dir_log" ]; then
      case "$oc_dir" in
        /*) oc_dir_log="$oc_dir" ;;
        .)  oc_dir_log="$(pwd)" ;;
        *)  oc_dir_log="$(pwd)/$oc_dir" ;;
      esac
    fi
    oc_dir_real="$(cd -P -- "$oc_dir" 2>/dev/null && pwd -P || true)"
    for oc_dc in "$oc_dir_log" "$oc_dir_real"; do
      [ -n "$oc_dc" ] || continue
      printf '%s\n' "$oc_dc"
    done
    if [ -L "$oc_in" ]; then
      oc_sym_t="$(readlink -- "$oc_in" 2>/dev/null || true)"
      if [ -n "$oc_sym_t" ] && [ ! -d "$oc_in" ]; then
        case "$oc_sym_t" in /*) ;; *) oc_sym_t="${oc_dir_real:-$oc_dir_log}/$oc_sym_t" ;; esac
        oc_td_real="$(cd -P -- "$(dirname -- "$oc_sym_t")" 2>/dev/null && pwd -P || true)"
        if [ -n "$oc_td_real" ]; then
          printf '%s\n' "$oc_td_real"
        fi
      fi
    fi
  fi
}

opencode_in_suggest() {
  oc_in_path="${1:-}"
  oc_repo_dir="${2:-}"
  oc_repo_dir="${oc_repo_dir%/}"
  [ -n "$oc_repo_dir" ] || oc_repo_dir="$(repo_root)"
  oc_repo_dir="${oc_repo_dir%/}"
  oc_base="<file-you-need>"
  if [ -n "$oc_in_path" ] && [ ! -d "$oc_in_path" ]; then
    oc_cand_base="${oc_in_path##*/}"
    case "$oc_cand_base" in
      ''|.|..) ;;
      *) oc_base="$oc_cand_base" ;;
    esac
  fi
  printf '%s/.scratch/in/%s' "$oc_repo_dir" "$oc_base"
}

guard_in_paths() {
  oc_ins_list="${1:-}"
  [ -n "$oc_ins_list" ] || return 0

  oc_repo_root="$(repo_root)"
  oc_repo_log="$(cd -L -- "$oc_repo_root" 2>/dev/null && pwd || printf '%s' "${oc_repo_root%/}")"
  oc_repo_real="$(cd -P -- "$oc_repo_root" 2>/dev/null && pwd -P || printf '%s' "${oc_repo_root%/}")"
  oc_repo_log="${oc_repo_log%/}"; [ -n "$oc_repo_log" ] || oc_repo_log="/"
  oc_repo_real="${oc_repo_real%/}"; [ -n "$oc_repo_real" ] || oc_repo_real="/"

  oc_home_clean="${HOME%/}"
  oc_home_log=""
  oc_home_real=""
  if [ -n "$HOME" ]; then
    [ -n "$oc_home_clean" ] || oc_home_clean="/"
    oc_home_log="$(cd -L -- "$oc_home_clean" 2>/dev/null && pwd || printf '%s' "$oc_home_clean")"
    oc_home_real="$(cd -P -- "$oc_home_clean" 2>/dev/null && pwd -P || printf '%s' "$oc_home_clean")"
  fi
  while IFS= read -r oc_in; do
    [ -n "$oc_in" ] || continue
    while IFS= read -r oc_cand; do
      [ -n "$oc_cand" ] || continue
      if [ "$oc_repo_log" != "/" ]; then
        case "$oc_cand" in "$oc_repo_log"|"$oc_repo_log"/*) continue ;; esac
      fi
      if [ "$oc_repo_real" != "/" ]; then
        case "$oc_cand" in "$oc_repo_real"|"$oc_repo_real"/*) continue ;; esac
        # A path reached through a symlink (e.g. ~/code/product-workspace on Hermes) is in-repo if its real path is.
        oc_cand_real="$(cd -P -- "$oc_cand" 2>/dev/null && pwd -P || true)"
        case "$oc_cand_real" in "$oc_repo_real"|"$oc_repo_real"/*) continue ;; esac
      fi
      oc_reason=""
      if [ "$oc_cand" = "/" ]; then
        oc_reason="root"
      elif [ -n "$HOME" ]; then
        for oc_h in "$oc_home_clean" "$oc_home_log" "$oc_home_real"; do
          [ -n "$oc_h" ] || continue
          case "$oc_h" in
            "$oc_cand"|"$oc_cand"/*) oc_reason="home"; break ;;
          esac
          for oc_sub in Documents Desktop Downloads Library .ssh .aws .gnupg; do
            case "$oc_cand" in
              "$oc_h/$oc_sub"|"$oc_h/$oc_sub"/*) oc_reason="protected home folder ($oc_sub)"; break 2 ;;
            esac
          done
        done
      fi
      if [ -z "$oc_reason" ] && [ -f "$oc_cand/.env" ]; then
        oc_reason="contains .env"
      fi
      if [ -n "$oc_reason" ]; then
        oc_sug="$(opencode_in_suggest "$oc_in" "$oc_repo_root")"
        die "refusing --in $oc_in: granted folder $oc_cand is $oc_reason; copy the needed file to $oc_sug and pass $oc_sug instead"
      fi
    done <<EOF_DIRS
$(opencode_in_folders "$oc_in")
EOF_DIRS
  done <<EOF_INS
$oc_ins_list
EOF_INS
}

opencode_perm_json() {
  oc_mode="${1:-read}"
  oc_ins="${2:-}"
  oc_top="$(git rev-parse --show-toplevel 2>/dev/null || true)"
  oc_root="${oc_top:-$(pwd)}"
  oc_root_real="$(cd "$oc_root" 2>/dev/null && pwd -P || printf '%s' "$oc_root")"
  oc_global="${PROCESS_DIR:-${CODE_DIR:-$HOME/code}/product-workspace/global}"
  oc_global="${oc_global%/}"
  case "$oc_global" in */global/process) oc_global="${oc_global%/process}" ;; esac
  oc_tmp="${TMPDIR:-}"; oc_tmp="${oc_tmp%/}"
  oc_ext=""
  oc_add_ext() {
    oc_entry="\"$(json_esc "$1")\":\"allow\""
    case ",$oc_ext," in *,"$oc_entry",*) return 0 ;; esac
    oc_ext="${oc_ext:+$oc_ext,}$oc_entry"
  }
  for oc_p in "$oc_global" "/tmp" "$oc_tmp"; do
    [ -n "$oc_p" ] || continue
    oc_pr="$(cd "$oc_p" 2>/dev/null && pwd -P || true)"
    for oc_cand in "$oc_p" "$oc_pr"; do
      [ -n "$oc_cand" ] || continue
      oc_add_ext "$oc_cand/*"
    done
  done
  [ -d /private/tmp ] && oc_add_ext "/private/tmp/*"
  oc_gcd="$(git -C "$oc_root" rev-parse --git-common-dir 2>/dev/null || true)"
  if [ -n "$oc_gcd" ]; then
    case "$oc_gcd" in /*) ;; *) oc_gcd="$oc_root/$oc_gcd" ;; esac
    oc_gcd="$(cd "$oc_gcd" 2>/dev/null && pwd -P || printf '%s' "${oc_gcd%/}")"
    case "$oc_gcd" in
      "$oc_root_real"|"$oc_root_real"/*) ;;
      *) oc_add_ext "$oc_gcd/*" ;;
    esac
  fi
  if [ -n "$oc_ins" ]; then
    while IFS= read -r oc_in; do
      [ -n "$oc_in" ] || continue
      while IFS= read -r oc_cand; do
        [ -n "$oc_cand" ] || continue
        [ "$oc_cand" = "/" ] && oc_add_ext "/*" || oc_add_ext "$oc_cand/*"
      done <<EOF_DIRS
$(opencode_in_folders "$oc_in")
EOF_DIRS
    done <<EOF
$oc_ins
EOF
  fi
  if [ "$oc_mode" = edit ]; then
    if [ -n "$oc_top" ]; then
      oc_edit='{"*":"allow","..":"deny","../*":"deny",".git":"deny",".git/*":"deny"}'
    elif [ -n "$oc_gcd" ]; then
      oc_edit='"deny"'
    elif [ "$oc_root_real" = "/" ]; then
      oc_edit='"deny"'
    else
      oc_edit="{\"*\":\"deny\",\"$(json_esc "${oc_root_real#/}")/*\":\"allow\""
      [ "$oc_root" != "$oc_root_real" ] && [ "$oc_root" != "/" ] && oc_edit="$oc_edit,\"$(json_esc "${oc_root#/}")/*\":\"allow\""
      oc_edit="$oc_edit}"
    fi
  else
    oc_edit='"deny"'
  fi
  # shortcut: OpenCode bash rules match command prefixes (not resolved paths/redirections), and read-mode external_directory allows path-checked bash commands
  oc_bash=',"bash":{"git commit *":"deny","git push *":"deny","git -* commit *":"deny","git -* push *":"deny","rtk git commit *":"deny","rtk git push *":"deny","rtk git -* commit *":"deny","rtk git -* push *":"deny"}'
  printf '{"external_directory":{%s},"edit":%s%s}' "$oc_ext" "$oc_edit" "$oc_bash"
}

# Cached, parallel-safe headless OpenCode config home (PIPE-063, PIPE-091).
# Strips interactive-only plugins (status, markdown-memory, plus ponytail when DELEGATE_NO_PONYTAIL=1)
# from both opencode.json(c) and ~/.config/opencode/plugin(s)/, and disables global MCP servers unless
# requested (DELEGATE_NOTION=1 enables notion/Workers; DELEGATE_FIGMA=1 on Orca enables figma-console,
# never on Hermes). Cached per variant by mtime with atomic mv so parallel workers never race on rm -rf.
headless_xdg() {
  hx_src="${XDG_CONFIG_HOME:-$HOME/.config}"; hx_oc="$hx_src/opencode"
  hx_cfg="$hx_oc/opencode.json"; [ -f "$hx_cfg" ] || hx_cfg="$hx_oc/opencode.jsonc"  # Hermes uses .jsonc
  [ -f "$hx_cfg" ] || return 1
  hx_np="${DELEGATE_NO_PONYTAIL:-0}"
  hx_nt="${DELEGATE_NOTION:-0}"
  hx_fg="${DELEGATE_FIGMA:-0}"
  is_hermes_runtime && hx_fg=0
  hx_var="p$((1 - hx_np))-n${hx_nt}-f${hx_fg}"
  hx_d="$KIT_HOME/headless-xdg/$hx_var"
  hx_out="$hx_d/opencode/opencode.json"
  hx_rebuild=0
  if [ ! -s "$hx_out" ] || [ "$hx_cfg" -nt "$hx_out" ] || [ "$hx_oc" -nt "$hx_out" ]; then
    hx_rebuild=1
  else
    for hx_pd in "$hx_oc/plugin" "$hx_oc/plugins"; do
      [ -d "$hx_pd" ] && [ "$hx_pd" -nt "$hx_out" ] && { hx_rebuild=1; break; }
    done
  fi
  if [ "$hx_rebuild" -eq 0 ]; then
    printf '%s' "$hx_d"; return 0
  fi
  mkdir -p "$hx_d/opencode" || return 1
  for hx_e in "$hx_src"/* "$hx_src"/.[!.]*; do
    [ -e "$hx_e" ] || continue
    hx_b="${hx_e##*/}"; [ "$hx_b" = opencode ] && continue
    [ -L "$hx_d/$hx_b" ] || ln -s "$hx_e" "$hx_d/$hx_b" 2>/dev/null || true
  done
  for hx_e in "$hx_oc"/* "$hx_oc"/.[!.]*; do
    [ -e "$hx_e" ] || continue
    hx_b="${hx_e##*/}"
    case "$hx_b" in
      opencode.json|opencode.jsonc) continue ;;
      plugin|plugins)
        [ -L "$hx_d/opencode/$hx_b" ] && rm -f "$hx_d/opencode/$hx_b"
        mkdir -p "$hx_d/opencode/$hx_b" || continue
        for hx_pe in "$hx_e"/* "$hx_e"/.[!.]*; do
          [ -e "$hx_pe" ] || continue
          hx_pb="${hx_pe##*/}"
          hx_pbl="$(printf '%s' "$hx_pb" | tr 'A-Z' 'a-z')"
          case "$hx_pbl" in
            *status*|*markdown-memory*) rm -f "$hx_d/opencode/$hx_b/$hx_pb"; continue ;;
            *ponytail*) [ "$hx_np" = 1 ] && { rm -f "$hx_d/opencode/$hx_b/$hx_pb"; continue; } ;;
          esac
          ln -sfn "$hx_pe" "$hx_d/opencode/$hx_b/$hx_pb" 2>/dev/null || true
        done
        for hx_pl in "$hx_d/opencode/$hx_b"/* "$hx_d/opencode/$hx_b"/.[!.]*; do
          [ -L "$hx_pl" ] && [ ! -e "$hx_pl" ] && rm -f "$hx_pl"
        done
        continue ;;
    esac
    [ -L "$hx_d/opencode/$hx_b" ] || ln -s "$hx_e" "$hx_d/opencode/$hx_b" 2>/dev/null || true
  done
  hx_tmp="$hx_out.tmp.$$"
  python3 - "$hx_cfg" "$hx_tmp" "$hx_np" "$hx_nt" "$hx_fg" <<'EOPY' || { rm -f "$hx_tmp"; return 1; }
import json, re, sys
cfg_p, out_p, no_pony, want_notion, want_figma = sys.argv[1:6]
t = open(cfg_p, encoding="utf-8").read()
# JSONC: drop comments and trailing commas outside strings.
t = re.sub(r'"(?:\\.|[^"\\])*"|//[^\n]*|/\*.*?\*/', lambda m: m.group(0) if m.group(0)[0] == '"' else '', t, flags=re.S)
t = re.sub(r'"(?:\\.|[^"\\])*"|,(\s*[}\]])', lambda m: m.group(0) if m.group(0)[0] == '"' else m.group(1), t)
c = json.loads(t)
if isinstance(c.get("plugin"), list):
    keep_p = []
    for p in c["plugin"]:
        ps = str(p).lower()
        if "status" in ps or "markdown-memory" in ps:
            continue
        if no_pony == "1" and "ponytail" in ps:
            continue
        keep_p.append(p)
    c["plugin"] = keep_p
if isinstance(c.get("mcp"), dict):
    for k, v in c["mcp"].items():
        if not isinstance(v, dict):
            continue
        kl = k.lower()
        allow = (
            (want_notion == "1" and ("notion" in kl or "workers" in kl))
            or (want_figma == "1" and "figma" in kl and "figcraft" not in kl)
        )
        v["enabled"] = bool(allow)
with open(out_p, "w", encoding="utf-8") as fh:
    json.dump(c, fh, indent=2)
EOPY
  mv "$hx_tmp" "$hx_out" || { rm -f "$hx_tmp"; return 1; }
  printf '%s' "$hx_d"
}

nopony_xdg() { DELEGATE_NO_PONYTAIL=1 headless_xdg; }

# Cached, parallel-safe CLI flag check: cli_has_flag <bin> <flag>.
# Refreshes cache when filesystem identity metadata or resolved path/target changes.
cli_has_flag() {
  local chf_bin chf_flag chf_path chf_dir chf_key chf_cache chf_stat chf_tgt chf_meta chf_need chf_have chf_src chf_tmp
  chf_bin="$1"; chf_flag="$2"
  [ -n "$chf_bin" ] && [ -n "$chf_flag" ] || return 1
  chf_path="$(command -v "$chf_bin" 2>/dev/null)" || return 1
  [ -e "$chf_path" ] || return 1
  chf_dir="$KIT_HOME/cli-flags"
  chf_key="$(printf '%s' "$chf_bin" | sed 's/[^A-Za-z0-9._-]/_/g')"
  chf_cache="$chf_dir/$chf_key.txt"
  chf_stat="$(stat -L -f '%d:%i:%z:%m:%c' "$chf_path" 2>/dev/null)" || chf_stat=""
  case "$chf_stat" in *[!0-9:]*|:*|*:) chf_stat="" ;; esac
  if [ -z "$chf_stat" ]; then
    chf_stat="$(stat -L -c '%d:%i:%s:%Y:%Z' "$chf_path" 2>/dev/null)" || chf_stat=""
    case "$chf_stat" in *[!0-9:]*|:*|*:) chf_stat="" ;; esac
  fi
  chf_tgt="$(readlink "$chf_path" 2>/dev/null || true)"
  chf_meta=""
  [ -n "$chf_stat" ] && chf_meta="#cli-flags-meta:path=$chf_path|stat=$chf_stat|target=$chf_tgt"
  chf_need=1
  if [ -n "$chf_meta" ] && [ -f "$chf_cache" ]; then
    IFS= read -r chf_have < "$chf_cache" 2>/dev/null || chf_have=""
    [ "$chf_have" = "$chf_meta" ] && chf_need=0
  fi
  chf_src=""
  [ -n "$chf_meta" ] && chf_src="$chf_cache"
  if [ "$chf_need" -eq 1 ] && [ -n "$chf_meta" ]; then
    if mkdir -p "$chf_dir" 2>/dev/null; then
      chf_tmp="$(mktemp "$chf_cache.tmp.XXXXXX" 2>/dev/null || printf '%s.tmp.%s.%s' "$chf_cache" "$$" "$RANDOM")"
      if { printf '%s\n' "$chf_meta"; "$chf_path" --help </dev/null 2>&1 || true; } > "$chf_tmp" 2>/dev/null && mv "$chf_tmp" "$chf_cache" 2>/dev/null; then
        chf_need=0
      else
        rm -f "$chf_tmp" 2>/dev/null
        chf_src=""
      fi
    else
      chf_src=""
    fi
  fi
  if [ -n "$chf_src" ] && [ "$chf_need" -eq 0 ]; then
    awk -v f="$chf_flag" 'NR > 1 {
      s = $0
      while ((i = index(s, f)) > 0) {
        b = (i == 1) ? "" : substr(s, i - 1, 1)
        a = substr(s, i + length(f), 1)
        if (b !~ /[A-Za-z0-9_-]/ && a !~ /[A-Za-z0-9_-]/) { ok = 1; exit 0 }
        s = substr(s, i + 1)
      }
    } END { exit (ok ? 0 : 1) }' "$chf_src"
  else
    { "$chf_path" --help </dev/null 2>&1 || true; } | awk -v f="$chf_flag" '{
      s = $0
      while ((i = index(s, f)) > 0) {
        b = (i == 1) ? "" : substr(s, i - 1, 1)
        a = substr(s, i + length(f), 1)
        if (b !~ /[A-Za-z0-9_-]/ && a !~ /[A-Za-z0-9_-]/) { ok = 1; exit 0 }
        s = substr(s, i + 1)
      }
    } END { exit (ok ? 0 : 1) }'
  fi
}

headless_cmd() {
  a="$1"; pf="$2"; out="$3"; mode="${4:-read}"; rl="${5:-/dev/null}"; ins_arg="${6:-}"
  q_pf="$(sq "$pf")"; q_out="$(sq "$out")"; q_rl="$(sq "$rl")"
  p="\"\$(cat -- '$q_pf')\""
  if [ "$mode" = edit ]; then
    cx="--sandbox workspace-write"; cl="--permission-mode acceptEdits"
    ag="--mode accept-edits --dangerously-skip-permissions"
  else
    cx="--sandbox read-only"; cl="--permission-mode plan"
    ag="--mode plan --dangerously-skip-permissions"
  fi
  add_dirs=""
  if [ -n "$ins_arg" ]; then
    seen_dirs=""
    nl='
'
    while IFS= read -r oc_in; do
      [ -n "$oc_in" ] || continue
      while IFS= read -r oc_cand; do
        [ -n "$oc_cand" ] || continue
        case "$nl$seen_dirs$nl" in
          *"$nl$oc_cand$nl"*) continue ;;
        esac
        seen_dirs="${seen_dirs:+$seen_dirs$nl}$oc_cand"
        add_dirs="$add_dirs --add-dir '$(sq "$oc_cand")'"
      done <<EOF_DIRS
$(opencode_in_folders "$oc_in")
EOF_DIRS
    done <<EOF_INS
$ins_arg
EOF_INS
  fi
  ct=""
  oc_add_ct() { ct="${ct:+$ct,}$1"; }
  # Pre-approve Notion MCP for claude -p only when enabled (default on for direct headless_cmd calls; delegate gates via DELEGATE_NOTION).
  if [ "${DELEGATE_NOTION:-1}" = 1 ]; then
    oc_add_ct "mcp__claude_ai_Notion,mcp__Workers"
  fi
  # Figma (figma-console, PIPE-089/091): Orca Mac only (unavailable on Hermes); read steps get plugin read tools only, edit gets server.
  # No figma_get_file_data: on the Starter plan a few REST file reads use up the allowance (429 for about a day).
  if [ "${DELEGATE_FIGMA:-1}" = 1 ] && ! is_hermes_runtime; then
    if [ "$mode" = edit ]; then oc_add_ct "mcp__figma-console"
    else for ft in get_status list_open_files get_selection take_screenshot capture_screenshot get_component get_component_details \
        get_component_image enable_toolsets get_variables get_styles get_text_styles get_comments get_annotations search_components get_design_system_summary get_token_values; do
      oc_add_ct "mcp__figma-console__figma_$ft"; done
    fi
  fi
  # Edit steps may run only these checks; anything else (commit, push, rm, curl, env...) is denied in -p.
  # shortcut: pytest/unittest/test-*.sh run code the worker can edit, so keys.env is also dropped below; a real sandbox is the upgrade.
  # The rtk hook (Mac) rewrites git/ls/grep to `rtk ...` before the permission check, so both forms are listed.
  # It also rewrites both `python3 -m pytest` and `pytest` to `rtk pytest`, so both forms are listed in edit-mode allowedTools.
  if [ "$mode" = edit ]; then
    for b in "git status:*" "git diff:*" "git branch --show-current" "ls:*" "grep:*"; do oc_add_ct "Bash($b),Bash(rtk $b)"; done
    oc_add_ct "Bash(python3 -m pytest:*),Bash(rtk bypass python3 -m pytest:*),Bash(rtk pytest:*),Bash(pytest:*),Bash(python3 -m unittest:*),Bash(bash global/bin/tests/test-*)"
  fi
  [ "${DELEGATE_WEB:-0}" = 1 ] && oc_add_ct "WebSearch,WebFetch"
  [ -n "$ct" ] && cl="$cl --allowedTools '$ct'"
  oxe=""
  if [ "${DELEGATE_NO_PONYTAIL:-0}" = 1 ]; then
    cl="$cl --settings '{\"enabledPlugins\":{\"ponytail@ponytail\":false}}'"
  fi
  case "$a" in
    luna-oc|ds-flash|hy4-flash|glm-flash|glm)
      oxd="$(headless_xdg 2>/dev/null)" && oxe="XDG_CONFIG_HOME='$(sq "$oxd")' " ;;
  esac
  case "$a" in
    claude|claude-opus)
      for cl_f in --disable-slash-commands --no-session-persistence --no-chrome; do
        cli_has_flag claude "$cl_f" && cl="$cl $cl_f"
      done
      if [ "${DELEGATE_NOTION:-1}" != 1 ] && { [ "${DELEGATE_FIGMA:-1}" != 1 ] || is_hermes_runtime; }; then
        cli_has_flag claude --strict-mcp-config && cl="$cl --strict-mcp-config"
      fi ;;
  esac
  ce=""; for v in $KIT_KEY_VARS; do ce="$ce -u $v"; done; [ -n "$ce" ] && ce="env$ce "
  # When a bot that is itself a Codex session runs `codex exec`, the child inherits CODEX_* variables
  # (session, thread, home...) and can behave differently from a plain Terminal run (e.g. it answers
  # without opening any file). Start the child clean. Set DELEGATE_KEEP_CODEX_ENV=1 to keep them.
  sc='for v in $(env | cut -d= -f1 | grep "^CODEX_"); do unset "$v"; done; '
  [ "${DELEGATE_KEEP_CODEX_ENV:-0}" = 1 ] && sc=""
  # Legacy Codex keeps the original `codex exec` invocation. Subscription
  # workers use native Luna and ignore user MCP config; detect the bundled Mac CLI.
  cxe="${DELEGATE_CODEX_EXEC:-codex exec}"
  cx_isolation=""
  cx_model=""
  cx_effort=""
  if [ "$MODEL_PROFILE" = subscriptions ]; then
    if [ -z "${DELEGATE_CODEX_EXEC:-}" ] && ! command -v codex >/dev/null 2>&1 && [ -x /Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex ]; then
      cxe='/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex exec'
    fi
    cx_isolation="--ignore-user-config"
    cx_model="${M_CODEX:-gpt-6-luna}"
    # Allowlist: the value is spliced into an eval'd command line.
    case "${M_CODEX_EFFORT:-}" in low|medium|high|xhigh) cx_effort="$M_CODEX_EFFORT" ;; esac
  fi
  # Codex searches a cached index by default; --web steps get live results.
  cx_web=""; [ "${DELEGATE_WEB:-0}" = 1 ] && cx_web=" -c web_search='\"live\"'"
  # codex: --sandbox read-only (not --add-dir) enforces read-only for read steps.
  case "$a" in
    codex)       echo "${sc}$cxe${cx_isolation:+ $cx_isolation}${cx_model:+ -c model='$cx_model'}${cx_effort:+ -c model_reasoning_effort='$cx_effort'}$cx_web $cx$add_dirs --output-last-message '$q_out' $p >'$q_rl' 2>&1" ;;
    codex-ds)    echo "${sc}$cxe $cx$add_dirs --profile ds-flash --output-last-message '$q_out' $p >'$q_rl' 2>&1" ;;
    codex-glm)   echo "${sc}$cxe $cx$add_dirs --profile glm-flash --output-last-message '$q_out' $p >'$q_rl' 2>&1" ;;
    claude)      echo "${ce}claude --model $CLAUDE_MODEL $cl$add_dirs -p $p > '$q_out'" ;;
    claude-opus) echo "${ce}claude --model $CLAUDE_OPUS_MODEL $cl$add_dirs -p $p > '$q_out'" ;;
    agy-med)     echo "agy --model ${M_AGY_MED:-gemini-4-hydrogen-medium} $ag$add_dirs --print $p > '$q_out'" ;;
    agy)         echo "agy --model ${M_AGY:-gemini-4-hydrogen-high} $ag$add_dirs --print $p > '$q_out'" ;;
    agy-neon)    echo "agy --model ${M_AGY_NEON:-gemini-4-neon-high} $ag$add_dirs --print $p > '$q_out'" ;;
    agy-sonnet)  echo "agy --model ${M_AGY_SONNET:-claude-sonnet-5-5-medium} $ag$add_dirs --print $p > '$q_out'" ;;
    agy-opus)    echo "agy --model ${M_AGY_OPUS:-claude-opus-5-5-medium} $ag$add_dirs --print $p > '$q_out'" ;;
    muse-app)
      echo "'$(sq "$KIT_LIB_DIR/muse-app")' --pipeline-output < '$q_pf' > '$q_out'"
      ;;
    gem-app|gem-app-hydrogen)
      gmodel="${M_GEM_APP:-gemini-neon}"
      [ "$a" != gem-app-hydrogen ] || gmodel="${M_GEM_APP_HYDROGEN:-gemini-hydrogen}"
      # One plain question with the inputs attached: no tool loop (fewer, human-like requests; PIPE-074).
      # Web steps too: `ask` searches the web by itself when the step asks (PIPE-081).
      # gem-app cannot open files: the shared prompt's "read AGENTS.md / the task log" would make it give up.
      gsys="-s 'You cannot open files or run tools. Everything you get is included in this message (attached files or text below the instructions). Skip any instruction to open, read or check a file that is not included, and do not count that as a reason to fail; do the step with what you have. When your answer is complete, end it with one last line that says only GEMINI_ANSWER_END.'"
      gf=""
      # UI/Dev steps (ponytail on, PIPE-063): also attach the ponytail skill and the repo's graphify summary (PIPE-075).
      gx=""
      if [ "${DELEGATE_NO_PONYTAIL:-0}" != 1 ]; then
        gpt="${DELEGATE_SKILLS_DIR:-}/ponytail/SKILL.md"; [ -n "${DELEGATE_SKILLS_DIR:-}" ] && [ -f "$gpt" ] && gx="$gpt"
        ggr="$(repo_root)/graphify-out/GRAPH_REPORT.md"; [ -f "$ggr" ] && gx="${gx:+$gx
}$ggr"
      fi
      gseen="
"; gcount=0
      while IFS= read -r gi; do
        [ -f "$gi" ] && [ ! -L "$gi" ] || continue
        case "$gseen" in *"
$gi
"*) continue ;; esac  # ponytail may also be a --skill input
        gseen="$gseen$gi
"
        gcount=$(( ${gcount:-0} + 1 )); [ "$gcount" -le 16 ] || continue  # gemini-app limit; the caller's own files come first
        case "$(printf '%s' "$gi" | tr 'A-Z' 'a-z')" in
          *.png|*.jpg|*.jpeg|*.webp|*.gif) gf="$gf -i '$(sq "$gi")'" ;;
          *) gf="$gf -f '$(sq "$gi")'" ;;
        esac
      done <<EOF_GEM
$ins_arg
$gx
EOF_GEM
      # </dev/null: gemini-app reads stdin as extra input and would wait forever without it.
      # --stream: on long answers Gemini finishes but never sends its done signal, so gemini-app
      # fails with NATIVE_TURN_TIMEOUT and --no-stream throws the answer away (GEM-STREAM-001).
      # Streaming keeps the text; a failed run counts only if the answer ends with GEMINI_ANSWER_END.
      # Then strip the marker and Gemini's [span_N](start_span) citation markers.
      echo "( gemini-app ask -m $gmodel --stream --timeout 600 $gsys$gf $p < /dev/null > '$q_out'; g_rc=\$?; [ \$g_rc -eq 0 ] || { grep -v '^[[:space:]]*\$' '$q_out' | tail -n 3 | grep -q 'GEMINI_ANSWER_END' && echo 'note: gem-app did not send its done signal; kept the complete answer' >&2; } ) && sed -E -e 's/\\[span_[0-9]+\\]\\((start|end)_span\\)//g' -e '/GEMINI_ANSWER_END/d' '$q_out' > '$q_out.s' && mv '$q_out.s' '$q_out'" ;;
    luna-oc|ds-flash|hy4-flash|glm-flash|glm)
      case "$a" in
        luna-oc)   oc_m="$M_LUNA" ;;
        ds-flash)  oc_m="$M_DS_FLASH" ;;
        hy4-flash) oc_m="${M_HY4_FLASH:-opencode-go/hy4-flash}" ;;
        glm-flash) oc_m="$M_GLM_FLASH" ;;
        glm)       oc_m="$M_GLM" ;;
      esac
      printf '%s\n' "${oxe}OPENCODE_PERMISSION='$(sq "$(opencode_perm_json "$mode" "$ins_arg")")' opencode run --model $oc_m $p > '$q_out'" ;;
    *)           return 1 ;;
  esac
}

# Extract a concise permission-rejection message from OpenCode runlog+stderr output.
opencode_perm_rejected_msg() {
  case "$1" in
    *"The user rejected permission to use this specific tool call"*)
      pr_line="$(printf '%s\n' "$1" | grep -E 'permission requested: [^[:space:]]+ \(.*\); auto-rejecting' | tail -n 1)"
      if [ -n "$pr_line" ]; then
        pr_tool="$(printf '%s\n' "$pr_line" | sed -nE 's/.*permission requested: ([^[:space:]]+) \((.*)\); auto-rejecting.*/\1/p')"
        pr_path="$(printf '%s\n' "$pr_line" | sed -nE 's/.*permission requested: ([^[:space:]]+) \((.*)\); auto-rejecting.*/\2/p')"
        if [ -n "$pr_tool" ] && [ -n "$pr_path" ]; then
          printf 'permission rejected: %s %s\n' "$pr_tool" "$pr_path"
          return 0
        fi
      fi
      printf 'permission rejected\n'
      return 0
      ;;
  esac
  return 1
}

# Find the task log: explicit id, else the most recently changed log in this repo.
task_log() {
  root="$(repo_root)"; id="$1"
  mkdir -p "$root/docs/logs"
  if [ -n "$id" ]; then echo "$root/docs/logs/$id.md"; return; fi
  latest="$(ls -t "$root"/docs/logs/*.md 2>/dev/null | head -n 1)"
  [ -n "$latest" ] && echo "$latest"
}

# Review rounds (ROUNDLIMIT-001), every role. delegate --task marks "- Round: edit <alias>" under each
# successful worker entry (read or --edit); critique logs "- Found: verdict: pass|fail (...)".
# round_fails = failed review rounds IN A ROW after work by <alias>. A round is everything logged after one
# Round mark: any fail verdict in it (e.g. 1 of 2 critics) makes it a failed round; a round with only passes
# resets the count for every alias (the loop ended). Escalating to a new alias starts at 0.
ROUND_LIMIT="${ROUND_LIMIT:-2}"
round_fails() { # <logfile> <alias>
  [ -f "$1" ] || { echo 0; return; }
  awk -v a="$2" '
    function flush() { if (sf) { if (cur == a) n++ } else if (sp) n = 0; sf = 0; sp = 0 }
    /^- Round: edit / { flush(); cur = $4; next }
    /^- Found: verdict: fail/ { sf = 1 }
    /^- Found: verdict: pass/ { sp = 1 }
    END { flush(); print n + 0 }' "$1"
}
round_mark() { # <logfile> <alias> [repo-relative output]: the alias that really ran, and (Stage 2) the file it wrote
  if [ -n "${3:-}" ]; then printf -- "- Round: edit %s -> %s\n" "$2" "$3" >> "$1"
  else printf -- "- Round: edit %s\n" "$2" >> "$1"; fi
}
# Personal projects (MUSE_PERSONAL_REPOS in models.env): Muse is opted in automatically when this repo's origin is
# one of them, so callers need no per-call MUSE_* prefix there. "*" means every repo with an origin. A repo whose
# name matches a pattern in MUSE_NOT_PERSONAL (shell globs, e.g. *whiteboard*) is never opted in. An explicit
# MUSE_APP_ENABLED (even 0) and MUSE_SENSITIVE_DATA=1 always win. Every other repo keeps the per-call opt-in.
muse_personal_repo() { # 0 when this repo is on MUSE_PERSONAL_REPOS ("*" = all) and not on MUSE_NOT_PERSONAL
  [ -n "${MUSE_PERSONAL_REPOS:-}" ] || return 1
  mp_url="$(git remote get-url origin 2>/dev/null)" || return 1
  mp_name="${mp_url%/}"; mp_name="${mp_name##*/}"; mp_name="${mp_name##*:}"; mp_name="${mp_name%.git}"
  [ -n "$mp_name" ] || return 1
  mp_glob=1; case "$-" in *f*) mp_glob=0 ;; esac; set -f  # patterns must not expand to file names
  mp_skip=0
  for mp_pat in ${MUSE_NOT_PERSONAL:-}; do
    # shellcheck disable=SC2254
    case "$mp_name" in $mp_pat) mp_skip=1; break ;; esac
  done
  [ "$mp_glob" -eq 1 ] && set +f
  [ "$mp_skip" -eq 0 ] || return 1
  case " $MUSE_PERSONAL_REPOS " in *" * "*|*" $mp_name "*) return 0 ;; esac
  return 1
}
# muse_policy_ok <prompt file> [input files, one per line]: 0 when Meta's personal-use policy check accepts what Muse
# would read (no sensitive or third-party data, personal scope). Shared by delegate and critique.
muse_policy_ok() {
  mp_mod="$KIT_LIB_DIR/../ai-connect/controlled-edit/provider-policy.mjs"
  MUSE_POLICY_MOD="$mp_mod" MUSE_POLICY_FILES="${2:-}" MUSE_POLICY_FILE="$1" node --input-type=module -e '
    import fs from "node:fs";
    import { pathToFileURL } from "node:url";
    const { enforceEditProviderPolicy } = await import(pathToFileURL(process.env.MUSE_POLICY_MOD).href);
    const files = (process.env.MUSE_POLICY_FILES || "").split("\n").map((s) => s.trim()).filter(Boolean);
    const text = fs.readFileSync(process.env.MUSE_POLICY_FILE, "utf8");
    try {
      enforceEditProviderPolicy({
        provider: "muse-app",
        usageScope: process.env.MUSE_USAGE_SCOPE,
        noThirdPartyData: process.env.MUSE_NO_THIRD_PARTY_DATA,
        sensitive: process.env.MUSE_SENSITIVE_DATA === "1",
        taskTier: "standard",
        authorizedFiles: files,
        prompt: text,
      });
    } catch (err) {
      console.error(err.message || String(err));
      process.exit(1);
    }
  '
}
# muse_can_run: 0 when Muse may run here at all (opted in for this repo, personal scope, no sensitive data).
muse_can_run() {
  [ "${MUSE_SENSITIVE_DATA:-0}" != 1 ] && [ "${MUSE_APP_ENABLED:-0}" = 1 ] &&
    [ "${MUSE_USAGE_SCOPE:-}" = personal ] && [ "${MUSE_NO_THIRD_PARTY_DATA:-0}" = 1 ]
}
muse_personal_optin() {
  [ -z "${MUSE_APP_ENABLED+x}" ] || return 0
  [ "${MUSE_SENSITIVE_DATA:-0}" != 1 ] || return 0
  muse_personal_repo && export MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1
  return 0
}

# One-at-a-time locks shared by every tool (Stage 2; used for muse-app). The lock is a symlink whose target is the
# holder's PID, so taking it and naming the holder is one atomic step (no window with a lock but no PID). A lock whose
# holder is gone is cleared only under a second ".clean" lock, and re-checked there, so two callers can never remove
# each other's fresh lock. A reused PID keeps a lock busy until that process ends (fails safe: busy, never overlap).
pid_alive() { [ -n "$1" ] && { kill -0 "$1" 2>/dev/null || ps -p "$1" >/dev/null 2>&1; }; }
kit_lock_path() { printf '%s/locks/%s.lock\n' "$KIT_HOME" "$1"; }
kit_lock_busy() { # <name>: 0 when another live process holds it
  kb_l="$(kit_lock_path "$1")"; kb_p="$(readlink "$kb_l" 2>/dev/null)"
  [ -n "$kb_p" ] && [ "$kb_p" != "${KIT_LOCK_PID:-$$}" ] && pid_alive "$kb_p"
}
kit_lock_take() { # <name>: 0 when this process now holds the lock (or already did)
  kt_me="${KIT_LOCK_PID:-$$}"; kt_l="$(kit_lock_path "$1")"
  mkdir -p "$KIT_HOME/locks" 2>/dev/null || return 1
  ln -s "$kt_me" "$kt_l" 2>/dev/null && return 0
  kt_p="$(readlink "$kt_l" 2>/dev/null)"
  [ "$kt_p" = "$kt_me" ] && return 0
  pid_alive "$kt_p" && return 1
  # The holder is gone. Clean up under a guard link so only one process reclaims; every removal re-checks that the
  # link still names the dead PID it checked, and the guard is removed only by the process that owns it.
  kt_g="$kt_l.clean"
  if ! ln -s "$kt_me" "$kt_g" 2>/dev/null; then
    kt_gp="$(readlink "$kt_g" 2>/dev/null)"
    { [ -z "$kt_gp" ] || pid_alive "$kt_gp"; } && return 1
    [ "$(readlink "$kt_g" 2>/dev/null)" = "$kt_gp" ] && rm -f "$kt_g"
    ln -s "$kt_me" "$kt_g" 2>/dev/null || return 1
  fi
  [ "$(readlink "$kt_g" 2>/dev/null)" = "$kt_me" ] || return 1
  kt_p2="$(readlink "$kt_l" 2>/dev/null)"
  if [ -n "$kt_p2" ] && ! pid_alive "$kt_p2" && [ "$(readlink "$kt_l" 2>/dev/null)" = "$kt_p2" ]; then rm -f "$kt_l"; fi
  ln -s "$kt_me" "$kt_l" 2>/dev/null; kt_rc=$?
  [ "$(readlink "$kt_g" 2>/dev/null)" = "$kt_me" ] && rm -f "$kt_g"
  return $kt_rc
}
kit_lock_release() { # <name>: removes the lock only if this process holds it
  kr_l="$(kit_lock_path "$1")"
  [ "$(readlink "$kr_l" 2>/dev/null)" = "${KIT_LOCK_PID:-$$}" ] && rm -f "$kr_l"
  return 0
}
# Jobs at once (Ivan, 2026-12-13): GEM_APP_MAX and MUSE_MAX_CONCURRENT in models.env, 1 or 2 (anything else = 1).
# Slot 1 keeps the old lock name, slot 2 adds ".2", so a holder from before this change is still respected.
kit_slots_max() { # <gem-app|muse-app>
  case "$1" in gem-app) km_v="${GEM_APP_MAX:-1}" ;; muse-app) km_v="${MUSE_MAX_CONCURRENT:-1}" ;; *) km_v=1 ;; esac
  case "$km_v" in 2) echo 2 ;; *) echo 1 ;; esac
}
kit_slot_name() { [ "$2" -le 1 ] && echo "$1" || echo "$1.$2"; } # <name> <n>
kit_slot_take() { # <name>: takes the first free slot (kit_lock_take), sets KIT_SLOT to its lock name; 1 when all are busy
  KIT_SLOT=""; ks_i=1; ks_max="$(kit_slots_max "$1")"
  while [ "$ks_i" -le "$ks_max" ]; do
    ks_n="$(kit_slot_name "$1" "$ks_i")"
    kit_lock_take "$ks_n" && { KIT_SLOT="$ks_n"; return 0; }
    ks_i=$((ks_i + 1))
  done
  return 1
}
kit_slots_busy() { # <name>: 0 when every slot is held by another live process
  kb_i=1; kb_max="$(kit_slots_max "$1")"
  while [ "$kb_i" -le "$kb_max" ]; do kit_lock_busy "$(kit_slot_name "$1" "$kb_i")" || return 1; kb_i=$((kb_i + 1)); done
  return 0
}
# gem-app slots are directories with a pid file (PIPE-074 format, shared by delegate and critique).
# gem_slot_take [pid]: sets GEM_SLOT to the directory taken; 1 when every slot is busy.
gem_slot_take() {
  GEM_SLOT=""; gs_pid="${1:-$$}"; mkdir -p "$KIT_HOME/locks" 2>/dev/null || return 1
  gs_i=1; gs_max="$(kit_slots_max gem-app)"
  while [ "$gs_i" -le "$gs_max" ]; do
    gs_d="$KIT_HOME/locks/$(kit_slot_name gem-app "$gs_i")"
    if ! mkdir "$gs_d" 2>/dev/null; then
      gs_h="$(cat "$gs_d/pid" 2>/dev/null)"
      if [ -n "$gs_h" ] && kill -0 "$gs_h" 2>/dev/null; then gs_i=$((gs_i + 1)); continue; fi
      rm -rf "$gs_d"; mkdir "$gs_d" 2>/dev/null || { gs_i=$((gs_i + 1)); continue; }
    fi
    echo "$gs_pid" > "$gs_d/pid"; GEM_SLOT="$gs_d"; return 0
  done
  return 1
}
gem_busy_why() { [ "$(kit_slots_max gem-app)" = 2 ] && echo "gem-app busy (two calls at a time)" || echo "gem-app busy (one call at a time)"; }
muse_busy_why() { [ "$(kit_slots_max muse-app)" = 2 ] && echo "muse-app busy (two Muse calls at a time)" || echo "muse-app busy (one Muse call at a time)"; }
# post_author <logfile> [repo-relative file]...: the alias that actually wrote the work under review (G6, post-fallback).
# The latest round mark that names one of the files wins; with no such mark (older logs, edit-mode work, files the
# pipeline didn't write) it falls back to the latest round mark of any kind. Prints nothing when the log has none.
REPO_REL_UNRESOLVED="//unresolved//"  # repo_rel's answer when a path can't be resolved with confidence
post_author() {
  pa_l="$1"; shift
  # A path repo_rel couldn't resolve fails closed: the author is reported as unresolved-path (family: unverified).
  for pa_x in "$@"; do [ "$pa_x" = "$REPO_REL_UNRESOLVED" ] && { echo unresolved-path; return 0; }; done
  [ -f "$pa_l" ] || return 0
  pa_w=""; for pa_x in "$@"; do pa_w="$pa_w$pa_x
"; done
  PA_FILES="$pa_w" awk '
    BEGIN { n = split(ENVIRON["PA_FILES"], w, "\n"); for (i = 1; i <= n; i++) if (w[i] != "") want[w[i]] = 1 }
    /^- Round: edit / { last = $4; p = $0; if (sub(/^- Round: edit [^ ]+ -> /, "", p) && (p in want)) hit = $4 }
    END { print (hit != "" ? hit : last) }' "$pa_l"
}
# repo_rel <path>: the path relative to the repo root (real paths), as delegate writes it in round marks.
repo_rel() { # <path>: the path relative to the repo root, as the round marks record it; else the path unchanged
  # Resolves the whole path (folders and a final symlink) and, on a case-insensitive disk, the file name's on-disk
  # spelling, so a symlink or a case variant can't dodge the G6 author match in post_author.
  rr_top="$(repo_root 2>/dev/null)"; [ -n "$rr_top" ] || { printf '%s\n' "$1"; return 0; }
  rr_r="$(cd -P -- "$rr_top" 2>/dev/null && pwd -P)"; [ -n "$rr_r" ] || { printf '%s\n' "$1"; return 0; }
  case "$1" in /*) rr_p="$1" ;; *) rr_p="$(pwd -P)/$1" ;; esac
  rr_n=0
  while [ -L "$rr_p" ] && [ "$rr_n" -lt 40 ]; do
    rr_t="$(readlink "$rr_p" 2>/dev/null)" || { printf '%s\n' "$REPO_REL_UNRESOLVED"; return 0; }
    case "$rr_t" in /*) rr_p="$rr_t" ;; *) rr_p="$(dirname -- "$rr_p")/$rr_t" ;; esac
    rr_n=$((rr_n + 1))
  done
  # Fails closed: a chain still unresolved after 40 hops can't be matched, so post_author treats it as unverified.
  [ -L "$rr_p" ] && { printf '%s\n' "$REPO_REL_UNRESOLVED"; return 0; }
  rr_d="$(cd -P -- "$(dirname -- "$rr_p")" 2>/dev/null && pwd -P)" || { printf '%s\n' "$1"; return 0; }
  rr_b="$(basename -- "$rr_p")"
  if [ -e "$rr_d/$rr_b" ]; then
    # An entry with the exact name wins; only without one (case-insensitive disk) is a case-folded entry used, and
    # never a symlink, so a case-variant symlink can't replace the resolved name.
    rr_x=0; rr_c=""
    for rr_e in "$rr_d"/* "$rr_d"/.[!.]*; do
      rr_eb="${rr_e##*/}"
      [ "$rr_eb" = "$rr_b" ] && { rr_x=1; break; }
      [ -L "$rr_e" ] && continue
      [ -z "$rr_c" ] && [ "$rr_e" -ef "$rr_d/$rr_b" ] &&
        [ "$(printf '%s' "$rr_eb" | LC_ALL=C tr '[:upper:]' '[:lower:]')" = "$(printf '%s' "$rr_b" | LC_ALL=C tr '[:upper:]' '[:lower:]')" ] &&
        rr_c="$rr_eb"
    done
    [ "$rr_x" -eq 0 ] && [ -n "$rr_c" ] && rr_b="$rr_c"
  fi
  rr_a="$rr_d/$rr_b"
  case "$rr_a" in "$rr_r"/*) printf '%s\n' "${rr_a#"$rr_r/"}" ;; *) printf '%s\n' "$1" ;; esac
}
edit_rights() { # <alias> <star 0|1> <controlled-edit 0|1>: 0 when the alias may --edit; else prints why, returns 1
  # Stage 2: who may --edit comes from the models.env metadata (edit column), not model names. Fails closed: only
  # edit=1, star on a ★ step, or 0 inside a controlled edit allows it; a missing or unknown value always refuses.
  # gem-app and muse-app stay read-only whatever the metadata says (a custom MODEL_META can't widen them).
  er_e="$(model_meta "$1" edit 2>/dev/null)"
  case "$1" in gem-app|muse-app) er_e=0 ;; esac
  case "$er_e" in
    1) return 0 ;;
    star) [ "$2" = 1 ] && return 0; echo "$1 may --edit only on ★ steps (pass --star)" ;;
    0) [ "$3" = 1 ] && return 0
      echo "$1 can only run read-only steps here; use ds-flash, glm-flash, agy-med, agy, agy-neon, agy-sonnet, or claude for --edit" ;;
    *) echo "$1 has no valid edit rights in MODEL_META (edit column: 1, 0 or star), so it may not --edit" ;;
  esac
  return 1
}

append_log() {
  # append_log <logfile> <role> <alias> <step> <read> <did> <found> <next> <status>
  f="$1"
  [ -f "$f" ] || printf "# Task log: %s\n" "$(basename "$f" .md)" > "$f"
  {
    printf "\n## %s · %s · %s · %s\n" "$(now)" "$2" "${LOG_MODEL:-$(alias_model "$3")}" "$4"
    printf -- "- Read: %s\n" "$5"
    printf -- "- Did: %s\n" "$6"
    printf -- "- Found: %s\n" "$7"
    printf -- "- Decided: —\n"
    printf -- "- Next: %s\n" "$8"
    printf -- "- Status: %s\n" "$9"
  } >> "$f"
}

role_doc() {
  case "$1" in
    product) echo "$PROCESS_DIR/prd.md" ;;
    ux)      echo "$PROCESS_DIR/ux.md" ;;
    ui)      echo "$PROCESS_DIR/ui.md" ;;
    dev)     echo "$PROCESS_DIR/dev.md" ;;
  esac
}

# infer_role <repo-relative path>: docs/<role>/... or projects/<slug>/<role>/...
infer_role() {
  case "$1" in
    docs/product/*|projects/*/product/*) echo product ;;
    docs/ux/*|projects/*/ux/*)           echo ux ;;
    docs/ui/*|projects/*/ui/*)           echo ui ;;
    projects/*/engineering/*)            echo dev ;;
    *)                                   echo dev ;;
  esac
}

# inline_files "<newline list>": print each file's full text for a prompt (PIPE-068).
# Each file a worker opens costs one model round trip (~10 s); inlining skips them.
# Returns 1 (prints nothing) if any path is not a regular text file or the total is over INLINE_MAX bytes.
inline_files() {
  _if_total=0
  while IFS= read -r _f; do
    [ -n "$_f" ] || continue
    [ -f "$_f" ] || return 1
    [ -s "$_f" ] && ! grep -Iq . "$_f" 2>/dev/null && return 1
    _if_total=$((_if_total + $(wc -c < "$_f")))
  done <<EOF_IF
$1
EOF_IF
  [ "$_if_total" -le "${INLINE_MAX:-90000}" ] || return 1
  while IFS= read -r _f; do
    [ -n "$_f" ] || continue
    printf '\n===== FILE: %s =====\n' "$_f"; cat "$_f"; printf '\n===== END FILE: %s =====\n' "$_f"
  done <<EOF_IF
$1
EOF_IF
}
