#!/usr/bin/env bash
# Shared helpers for orca-kit commands. Bash 3.2 compatible (macOS default).

# A caller-provided KIT_HOME wins (the tests point it inside the worktree).
KIT_HOME="${KIT_HOME:-${ORCA_KIT_HOME:-$HOME/.config/orca-kit}}"
# Model settings: the per-machine copy wins; without one, fall back to the repo
# copy (../config/models.env) so a single checked-in file serves Mac + VPS.
_kit_models="$KIT_HOME/models.env"
if [ ! -f "$_kit_models" ]; then
  _repo_models="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/config/models.env"
  [ -f "$_repo_models" ] && _kit_models="$_repo_models"
fi
# shellcheck source=/dev/null
[ -f "$_kit_models" ] && . "$_kit_models"
# shellcheck source=/dev/null
[ -f "$KIT_HOME/keys.env" ] && { set -a; . "$KIT_HOME/keys.env"; set +a; }

ORCA_BIN="${ORCA_CLI_COMMAND:-orca}"

die() { echo "error: $*" >&2; exit 1; }

# Longest a delegated step or critique may run (seconds). Override in models.env or with --timeout.
DELEGATE_TIMEOUT="${DELEGATE_TIMEOUT:-300}"

# run_limited <seconds> "<command string>"
# Runs the command in its own process group and kills the whole group on timeout (exit 142).
# Uses perl, which every Mac has (macOS has no `timeout` command).
run_limited() {
  perl -e 'my ($t,$c)=@ARGV; my $p=fork(); die "fork failed\n" unless defined $p;
    if(!$p){ setpgrp(0,0); exec("bash","-c",$c); exit 127 }
    $SIG{ALRM}=sub{ kill("TERM",-$p); select(undef,undef,undef,2); kill("KILL",-$p); waitpid($p,0); exit 142 };
    alarm $t; waitpid($p,0); my $s=$?; exit(($s & 127) ? 128+($s & 127) : ($s >> 8));' "$1" "$2"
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

# Quota pool key: Antigravity Gemini and Antigravity Claude are tracked as two separate pools.
pool_key() {
  case "$1" in
    agy|agy-med|agy-neon|agy-carbon) echo "agy-gemini" ;;
    agy-sonnet|agy-opus)             echo "agy-claude" ;;
    *)                               echo "$1" ;;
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

# Free / redacted-only models (AGENTS.md rule 7).
is_free_model() { case "$1" in nemotron|agnes) return 0 ;; esac; return 1; }

# Known aliases, for menus and validation.
ALIASES="claude-opus claude codex codex-ds codex-glm luna-oc ds-flash glm-flash glm nemotron agnes agy agy-med agy-neon agy-carbon agy-sonnet agy-opus"

is_alias() { case " $ALIASES " in *" $1 "*) return 0;; esac; return 1; }

# Human label of the model actually behind an alias (for logs).
alias_model() {
  case "$1" in
    claude-opus) echo "claude $CLAUDE_OPUS_MODEL" ;;
    claude)      echo "claude $CLAUDE_MODEL" ;;
    codex)       echo "codex (ChatGPT Go default)" ;;
    codex-ds)    echo "codex + $CODEX_DS_MODEL (OpenCode Go)" ;;
    codex-glm)   echo "codex + $CODEX_GLM_MODEL (OpenCode Go)" ;;
    luna-oc)     echo "$M_LUNA" ;;
    ds-flash)    echo "$M_DS_FLASH" ;;
    glm-flash)   echo "$M_GLM_FLASH" ;;
    glm)         echo "$M_GLM" ;;
    nemotron)    echo "$M_NEMOTRON" ;;
    agnes)       echo "$M_AGNES" ;;
    agy-med)     echo "antigravity (${M_AGY_MED:-gemini-4-hydrogen-medium})" ;;
    agy)         echo "antigravity (${M_AGY:-gemini-4-hydrogen-high})" ;;
    agy-neon)    echo "antigravity (${M_AGY_NEON:-gemini-4-neon-high})" ;;
    agy-carbon)  echo "antigravity (${M_AGY_CARBON:-gemini-4-carbon-high})" ;;
    agy-sonnet)  echo "antigravity (${M_AGY_SONNET:-claude-sonnet-5-5-medium})" ;;
    agy-opus)    echo "antigravity (${M_AGY_OPUS:-claude-opus-5-5-medium})" ;;
    *)           echo "$1" ;;
  esac
}

# Interactive command for an alias. $2 = path to a prompt file.
# The prompt is read from the file at run time, which avoids nested quoting.
interactive_cmd() {
  a="$1"; pf="$2"; p="\"\$(cat '$pf')\""
  case "$a" in
    claude-opus) echo "claude --model $CLAUDE_OPUS_MODEL $p" ;;
    claude)      echo "claude --model $CLAUDE_MODEL $p" ;;
    codex)       echo "codex $p" ;;
    codex-ds)    echo "codex --profile ds-flash $p" ;;
    codex-glm)   echo "codex --profile glm-flash $p" ;;
    luna-oc)     echo "opencode --model $M_LUNA --prompt $p" ;;
    ds-flash)    echo "opencode --model $M_DS_FLASH --prompt $p" ;;
    glm-flash)   echo "opencode --model $M_GLM_FLASH --prompt $p" ;;
    glm)         echo "opencode --model $M_GLM --prompt $p" ;;
    nemotron)    echo "opencode --model $M_NEMOTRON --prompt $p" ;;
    agnes)       echo "opencode --model $M_AGNES --prompt $p" ;;
    agy-med)     echo "pbcopy < '$pf' 2>/dev/null; echo '(prompt copied: paste it into agy)'; agy --model ${M_AGY_MED:-gemini-4-hydrogen-medium}" ;;
    agy)         echo "pbcopy < '$pf' 2>/dev/null; echo '(prompt copied: paste it into agy)'; agy --model ${M_AGY:-gemini-4-hydrogen-high}" ;;
    agy-neon)    echo "pbcopy < '$pf' 2>/dev/null; echo '(prompt copied: paste it into agy)'; agy --model ${M_AGY_NEON:-gemini-4-neon-high}" ;;
    agy-carbon)  echo "pbcopy < '$pf' 2>/dev/null; echo '(prompt copied: paste it into agy)'; agy --model ${M_AGY_CARBON:-gemini-4-carbon-high}" ;;
    agy-sonnet)  echo "pbcopy < '$pf' 2>/dev/null; echo '(prompt copied: paste it into agy)'; agy --model ${M_AGY_SONNET:-claude-sonnet-5-5-medium}" ;;
    agy-opus)    echo "pbcopy < '$pf' 2>/dev/null; echo '(prompt copied: paste it into agy)'; agy --model ${M_AGY_OPUS:-claude-opus-5-5-medium}" ;;
    *)           return 1 ;;
  esac
}

# Headless command. Writes the model's final answer to $3.
# $4 = "edit" lets the model change files in the repo; otherwise read-only (where the tool supports it).
# $5 = optional run-log file: codex's banner (which names the model it really used) is saved there.
# DELEGATE_WEB=1 lets claude/claude-opus use web search and fetch (desk research).
headless_cmd() {
  a="$1"; pf="$2"; out="$3"; mode="${4:-read}"; rl="${5:-/dev/null}"; p="\"\$(cat '$pf')\""
  if [ "$mode" = edit ]; then
    cx="--sandbox workspace-write"; cl="--permission-mode acceptEdits"
    ag="--mode accept-edits --dangerously-skip-permissions"
  else
    cx="--sandbox read-only"; cl=""   # claude -p already refuses edits without permission
    ag="--mode plan --dangerously-skip-permissions"
  fi
  [ "${DELEGATE_WEB:-0}" = 1 ] && cl="$cl --allowedTools WebSearch,WebFetch"
  # When a bot that is itself a Codex session runs `codex exec`, the child inherits CODEX_* variables
  # (session, thread, home...) and can behave differently from a plain Terminal run (e.g. it answers
  # without opening any file). Start the child clean. Set DELEGATE_KEEP_CODEX_ENV=1 to keep them.
  sc='for v in $(env | cut -d= -f1 | grep "^CODEX_"); do unset "$v"; done; '
  [ "${DELEGATE_KEEP_CODEX_ENV:-0}" = 1 ] && sc=""
  # DELEGATE_CODEX_EXEC overrides the `codex exec` prefix (Hermes VPS: pipeline-codex,
  # which re-runs it as user codexrun inside its sandbox).
  cxe="${DELEGATE_CODEX_EXEC:-codex exec}"
  case "$a" in
    codex)       echo "${sc}$cxe $cx --output-last-message '$out' $p >'$rl' 2>&1" ;;
    codex-ds)    echo "${sc}$cxe $cx --profile ds-flash --output-last-message '$out' $p >'$rl' 2>&1" ;;
    codex-glm)   echo "${sc}$cxe $cx --profile glm-flash --output-last-message '$out' $p >'$rl' 2>&1" ;;
    claude)      echo "claude --model $CLAUDE_MODEL $cl -p $p > '$out'" ;;
    claude-opus) echo "claude --model $CLAUDE_OPUS_MODEL $cl -p $p > '$out'" ;;
    agy-med)     echo "agy --model ${M_AGY_MED:-gemini-4-hydrogen-medium} $ag --print $p > '$out'" ;;
    agy)         echo "agy --model ${M_AGY:-gemini-4-hydrogen-high} $ag --print $p > '$out'" ;;
    agy-neon)    echo "agy --model ${M_AGY_NEON:-gemini-4-neon-high} $ag --print $p > '$out'" ;;
    agy-carbon)  echo "agy --model ${M_AGY_CARBON:-gemini-4-carbon-high} $ag --print $p > '$out'" ;;
    agy-sonnet)  echo "agy --model ${M_AGY_SONNET:-claude-sonnet-5-5-medium} $ag --print $p > '$out'" ;;
    agy-opus)    echo "agy --model ${M_AGY_OPUS:-claude-opus-5-5-medium} $ag --print $p > '$out'" ;;
    luna-oc)     echo "opencode run --model $M_LUNA $p > '$out'" ;;
    ds-flash)    echo "opencode run --model $M_DS_FLASH $p > '$out'" ;;
    glm-flash)   echo "opencode run --model $M_GLM_FLASH $p > '$out'" ;;
    glm)         echo "opencode run --model $M_GLM $p > '$out'" ;;
    nemotron)    echo "opencode run --model $M_NEMOTRON $p > '$out'" ;;
    agnes)       echo "opencode run --model $M_AGNES $p > '$out'" ;;
    *)           return 1 ;;
  esac
}

# Open a command in a new Orca tab in the active worktree; fall back to running it here.
open_tab() {
  title="$1"; cmd="$2"
  if command -v "$ORCA_BIN" >/dev/null 2>&1 && "$ORCA_BIN" status --json >/dev/null 2>&1; then
    root="$(repo_root)"
    active="$("$ORCA_BIN" worktree show --worktree active --json 2>/dev/null)"
    if [ -z "${ORCA_KIT_NO_CHECK:-}" ] && ! printf '%s' "$active" | grep -q "\"$root\""; then
      echo "Orca's active project is not $root." >&2
      echo "(Orca reported: $(printf '%s' "$active" | head -c 300))" >&2
      echo "If this is wrong, skip the check once with: ORCA_KIT_NO_CHECK=1 <command>" >&2
      echo "Click this project in Orca's sidebar first (add it with: orca repo add --path $root), then run again." >&2
      exit 1
    fi
    if "$ORCA_BIN" terminal create --worktree active --title "$title" --command "$cmd" --json >/dev/null 2>&1; then
      echo "Opened Orca tab: $title"
      return 0
    fi
    echo "Orca couldn't open a tab; running here instead." >&2
  fi
  echo "\$ $cmd"
  eval "$cmd"
}

# Find the task log: explicit id, else the most recently changed log in this repo.
task_log() {
  root="$(repo_root)"; id="$1"
  mkdir -p "$root/docs/logs"
  if [ -n "$id" ]; then echo "$root/docs/logs/$id.md"; return; fi
  latest="$(ls -t "$root"/docs/logs/*.md 2>/dev/null | head -n 1)"
  [ -n "$latest" ] && echo "$latest"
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
