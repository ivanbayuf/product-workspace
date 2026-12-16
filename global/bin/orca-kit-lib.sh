#!/usr/bin/env bash
# Shared helpers for orca-kit commands. Bash 3.2 compatible (macOS default).

# A caller-provided KIT_HOME wins (the tests point it inside the worktree).
KIT_HOME="${KIT_HOME:-${ORCA_KIT_HOME:-$HOME/.config/orca-kit}}"
KIT_ENV_MODEL_PROFILE="${MODEL_PROFILE:-}"
# Repo defaults bootstrap older local configs; local values still override ordinary settings.
KIT_LIB_DIR="$(cd -P "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
KIT_REPO_GLOBAL=""
_krg_git="$(git -C "$KIT_LIB_DIR" rev-parse --show-toplevel 2>/dev/null || true)"
for _krg in "$KIT_LIB_DIR/.." "${_krg_git:+$_krg_git/global}" "$HOME/code/product-workspace/global" "$HOME/product-workspace/global"; do
  [ -n "$_krg" ] || continue
  if [ -d "$_krg/config" ] && [ -d "$_krg/bin" ]; then
    KIT_REPO_GLOBAL="$(cd -P "$_krg" 2>/dev/null && pwd)"
    break
  fi
done
[ -n "$KIT_REPO_GLOBAL" ] && [ -f "$KIT_REPO_GLOBAL/config/models.env" ] && . "$KIT_REPO_GLOBAL/config/models.env"
# Derive known aliases from shipped MODEL_META before local $KIT_HOME/models.env overrides it.
ALIASES=""
while read -r _al_a _al_2 _al_3 _al_4 _al_5 _al_6 _al_7 _al_use _al_rest; do
  [ -n "$_al_use" ] || continue
  case "$_al_a" in ''|'#'*) continue ;; esac
  ALIASES="${ALIASES:+$ALIASES }$_al_a"
done <<EOF_SHIPPED_ALIASES
${MODEL_META:-}
EOF_SHIPPED_ALIASES
# shellcheck source=/dev/null
[ -f "$KIT_HOME/models.env" ] && . "$KIT_HOME/models.env"
MODEL_PROFILE="${ORCA_KIT_PROFILE:-${KIT_ENV_MODEL_PROFILE:-${MODEL_PROFILE:-subscriptions}}}"
case "$MODEL_PROFILE" in
  subscriptions) ;;
  *) echo "error: MODEL_PROFILE must be subscriptions (got '$MODEL_PROFILE')" >&2; exit 2 ;;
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
DELEGATE_FIRST_TRY_MAX_EXPLICIT="${DELEGATE_FIRST_TRY_MAX:+1}"
DELEGATE_FIRST_TRY_MAX="${DELEGATE_FIRST_TRY_MAX:-240}"
INLINE_MAX="${INLINE_MAX:-90000}"
MUSE_INLINE_MAX="${MUSE_INLINE_MAX:-400000}"
# MODEL_META, tier chains, role owners, and critics live in global/config/models.env (single source of truth).
[ -n "${MODEL_META:-}" ] || die "models.env not found or MODEL_META unset"
: "${BIG_INPUT_KB:=100}"

# run_limited <seconds> "<command string>" [watch-file]
# Runs the command in its own process group and kills the whole group on timeout (exit 142).
# With a watch file, it also stops the group (exit 0) once that file ends with a finish marker and stops growing.
# Uses perl, which every Mac has (macOS has no `timeout` command). It execs: call it only inside a ( subshell ).
run_limited() { # <secs> <cmd> [watch-file]
  exec perl -MPOSIX=:sys_wait_h -e 'my ($t,$c,$f,$settle)=@ARGV; $settle=1 unless defined $settle && $settle=~/^\d+(?:\.\d+)?$/;
    my $p=fork(); die "fork failed\n" unless defined $p;
    if(!$p){ setpgrp(0,0); exec("bash","-c",$c); exit 127 }
    sub stop {
      kill("TERM",-$p);
      for(1..40){ exit $_[0] if waitpid($p,WNOHANG)==$p; select(undef,undef,undef,0.05); }
      kill("KILL",-$p); waitpid($p,0); exit $_[0]
    }
    # Killed by the caller (e.g. a shell-tool timeout): stop the model too, never leave it running unseen (PIPE-071).
    $SIG{TERM}=$SIG{INT}=$SIG{HUP}=sub{ stop(143) };
    my $end=time+$t; my ($sz,$at)=(-1,time);
    while(1){
      if(waitpid($p,WNOHANG)==$p){ my $s=$?; exit(($s & 127) ? 128+($s & 127) : ($s >> 8)) }
      stop(142) if time>=$end;
      # Watch file: a finish marker near the end and no growth for $settle seconds means the answer is done; stop a process that hangs on (PIPE-072).
      if(length $f){ my $n=-s $f; $n=-1 unless defined $n;
        if($n!=$sz){ ($sz,$at)=($n,time) }
        elsif($n>0 && time-$at>=$settle && open(my $h,"<",$f)){ seek($h,-800,2) or seek($h,0,0); local $/; my $tail=<$h>; close $h; stop(0) if $tail=~/^\s*[`*_]*(GEMINI_ANSWER_END|===(END|FAILED)===)[`*_]*\s*$/m }
      }
      select(undef,undef,undef,0.05);
    }' "$1" "$2" "${3:-}" "${ORCA_WATCH_SETTLE_SECS:-1}"
}

repo_root() { [ -n "${ORCA_REPO_ROOT:-}" ] && { printf '%s\n' "$ORCA_REPO_ROOT"; return 0; }; git rev-parse --show-toplevel 2>/dev/null || pwd; }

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
  bf="$KIT_HOME/model-blocks.env"; [ -f "$bf" ] || return 0
  k="$(pool_key "$1")"; bg_val=""
  while IFS='=' read -r bg_k bg_v || [ -n "$bg_k" ]; do
    [ "$bg_k" = "$k" ] || continue
    bg_e="${bg_v%%|*}" ; case "$bg_e" in ''|*[!0-9]*) ;; *) bg_val="$bg_e" ;; esac
  done < "$bf"
  [ -n "$bg_val" ] && printf '%s\n' "$bg_val"
}
block_taken_by() {
  bf="$KIT_HOME/model-blocks.env"; [ -f "$bf" ] || return 0
  k="$(pool_key "$1")"; bt_val=""
  while IFS='=' read -r bt_k bt_v || [ -n "$bt_k" ]; do
    [ "$bt_k" = "$k" ] || continue
    case "$bt_v" in [0-9]*\|*) bt_e="${bt_v%%|*}" ; case "$bt_e" in *[!0-9]*) ;; *) bt_val="${bt_v#*|}" ;; esac ;; esac
  done < "$bf"
  [ -n "$bt_val" ] && printf '%s\n' "$bt_val"
}
_block_lock_acquire() {
  caller_pid _bl_pid
  _bl_try=0
  while [ "$_bl_try" -lt 60 ]; do
    KIT_LOCK_PID="$_bl_pid" kit_lock_take model-blocks && return 0
    perl -e 'select(undef,undef,undef,0.05)' 2>/dev/null || sleep 1
    _bl_try=$((_bl_try + 1))
  done
  return 1
}
_block_lock_release() {
  [ -n "${_bl_pid:-}" ] && KIT_LOCK_PID="$_bl_pid" kit_lock_release model-blocks
  _bl_pid=""
}
block_set() {
  bf="$(block_file)"; mkdir -p "$KIT_HOME"
  k="$(pool_key "$1")"
  _block_lock_acquire || return 1
  bft="$(mktemp "$bf.tmp.XXXXXX" 2>/dev/null || printf '%s.tmp.%s.%s' "$bf" "$_bl_pid" "$RANDOM")"
  if { [ -f "$bf" ] && sed "/^$k=/d" "$bf"; printf '%s=%s|%s\n' "$k" "$2" "${3:-none}"; } > "$bft" && mv -f "$bft" "$bf"; then
    _block_lock_release; return 0
  fi
  rm -f "$bft" 2>/dev/null
  _block_lock_release; return 1
}
block_clear() {
  bf="$(block_file)"; [ -f "$bf" ] || return 0
  k="$(pool_key "$1")"
  _block_lock_acquire || return 1
  if [ ! -f "$bf" ]; then _block_lock_release; return 0; fi
  bft="$(mktemp "$bf.tmp.XXXXXX" 2>/dev/null || printf '%s.tmp.%s.%s' "$bf" "$_bl_pid" "$RANDOM")"
  if sed "/^$k=/d" "$bf" > "$bft" && mv -f "$bft" "$bf"; then
    _block_lock_release; return 0
  fi
  rm -f "$bft" 2>/dev/null
  _block_lock_release; return 1
}

# Known aliases are derived from MODEL_META in global/config/models.env above.
is_alias() { case " $ALIASES " in *" $1 "*) return 0;; esac; return 1; }
profile_allows_alias() { is_alias "$1"; }

# CLI binary required to run an alias headlessly.
alias_cli_bin() {
  case "$1" in
    claude|claude-opus) echo "claude" ;;
    codex) echo "codex" ;;
    agy|agy-med|agy-neon|agy-sonnet|agy-opus) echo "agy" ;;
    gem-app|gem-app-hydrogen) echo "gemini-app" ;;
    muse-app)
      if [ -x "$KIT_LIB_DIR/muse-app" ]; then echo "$KIT_LIB_DIR/muse-app"
      elif [ -n "${KIT_REPO_GLOBAL:-}" ] && [ -x "$KIT_REPO_GLOBAL/bin/muse-app" ]; then echo "$KIT_REPO_GLOBAL/bin/muse-app"
      else echo "$KIT_LIB_DIR/muse-app"; fi ;;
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
# Zero-fork lookup: sets _MM_FAM _MM_CAP _MM_EFF _MM_SEC _MM_G3 _MM_ED _MM_USE in current shell.
_model_meta_row() {
  _mm_t="$1"
  while read -r _mm_a _MM_FAM _MM_CAP _MM_EFF _MM_SEC _MM_G3 _MM_ED _MM_USE _mm_rest; do
    [ "$_mm_a" = "$_mm_t" ] && [ -n "$_MM_USE" ] && return 0
  done <<EOF_MMR
$MODEL_META
EOF_MMR
  _MM_FAM=""; _MM_CAP=""; _MM_EFF=""; _MM_SEC=""; _MM_G3=""; _MM_ED=""; _MM_USE=""
  return 1
}
# model_meta <alias> <field>: prints one MODEL_META column (family cap effort sec g3 edit use); 1 when unknown.
model_meta() {
  case "$2" in family|cap|effort|sec|g3|edit|use) ;; *) return 1 ;; esac
  _model_meta_row "$1" || return 1
  case "$2" in
    family) printf '%s\n' "$_MM_FAM" ;;
    cap)    printf '%s\n' "$_MM_CAP" ;;
    effort) printf '%s\n' "$_MM_EFF" ;;
    sec)    printf '%s\n' "$_MM_SEC" ;;
    g3)     printf '%s\n' "$_MM_G3" ;;
    edit)   printf '%s\n' "$_MM_ED" ;;
    use)    printf '%s\n' "$_MM_USE" ;;
  esac
}
# Aliases that have a metadata row, in table order (the resolver's cost-efficient order).
model_meta_aliases() {
  while read -r mm_a _mm2 _mm3 _mm4 _mm5 _mm6 _mm7 mm_use _mm_rest; do
    [ -n "$mm_use" ] || continue
    case "$mm_a" in ''|'#'*) continue ;; esac
    printf '%s\n' "$mm_a"
  done <<EOF_MMA
$MODEL_META
EOF_MMA
}
# G3 (★ steps): capability + security metadata, not model names. Needs g3=1, cap=3 and sec=full.
model_g3_eligible() {
  _model_meta_row "$1" && [ "$_MM_G3" = 1 ] && [ "$_MM_CAP" = 3 ] && [ "$_MM_SEC" = full ]
}
# ★-reserved models (use=star: the Opus aliases). G3 runs them first.
model_star_reserved() { _model_meta_row "$1" && [ "$_MM_USE" = star ]; }
g3_models() {
  while read -r gm_a _gm2 gm_cap _gm4 gm_sec gm_g3 _gm7 gm_use _gm_rest; do
    [ -n "$gm_use" ] || continue
    case "$gm_a" in ''|'#'*) continue ;; esac
    [ "$gm_g3" = 1 ] && [ "$gm_cap" = 3 ] && [ "$gm_sec" = full ] && printf '%s ' "$gm_a"
  done <<EOF_G3M
$MODEL_META
EOF_G3M
  echo
}
tier_need() { case "$1" in product|ux|ui|dev|star) echo 3 ;; *) return 1 ;; esac; }

# resolve_chain <tier> <read|edit> [--available]
resolve_chain() {
  rc_tier="$1"; rc_mode="${2:-read}"; rc_avail="${3:-}"
  rc_suf="READ"; [ "$rc_mode" = edit ] && rc_suf="EDIT"
  case "$rc_tier" in
    product)       rc_tbase="PRODUCT" ;;
    ux)            rc_tbase="UX" ;;
    ui)            rc_tbase="UI" ;;
    dev)           rc_tbase="DEV" ;;
    star)          rc_tbase="STAR" ;;
    *)             return 1 ;;
  esac
  rc_tv="TIER_${rc_tbase}_${rc_suf}"
  eval "rc_pref=\${$rc_tv:-}"
  [ -n "$rc_pref" ] || return 1
  rc_out=""
  for rc_m in $rc_pref; do case " $rc_out " in *" $rc_m "*) ;; *) rc_out="$rc_out $rc_m" ;; esac; done
  if [ "$MODEL_PROFILE" = subscriptions ] && [ "${ORCA_RESOLVE_EXTEND:-1}" != 0 ]; then
    rc_need=3
    rc_pools=""
    for rc_m in $rc_out; do rc_pools="$rc_pools $(pool_key "$rc_m")"; done
    while read -r rc_m _rc_fam rc_cap _rc_eff rc_sec rc_g3 rc_ed rc_use _rc_rest; do
      [ -n "$rc_use" ] || continue
      case "$rc_m" in ''|'#'*) continue ;; esac
      case " $rc_out " in *" $rc_m "*) continue ;; esac
      rc_pk="$(pool_key "$rc_m")"
      case " $rc_pools " in *" $rc_pk "*) continue ;; esac
      is_alias "$rc_m" && profile_allows_alias "$rc_m" || continue
      if [ "$rc_tier" = star ]; then
        [ "$rc_g3" = 1 ] && [ "$rc_cap" = 3 ] && [ "$rc_sec" = full ] || continue
      else
        [ "$rc_use" = any ] && [ "$rc_sec" = full ] || continue
        [ "$rc_cap" -ge "$rc_need" ] 2>/dev/null || continue
      fi
      if [ "$rc_mode" = edit ]; then
        [ "$rc_ed" = 1 ] || { [ "$rc_ed" = star ] && [ "$rc_tier" = star ]; } || continue
      fi
      alias_available "$rc_m" "" || continue
      rc_out="$rc_out $rc_m"; rc_pools="$rc_pools $rc_pk"
    done <<EOF_RCM
$MODEL_META
EOF_RCM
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
  { mkdir -p "${tr_f%/*}" && printf '%s}\n' "$tr_line" >> "$tr_f"; } 2>/dev/null || true
  return 0
}

# Model family for cross-family review checks (G6). MODEL_META decides; the case list covers aliases without a row.
family() {
  if _model_meta_row "$1" && [ -n "$_MM_FAM" ]; then
    echo "$_MM_FAM"; return 0
  fi
  case "$1" in
    agy-sonnet|agy-opus|claude|claude-opus) echo claude ;;
    agy|agy-med|agy-neon|gem-app|gem-app-hydrogen) echo gemini ;;
    codex)                                  echo gpt ;;
    muse-app)                               echo muse ;;
    unresolved-path)                        echo unverified ;;
    *)                                      echo "$1" ;;
  esac
}


# 6-class deterministic failure classifier (Stage 1):
#   quota | security | compatibility | environment | syntax | quality
classify_failure() { # <error-text> [exit-code]
  cf_lc="$(printf '%s' "${1:-}" | tr 'A-Z' 'a-z')"
  cf_rc="${2:-0}"
  # Quota takes precedence when explicit 429 / quota signals appear (matches Case 55).
  case "$cf_lc" in
    *quota*|*"usage limit"*|*"rate limit"*|*"too many requests"*|*429*|*"insufficient_quota"*|*"limit reached"*|*"hit your limit"*|*"5-hour limit"*|*"weekly limit"*|*"exceeded your"*|*resets*|*"try again after"*)
      echo quota; return 0 ;;
  esac
  case "$cf_lc" in
    *"permission rejected"*|*"rejected permission"*|*"not signed in"*|*"not logged in"*|*"please run /login"*|*"account warning"*|*"unauthorized"*|*"forbidden"*|*" 401"*|*" 403"*|*"repo-guard"*|*"refusing --in"*|*"policy violation"*|*"blocked by security"*)
      echo security; return 0 ;;
  esac
  if [ "$cf_rc" -eq 77 ] || [ "$cf_rc" -eq 78 ]; then
    echo compatibility; return 0
  fi
  case "$cf_lc" in
    *"unsupported"*|*"unknown option"*|*"unknown flag"*|*"not supported"*|*"incompatible"*|*"same family"*|*"cannot edit"*|*"unavailable in the"*|*"file_too_large"*|*"exceeds maximum size"*|*"invalid --timeout"*)
      echo compatibility; return 0 ;;
  esac
  if [ "$cf_rc" -eq 127 ] || [ "$cf_rc" -eq 142 ]; then
    echo environment; return 0
  fi
  case "$cf_lc" in
    *"command not found"*|*"no such file"*|*"enoent"*|*"timed out"*|*"timeout"*|*"econnrefused"*|*"connection refused"*|*"econnreset"*|*"socket hang up"*|*"etimedout"*|*"broken pipe"*|*"502 "*|*"503 "*|*"504 "*|*"service unavailable"*|*"overloaded"*|*"network"*|*"native_turn_aborted"*|*"native_turn_timeout"*|*"failed verification"*|*"native response"*)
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

# gem-app: block until Google's own reset (no 30m cap) when a quota window is actually at 0%,
# return 0 (no pool block, unless GEM_SOFT_QUOTA_COOLDOWN>0) when quota is readable with >0% remaining
# (transient/false quota error); 5h when the quota can't be read.
gem_quota_reset() {
  gq=""
  if [ -z "${DELEGATE_TEST_RUN:-}" ] && command -v gemini-app >/dev/null 2>&1; then
    gq="$(gemini-app quota --json 2>/dev/null | python3 -c '
import sys, json, re, datetime
rows = re.findall(r"(\d+)% remaining.*?resets: (\S+?Z)", json.load(sys.stdin).get("text", ""))
if rows:
    ts = [(int(p), datetime.datetime.fromisoformat(r.replace("Z", "+00:00")).timestamp()) for p, r in rows]
    out = [t for p, t in ts if p == 0]
    print(int(max(out)) if out else "soft")' 2>/dev/null)"
  fi
  gq_now="$(now_epoch)"
  gq_soft="${GEM_SOFT_QUOTA_COOLDOWN:-0}"
  case "$gq_soft" in ''|*[!0-9]*) gq_soft=0 ;; esac
  if [ "$gq" = "soft" ]; then
    if [ "$gq_soft" -gt 0 ]; then echo $(( gq_now + gq_soft )); else echo 0; fi
    return
  fi
  case "$gq" in
    ''|*[!0-9]*) ;;
    *)
      if [ "$gq" -gt "$gq_now" ]; then echo "$gq"
      elif [ "$gq_soft" -gt 0 ]; then echo $(( gq_now + gq_soft ))
      else echo 0
      fi
      return ;;
  esac
  echo $(( gq_now + 18000 ))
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
    agy-med)     echo "antigravity (${M_AGY_MED:-gemini-4-hydrogen-medium})" ;;
    agy)         echo "antigravity (${M_AGY:-gemini-4-hydrogen-high})" ;;
    agy-neon)    echo "antigravity (${M_AGY_NEON:-gemini-4-neon-high})" ;;
    agy-sonnet)  echo "antigravity (${M_AGY_SONNET:-claude-sonnet-5-5-medium})" ;;
    agy-opus)    echo "antigravity (${M_AGY_OPUS:-claude-opus-5-5-medium})" ;;
    muse-app)    echo "Muse consumer (verified G6 critic)" ;;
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

json_esc() {
  je_s="$1"
  case "$je_s" in
    *\\*|*\"*|*$'\n'*|*$'\r'*|*$'\t'*|*[[:cntrl:]]*)
      je_s="${je_s//\\/\\\\}"
      je_s="${je_s//\"/\\\"}"
      je_s="${je_s//$'\n'/\\n}"
      je_s="${je_s//$'\r'/\\r}"
      je_s="${je_s//$'\t'/\\t}"
      case "$je_s" in
        *[[:cntrl:]]*)
          printf '%s' "$je_s" | perl -pe 's/[\x00-\x1f]/sprintf("\\u%04x",ord($&))/ge'
          return
          ;;
      esac
      ;;
  esac
  printf '%s' "$je_s"
}

in_folders() {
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

in_suggest() {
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
        oc_sug="$(in_suggest "$oc_in" "$oc_repo_root")"
        die "refusing --in $oc_in: granted folder $oc_cand is $oc_reason; copy the needed file to $oc_sug and pass $oc_sug instead"
      fi
    done <<EOF_DIRS
$(in_folders "$oc_in")
EOF_DIRS
  done <<EOF_INS
$oc_ins_list
EOF_INS
}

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
$(in_folders "$oc_in")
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
  # Allow Bash in -p mode (both edit and read; keys.env secrets are still stripped below, and read keeps --permission-mode plan).
  # Prevents "This command requires approval" failures when running npm, node, python3, swift, xcodebuild, rg, or git checks.
  oc_add_ct "Bash"
  [ "${DELEGATE_WEB:-0}" = 1 ] && oc_add_ct "WebSearch,WebFetch"
  [ -n "$ct" ] && cl="$cl --allowedTools '$ct'"
  if [ "${DELEGATE_NO_PONYTAIL:-0}" = 1 ]; then
    cl="$cl --settings '{\"enabledPlugins\":{\"ponytail@ponytail\":false}}'"
  fi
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
    claude)      echo "${ce}claude --model $CLAUDE_MODEL $cl$add_dirs -p < '$q_pf' > '$q_out'" ;;
    claude-opus) echo "${ce}claude --model $CLAUDE_OPUS_MODEL $cl$add_dirs -p < '$q_pf' > '$q_out'" ;;
    agy-med)     echo "agy --model ${M_AGY_MED:-gemini-4-hydrogen-medium} $ag$add_dirs --print $p > '$q_out'" ;;
    agy)         echo "agy --model ${M_AGY:-gemini-4-hydrogen-high} $ag$add_dirs --print $p > '$q_out'" ;;
    agy-neon)    echo "agy --model ${M_AGY_NEON:-gemini-4-neon-high} $ag$add_dirs --print $p > '$q_out'" ;;
    agy-sonnet)  echo "agy --model ${M_AGY_SONNET:-claude-sonnet-5-5-medium} $ag$add_dirs --print $p > '$q_out'" ;;
    agy-opus)    echo "agy --model ${M_AGY_OPUS:-claude-opus-5-5-medium} $ag$add_dirs --print $p > '$q_out'" ;;
    muse-app)
      mtmo=600; case "${DELEGATE_STEP_TIMEOUT:-}" in ''|*[!0-9]*|0) ;; *) mtmo="$DELEGATE_STEP_TIMEOUT" ;; esac
      [ "$mtmo" -gt 600 ] && mtmo=600
      m_has_in=0
      while IFS= read -r mi_chk; do
        [ -f "$mi_chk" ] && [ ! -L "$mi_chk" ] && { m_has_in=1; break; }
      done <<EOF_MUSE_CHK
$ins_arg
EOF_MUSE_CHK
      m_use_tools=0
      if [ "${DELEGATE_MUSE_TOOLS:-0}" = 1 ]; then
        if [ "$mode" = edit ] || { [ "$m_has_in" -eq 0 ] && [ "${DELEGATE_INLINED:-0}" != 1 ] && [ "${DELEGATE_WEB:-0}" != 1 ]; }; then
          m_use_tools=1
        fi
      fi
      if [ "$m_use_tools" -eq 1 ]; then
        mw_runner="$KIT_LIB_DIR/../ai-connect/gem-app-worker/run.mjs"
        [ -f "$mw_runner" ] || [ -z "${KIT_REPO_GLOBAL:-}" ] || mw_runner="$KIT_REPO_GLOBAL/ai-connect/gem-app-worker/run.mjs"
        mw_node="$(command -v node 2>/dev/null || echo node)"
        mw_tier=""; [ -n "${DELEGATE_TIER:-}" ] && mw_tier=" --tier '$(sq "$DELEGATE_TIER")'"
        mw_skills=""; [ -n "${DELEGATE_WORKER_SKILLS:-}" ] && mw_skills=" --skills '$(sq "$DELEGATE_WORKER_SKILLS")'"
        mw_ins=""
        mseen_w="
"; mcount_w=0
        while IFS= read -r mi; do
          [ -f "$mi" ] && [ ! -L "$mi" ] || continue
          case "$mseen_w" in *"
$mi
"*) continue ;; esac
          mseen_w="$mseen_w$mi
"
          mcount_w=$(( ${mcount_w:-0} + 1 )); [ "$mcount_w" -le 16 ] || continue
          mw_ins="$mw_ins --in '$(sq "$mi")'"
        done <<EOF_MUSE_W
$ins_arg
EOF_MUSE_W
        echo "'$(sq "$mw_node")' '$(sq "$mw_runner")' --provider muse --model muse-app --mode $mode --repo '$(sq "$(repo_root)")' --prompt-file '$q_pf' --out '$q_out' --timeout $mtmo$mw_tier$mw_skills$mw_ins"
        return 0
      fi
      ma_bin="$(alias_cli_bin muse-app)"
      ma_reuse=""; [ "${MUSE_EPHEMERAL_NEW_SESSION:-0}" = 1 ] || ma_reuse=" --reuse-session"
      ma_tmo=""; case "${DELEGATE_STEP_TIMEOUT:-}" in ''|*[!0-9]*|0) ;; *) ma_tmo=" --timeout $DELEGATE_STEP_TIMEOUT" ;; esac
      ma_imgs=""
      while IFS= read -r mi; do
        [ -f "$mi" ] && [ ! -L "$mi" ] || continue
        case "$(printf '%s' "$mi" | tr 'A-Z' 'a-z')" in
          *.png|*.jpg|*.jpeg|*.webp|*.gif) ma_imgs="$ma_imgs --image '$(sq "$mi")'" ;;
        esac
      done <<EOF_MUSE_IMG
$ins_arg
EOF_MUSE_IMG
      echo "'$(sq "$ma_bin")' --pipeline-output$ma_reuse$ma_tmo$ma_imgs < '$q_pf' > '$q_out'"
      ;;
    gem-app|gem-app-hydrogen)
      gmodel="${M_GEM_APP:-gemini-neon}"
      [ "$a" != gem-app-hydrogen ] || gmodel="${M_GEM_APP_HYDROGEN:-gemini-hydrogen}"
      gtmo=600; case "${DELEGATE_STEP_TIMEOUT:-}" in ''|*[!0-9]*|0) ;; *) gtmo="$DELEGATE_STEP_TIMEOUT" ;; esac
      [ "$gtmo" -gt 600 ] && gtmo=600  # gemini-app-cli rejects --timeout > 600
      # Use tool-loop worker (gem-app-worker/run.mjs) for --edit or repo-read without --in files (unless --inline, --web, or DELEGATE_GEM_TOOLS=0).
      g_has_in=0
      while IFS= read -r gi_chk; do
        [ -f "$gi_chk" ] && [ ! -L "$gi_chk" ] && { g_has_in=1; break; }
      done <<EOF_GEM_CHK
$ins_arg
EOF_GEM_CHK
      g_use_tools=0
      if [ "${DELEGATE_GEM_TOOLS:-1}" != 0 ]; then
        if [ "$mode" = edit ] || { [ "$g_has_in" -eq 0 ] && [ "${DELEGATE_INLINED:-0}" != 1 ] && [ "${DELEGATE_WEB:-0}" != 1 ]; }; then
          g_use_tools=1
        fi
      fi
      if [ "$g_use_tools" -eq 1 ]; then
        gw_runner="$KIT_LIB_DIR/../ai-connect/gem-app-worker/run.mjs"
        [ -f "$gw_runner" ] || [ -z "${KIT_REPO_GLOBAL:-}" ] || gw_runner="$KIT_REPO_GLOBAL/ai-connect/gem-app-worker/run.mjs"
        gw_node="$(command -v node 2>/dev/null || echo node)"
        gw_tier=""; [ -n "${DELEGATE_TIER:-}" ] && gw_tier=" --tier '$(sq "$DELEGATE_TIER")'"
        gw_skills=""; [ -n "${DELEGATE_WORKER_SKILLS:-}" ] && gw_skills=" --skills '$(sq "$DELEGATE_WORKER_SKILLS")'"
        gw_ins=""
        gseen_w="
"; gcount_w=0
        while IFS= read -r gi; do
          [ -f "$gi" ] && [ ! -L "$gi" ] || continue
          case "$gseen_w" in *"
$gi
"*) continue ;; esac
          gseen_w="$gseen_w$gi
"
          gcount_w=$(( ${gcount_w:-0} + 1 )); [ "$gcount_w" -le 16 ] || continue
          gw_ins="$gw_ins --in '$(sq "$gi")'"
        done <<EOF_GEM_W
$ins_arg
EOF_GEM_W
        echo "'$(sq "$gw_node")' '$(sq "$gw_runner")' --provider gemini --model $gmodel --mode $mode --repo '$(sq "$(repo_root)")' --prompt-file '$q_pf' --out '$q_out' --timeout $gtmo$gw_tier$gw_skills$gw_ins"
        return 0
      fi
      # One plain question with the inputs attached: no tool loop (fewer, human-like requests; PIPE-074).
      # Web steps too: `ask` searches the web by itself when the step asks (PIPE-081).
      # gem-app cannot open files: the shared prompt's "read AGENTS.md / the task log" would make it give up.
      gsys="-s 'You cannot open files or run tools. Everything you get is included in this message (attached files or text below the instructions). Skip any instruction to open, read or check a file that is not included, and do not count that as a reason to fail; do the step with what you have. When your answer is complete, end it with one last line that says only GEMINI_ANSWER_END.'"
      gf=""
      # Attach ponytail/SKILL.md when ponytail is active (deduped below if already in ins_arg).
      # Attach graphify-out/GRAPH_REPORT.md when graphify-use is in DELEGATE_WORKER_SKILLS (or for direct headless_cmd callers without DELEGATE_WORKER_SKILLS when ponytail is on).
      gx=""
      if [ "${DELEGATE_NO_PONYTAIL:-0}" != 1 ]; then
        gpt="${DELEGATE_SKILLS_DIR:-}/ponytail/SKILL.md"; [ -n "${DELEGATE_SKILLS_DIR:-}" ] && [ -f "$gpt" ] && gx="$gpt"
      fi
      ggr_want=0
      if [ -n "${DELEGATE_WORKER_SKILLS+x}" ]; then
        case ",${DELEGATE_WORKER_SKILLS}," in *,graphify-use,*) ggr_want=1 ;; esac
      elif [ "${DELEGATE_NO_PONYTAIL:-0}" != 1 ]; then
        ggr_want=1
      fi
      if [ "$ggr_want" -eq 1 ]; then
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
      # Pipe prompt via stdin (< '$q_pf') instead of positional $p to avoid the 128 KB Linux MAX_ARG_STRLEN (E2BIG) cliff.
      # Default to --no-stream first to prevent NON_MONOTONIC_NATIVE_RESPONSE streaming errors (PR #202),
      # falling back to --stream only on NATIVE_TURN_TIMEOUT (GEM-STREAM-001). Strip [span_N] tags and accept glued markers.
      # Desktop-app parity: walk gemini-neon -> gemini-hydrogen -> gemini-auto on quota downgrade rejections
      # (GXU_BUDGET_LOW / NATIVE_QUOTA_INSUFFICIENT) before ever falling back to Codex/AGY.
      g_models="$gmodel"
      if [ "${GEM_AUTO_DOWNGRADE:-1}" != 0 ] && [ "${GEM_HYDROGEN_AUTO_FALLBACK:-1}" != 0 ]; then
        if [ "$a" = gem-app ]; then
          gh_m="${M_GEM_APP_HYDROGEN:-gemini-hydrogen}"
          [ "$gmodel" = "$gh_m" ] && g_models="$gmodel gemini-auto" || g_models="$gmodel $gh_m gemini-auto"
        elif [ "$a" = gem-app-hydrogen ]; then
          g_models="$gmodel gemini-auto"
        fi
      fi
      echo "( _ga() { gemini-app ask -m \"\$1\" \"\$2\" --timeout $gtmo $gsys$gf < '$q_pf' > '$q_out'; }; _gr() { sed -E 's/\\[span_[0-9]+\\]\\((start|end)_span\\)//g' '$q_out' | grep -v '^[[:space:]]*\$' | tail -n 3 | grep -qE '([[:space:]]|^)[\`*_]*(GEMINI_ANSWER_END|===END===|===FAILED===)[\`*_]*[[:space:]]*\$' && echo 'note: gem-app did not send its done signal; kept the complete answer' >&2; }; g_rc=1; for _gm in $g_models; do rm -f '$q_out.gerr'; _ga \"\$_gm\" --no-stream 2>'$q_out.gerr'; g_rc=\$?; if [ \$g_rc -ne 0 ]; then if _gr; then rm -f '$q_out.gerr'; g_rc=0; elif grep -q 'NATIVE_TURN_TIMEOUT' '$q_out.gerr' 2>/dev/null; then rm -f '$q_out.gerr'; _ga \"\$_gm\" --stream 2>'$q_out.gerr'; g_rc=\$?; [ \$g_rc -eq 0 ] || { _gr && g_rc=0; }; fi; fi; [ \$g_rc -eq 0 ] && break; grep -qE 'NATIVE_QUOTA_INSUFFICIENT|NATIVE_QUOTA_EXHAUSTED|MODEL_DOWNGRADE_REJECTED' '$q_out.gerr' 2>/dev/null || break; done; [ -s '$q_out.gerr' ] && cat '$q_out.gerr' >&2; rm -f '$q_out.gerr'; [ \$g_rc -eq 0 ] ) && { if sed -E 's/\\[span_[0-9]+\\]\\((start|end)_span\\)//g' '$q_out' | grep -qE '^[[:space:]]*[\`*_]*===(END|FAILED)===[\`*_]*[[:space:]]*\$'; then sed -E -e 's/\\[span_[0-9]+\\]\\((start|end)_span\\)//g' -e '/^[[:space:]]*[\`*_]*GEMINI_ANSWER_END[\`*_]*[[:space:]]*\$/d' '$q_out'; else sed -E -e 's/\\[span_[0-9]+\\]\\((start|end)_span\\)//g' -e 's/^[[:space:]]*[\`*_]*GEMINI_ANSWER_END[\`*_]*[[:space:]]*\$/===END===/' '$q_out'; fi; } > '$q_out.s' && mv '$q_out.s' '$q_out'" ;;
    *)           return 1 ;;
  esac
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
# Portable current shell/subshell PID assigned directly to a variable without a short-lived $(...) subshell.
# On Bash 4+/5+ uses $BASHPID; on macOS Bash 3.2 uses $$ at top level and a direct sh $PPID redirect in subshells.
caller_pid() {
  _cp_var="$1"; _cp_val=""
  if [ -n "${BASHPID:-}" ]; then
    _cp_val="$BASHPID"
  elif [ "${BASH_SUBSHELL:-0}" -eq 0 ]; then
    _cp_val="$$"
  else
    _cp_dir="${TMPDIR:-/tmp}"; _cp_dir="${_cp_dir%/}"
    _cp_tmp="$(mktemp "$_cp_dir/caller-pid.XXXXXX" 2>/dev/null)" || _cp_tmp="$_cp_dir/caller-pid.$$.$RANDOM"
    sh -c 'echo $PPID' > "$_cp_tmp"
    IFS= read -r _cp_val < "$_cp_tmp"
    rm -f "$_cp_tmp" 2>/dev/null || true
  fi
  [ -n "$_cp_val" ] || _cp_val="$$"
  eval "$_cp_var=\$_cp_val"
}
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
# Host-level parallel cap: on Hermes Linux (2c2g VPS), at most HERMES_MAX_PARALLEL (default 2) simultaneous delegated
# workers across delegate, critique, swarm, war-room, and review-round. HTTP bridges use process-local semaphores and
# isolated test runs are outside host-slot accounting. Empty on Orca Mac (no host cap).
kit_max_parallel() {
  if is_hermes_runtime; then
    case "${HERMES_MAX_PARALLEL:-2}" in ''|*[!0-9]*|0) echo 2 ;; *) echo "${HERMES_MAX_PARALLEL:-2}" ;; esac
  fi
}
# Host-wide Hermes worker semaphore (R02): enforces HERMES_MAX_PARALLEL across all actual worker executions
# (delegate, critique, swarm, war-room, review-round) without holding slots in controlled-edit coordinators.
# No-op on Orca Mac where kit_max_parallel is empty.
kit_host_slot_take() { # <pid> [deadline_epoch]: sets KIT_HOST_SLOT; returns 0 on acquire (or Orca), 1 on deadline
  KIT_HOST_SLOT=""
  khs_max="$(kit_max_parallel)"
  [ -n "$khs_max" ] || return 0
  khs_pid="${1:-$$}"
  khs_deadline="${2:-}"
  while :; do
    khs_i=1
    while [ "$khs_i" -le "$khs_max" ]; do
      khs_n="$(kit_slot_name hermes-worker "$khs_i")"
      if KIT_LOCK_PID="$khs_pid" kit_lock_take "$khs_n"; then
        KIT_HOST_SLOT="$khs_n"
        return 0
      fi
      khs_i=$((khs_i + 1))
    done
    if [ -n "$khs_deadline" ] && [ "$(date +%s)" -ge "$khs_deadline" ]; then
      return 1
    fi
    perl -e 'select(undef,undef,undef,0.05)' 2>/dev/null || sleep 1
  done
}
kit_host_slot_release() { # <pid> <slot_name>
  [ -n "${2:-}" ] || return 0
  KIT_LOCK_PID="${1:-$$}" kit_lock_release "$2"
}
# Jobs at once (Ivan, 2026-12-14): GEM_APP_MAX and MUSE_MAX_CONCURRENT in models.env, 1..3 (anything else = 1),
# capped at HERMES_MAX_PARALLEL (default 2) on Hermes Linux.
# Slot 1 keeps the old lock name, slots 2 and 3 add ".2"/".3", so an older holder is still respected.
kit_slots_max() { # <gem-app|muse-app>
  case "$1" in gem-app) km_v="${GEM_APP_MAX:-1}" ;; muse-app) km_v="${MUSE_MAX_CONCURRENT:-1}" ;; *) km_v=1 ;; esac
  case "$km_v" in 2|3) ;; *) km_v=1 ;; esac
  km_cap="$(kit_max_parallel)"
  if [ -n "$km_cap" ] && [ "$km_v" -gt "$km_cap" ]; then km_v="$km_cap"; fi
  echo "$km_v"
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
      if [ -z "$gs_h" ]; then
        sleep 0.1 2>/dev/null || sleep 1
        gs_h="$(cat "$gs_d/pid" 2>/dev/null)"
      fi
      if [ -n "$gs_h" ] && kill -0 "$gs_h" 2>/dev/null; then gs_i=$((gs_i + 1)); continue; fi
      gs_g="$gs_d.clean"
      if mkdir "$gs_g" 2>/dev/null; then
        gs_h2="$(cat "$gs_d/pid" 2>/dev/null)"
        if [ -z "$gs_h2" ] || ! kill -0 "$gs_h2" 2>/dev/null; then rm -rf "$gs_d"; fi
        rmdir "$gs_g" 2>/dev/null || rm -rf "$gs_g"
      fi
      mkdir "$gs_d" 2>/dev/null || { gs_i=$((gs_i + 1)); continue; }
    fi
    printf '%s\n' "$gs_pid" > "$gs_d/pid"; GEM_SLOT="$gs_d"; return 0
  done
  return 1
}
gem_busy_why() {
  case "$(kit_slots_max gem-app)" in
    3) echo "gem-app busy (three calls at a time)" ;;
    2) echo "gem-app busy (two calls at a time)" ;;
    *) echo "gem-app busy (one call at a time)" ;;
  esac
}
muse_busy_why() {
  case "$(kit_slots_max muse-app)" in
    3) echo "muse-app busy (three Muse calls at a time)" ;;
    2) echo "muse-app busy (two Muse calls at a time)" ;;
    *) echo "muse-app busy (one Muse call at a time)" ;;
  esac
}
# post_author <logfile> [repo-relative file]...: the alias that actually wrote the work under review (G6, post-fallback).
# When file args are passed, only a round mark that names one of those files matches (no fallback to unrelated
# files' marks). With no file args, returns the latest round mark of any kind. Prints nothing when none matches.
REPO_REL_UNRESOLVED="//unresolved//"  # repo_rel's answer when a path can't be resolved with confidence
post_author() {
  pa_l="$1"; shift
  # A path repo_rel couldn't resolve fails closed: the author is reported as unresolved-path (family: unverified).
  for pa_x in "$@"; do [ "$pa_x" = "$REPO_REL_UNRESOLVED" ] && { echo unresolved-path; return 0; }; done
  [ -f "$pa_l" ] || return 0
  pa_w=""; for pa_x in "$@"; do pa_w="$pa_w$pa_x
"; done
  PA_FILES="$pa_w" awk '
    BEGIN { n = split(ENVIRON["PA_FILES"], w, "\n"); for (i = 1; i <= n; i++) if (w[i] != "") { want[w[i]] = 1; nw++ } }
    /^- Round: edit / { last = $4; p = $0; if (sub(/^- Round: edit [^ ]+ -> /, "", p) && (p in want)) hit = $4 }
    END { print (nw > 0 ? hit : last) }' "$pa_l"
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
  if [ -e "$rr_d/$rr_b" ] && [ "$(uname -s 2>/dev/null)" = Darwin ]; then
    # macOS case-insensitive disk: an entry with the exact name wins; otherwise use the on-disk case-folded name
    # (never a symlink). Case-sensitive Linux skips this O(N) directory scan entirely.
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
  # muse-app stays read-only unless DELEGATE_MUSE_TOOLS=1; gem-app* falls back to read-only only if DELEGATE_GEM_TOOLS=0.
  er_e="$(model_meta "$1" edit 2>/dev/null)"
  case "$1" in muse-app) [ "${DELEGATE_MUSE_TOOLS:-0}" = 1 ] && er_e=1 || er_e=0 ;; gem-app|gem-app-hydrogen) [ "${DELEGATE_GEM_TOOLS:-1}" = 0 ] && er_e=0 ;; esac
  case "$er_e" in
    1) return 0 ;;
    star) [ "$2" = 1 ] && return 0; echo "$1 may --edit only on ★ steps (pass --star)" ;;
    0) [ "$3" = 1 ] && return 0
      echo "$1 can only run read-only steps here; use codex, claude, agy-med, agy, agy-neon or agy-sonnet for --edit" ;;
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

# Default worker skills for a role (Worker = skill A, B, C from models.env).
# Strips ponytail when DELEGATE_NO_PONYTAIL=1; skips graphify-use when repo has no graphify-out/.
worker_default_skills() { # <role> [repo_root]
  wds_role="$1"; wds_root="${2:-$(repo_root)}"
  case "$wds_role" in
    product) wds_raw="${WORKER_SKILLS_PRODUCT:-}" ;;
    ux)      wds_raw="${WORKER_SKILLS_UX:-}" ;;
    ui)      wds_raw="${WORKER_SKILLS_UI:-}" ;;
    dev)     wds_raw="${WORKER_SKILLS_DEV:-}" ;;
    review)  wds_raw="${WORKER_SKILLS_REVIEW:-}" ;;
    *)       wds_raw="" ;;
  esac
  wds_out=""
  for wds_s in $wds_raw; do
    [ "$wds_s" = ponytail ] && [ "${DELEGATE_NO_PONYTAIL:-0}" = 1 ] && continue
    [ "$wds_s" = graphify-use ] && [ ! -d "$wds_root/graphify-out" ] && continue
    case " $wds_out " in *" $wds_s "*) continue ;; esac
    wds_out="${wds_out:+$wds_out }$wds_s"
  done
  printf '%s' "$wds_out"
}

# inline_files "<newline list>": print each file's full text for a prompt (PIPE-068).
# Each file a worker opens costs one model round trip (~10 s); inlining skips them.
# Returns 1 (prints nothing) if any path is not a regular text file or the selected byte limit is exceeded.
inline_files() {
  _if_limit="${2:-${INLINE_MAX:-90000}}"
  _if_total=0
  while IFS= read -r _f; do
    [ -n "$_f" ] || continue
    [ -f "$_f" ] || return 1
    [ -s "$_f" ] && ! grep -Iq . "$_f" 2>/dev/null && return 1
    _if_total=$((_if_total + $(wc -c < "$_f")))
  done <<EOF_IF
$1
EOF_IF
  [ "$_if_limit" = unlimited ] || [ "$_if_total" -le "$_if_limit" ] || return 1
  while IFS= read -r _f; do
    [ -n "$_f" ] || continue
    printf '\n===== FILE: %s =====\n' "$_f"; cat "$_f"; printf '\n===== END FILE: %s =====\n' "$_f"
  done <<EOF_IF
$1
EOF_IF
}

# Validate gem-app attachment constraints: regular non-symlink files, <= 512 KB each (524288 bytes), at most 16.
# Returns 0 on success; prints a concise reason on stdout and returns 1 otherwise.
gem_validate_inputs() {
  gvi_n=0
  while IFS= read -r gvi_f; do
    [ -n "$gvi_f" ] || continue
    if [ ! -f "$gvi_f" ] || [ -L "$gvi_f" ]; then
      printf 'input gem-app cannot attach (%s)\n' "$gvi_f"
      return 1
    fi
    gvi_sz="$(wc -c < "$gvi_f" 2>/dev/null || echo 0)"
    if [ "$gvi_sz" -gt 524288 ] 2>/dev/null; then
      printf 'file too large for gem-app (> 512 KB: %s)\n' "$gvi_f"
      return 1
    fi
    gvi_n=$((gvi_n + 1))
  done <<EOF_GVI
$1
EOF_GVI
  if [ "$gvi_n" -gt 16 ]; then
    printf 'more than 16 files (gemini-app limit)\n'
    return 1
  fi
  return 0
}

# Bundle >16 text inputs into <=450 KB .txt packs (with FILE headers) so gem-app stays under its 16-file cap.
# Keeps non-text/image files as separate attachments. Prints the resulting file list to stdout; returns 1 if
# any file is unattachable, >512 KB, or the packed result still exceeds 16 attachments.
gem_bundle_inputs() { # <ins_nl> <outdir>
  gbi_ins="$1"; gbi_dir="$2"
  mkdir -p "$gbi_dir" 2>/dev/null || return 1
  gbi_max="${GEM_BUNDLE_MAX_BYTES:-460800}"  # 450 KB per bundle (safely below 512 KB per-file limit)
  gbi_out=""; gbi_nontxt=0; gbi_bidx=0; gbi_bfile=""; gbi_bsz=0
  while IFS= read -r gbi_f; do
    [ -n "$gbi_f" ] || continue
    if [ ! -f "$gbi_f" ] || [ -L "$gbi_f" ]; then return 1; fi
    gbi_sz="$(wc -c < "$gbi_f" 2>/dev/null || echo 0)"
    if [ "$gbi_sz" -gt 524288 ] 2>/dev/null; then return 1; fi
    gbi_is_txt=0
    if [ ! -s "$gbi_f" ] || grep -Iq . "$gbi_f" 2>/dev/null; then
      case "$(printf '%s' "$gbi_f" | tr 'A-Z' 'a-z')" in
        *.png|*.jpg|*.jpeg|*.webp|*.gif) gbi_is_txt=0 ;;
        *) gbi_is_txt=1 ;;
      esac
    fi
    if [ "$gbi_is_txt" -eq 0 ]; then
      gbi_out="${gbi_out:+$gbi_out
}$gbi_f"
      gbi_nontxt=$((gbi_nontxt + 1))
      continue
    fi
    gbi_hdr_len=$(( ${#gbi_f} + 48 ))
    gbi_add=$(( gbi_sz + gbi_hdr_len ))
    if [ -z "$gbi_bfile" ] || [ $(( gbi_bsz + gbi_add )) -gt "$gbi_max" ]; then
      gbi_bidx=$((gbi_bidx + 1))
      gbi_bfile="$(printf '%s/gem-bundle-%02d.txt' "$gbi_dir" "$gbi_bidx")"
      : > "$gbi_bfile" || return 1
      gbi_bsz=0
      gbi_out="${gbi_out:+$gbi_out
}$gbi_bfile"
    fi
    {
      printf '===== FILE: %s =====\n' "$gbi_f"
      cat "$gbi_f"
      printf '\n===== END FILE: %s =====\n\n' "$gbi_f"
    } >> "$gbi_bfile" || return 1
    gbi_bsz=$((gbi_bsz + gbi_add))
  done <<EOF_GBI
$gbi_ins
EOF_GBI
  gbi_total=$((gbi_nontxt + gbi_bidx))
  if [ "$gbi_total" -lt 1 ] || [ "$gbi_total" -gt 16 ]; then
    return 1
  fi
  printf '%s\n' "$gbi_out"
  return 0
}

# Clean worker output via a caller-owned sibling copy and publish atomically to <dst>.
# Prints orca-kit-clean output on stdout; prints diagnostic on stderr and returns 1 on error.
clean_worker_output() {
  cwo_src="$1"; cwo_dst="$2"
  cwo_tmp="$(umask 077; mktemp "${cwo_dst}.clean.XXXXXX" 2>/dev/null)"
  if [ -z "$cwo_tmp" ] || ! cp "$cwo_src" "$cwo_tmp" 2>/dev/null; then
    [ -n "$cwo_tmp" ] && rm -f "$cwo_tmp"
    printf 'could not make caller-owned output copy for cleanup\n' >&2
    return 1
  fi
  case "${OSTYPE:-}" in
    darwin*) cwo_mode="$(stat -f '%Lp' "$cwo_src" 2>/dev/null)"; [ -n "$cwo_mode" ] || cwo_mode="$(stat -c '%a' "$cwo_src" 2>/dev/null)" ;;
    *)       cwo_mode="$(stat -c '%a' "$cwo_src" 2>/dev/null)"; [ -n "$cwo_mode" ] || cwo_mode="$(stat -f '%Lp' "$cwo_src" 2>/dev/null)" ;;
  esac
  if ! cwo_info="$("$KIT_LIB_DIR/orca-kit-clean" "$cwo_tmp" 2>&1)"; then
    rm -f "$cwo_tmp"
    printf 'output cleaner failed: %s\n' "$cwo_info" >&2
    return 1
  fi
  if [ -z "$cwo_mode" ] || ! chmod "$cwo_mode" "$cwo_tmp" 2>/dev/null || ! mv -f "$cwo_tmp" "$cwo_dst"; then
    rm -f "$cwo_tmp"
    printf 'could not publish cleaned output\n' >&2
    return 1
  fi
  printf '%s\n' "$cwo_info"
  return 0
}
