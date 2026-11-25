#!/usr/bin/env bash
# Shared helpers for orca-kit commands. Bash 3.2 compatible (macOS default).

KIT_HOME="${ORCA_KIT_HOME:-$HOME/.config/orca-kit}"
# shellcheck source=/dev/null
[ -f "$KIT_HOME/models.env" ] && . "$KIT_HOME/models.env"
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

# Known aliases, for menus and validation.
ALIASES="claude-opus claude codex codex-ds codex-glm luna-oc ds-flash glm-flash glm kimi-code nemotron agnes agy"

is_alias() { case " $ALIASES " in *" $1 "*) return 0;; esac; return 1; }

# Human label of the model actually behind an alias (for logs).
alias_model() {
  case "$1" in
    claude-opus) echo "claude $CLAUDE_OPUS_MODEL" ;;
    claude)      echo "claude $CLAUDE_MODEL" ;;
    codex)       echo "codex (ChatGPT Go default)" ;;
    codex-ds)    echo "codex + $CODEX_DS_MODEL (OpenCode Go)" ;;
    codex-glm)   echo "codex + $CODEX_GLM_MODEL (OpenCode Go)" ;;
    luna-oc)   echo "$M_LUNA" ;;
    ds-flash)    echo "$M_DS_FLASH" ;;
    glm-flash)   echo "$M_GLM_FLASH" ;;
    glm)         echo "$M_GLM" ;;
    kimi-code)   echo "$M_KIMI_CODE" ;;
    nemotron)    echo "$M_NEMOTRON" ;;
    agnes)       echo "$M_AGNES" ;;
    agy)         echo "antigravity (agy)" ;;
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
    luna-oc)   echo "opencode --model $M_LUNA --prompt $p" ;;
    ds-flash)    echo "opencode --model $M_DS_FLASH --prompt $p" ;;
    glm-flash)   echo "opencode --model $M_GLM_FLASH --prompt $p" ;;
    glm)         echo "opencode --model $M_GLM --prompt $p" ;;
    kimi-code)   echo "opencode --model $M_KIMI_CODE --prompt $p" ;;
    nemotron)    echo "opencode --model $M_NEMOTRON --prompt $p" ;;
    agnes)       echo "opencode --model $M_AGNES --prompt $p" ;;
    agy)         echo "pbcopy < '$pf' 2>/dev/null; echo '(prompt copied: paste it into agy)'; agy" ;;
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
  else
    cx="--sandbox read-only"; cl=""   # claude -p already refuses edits without permission
  fi
  [ "${DELEGATE_WEB:-0}" = 1 ] && cl="$cl --allowedTools WebSearch,WebFetch"
  # When a bot that is itself a Codex session runs `codex exec`, the child inherits CODEX_* variables
  # (session, thread, home...) and can behave differently from a plain Terminal run (e.g. it answers
  # without opening any file). Start the child clean. Set DELEGATE_KEEP_CODEX_ENV=1 to keep them.
  sc='for v in $(env | cut -d= -f1 | grep "^CODEX_"); do unset "$v"; done; '
  [ "${DELEGATE_KEEP_CODEX_ENV:-0}" = 1 ] && sc=""
  case "$a" in
    codex)       echo "${sc}codex exec $cx --output-last-message '$out' $p >'$rl' 2>&1" ;;
    codex-ds)    echo "${sc}codex exec $cx --profile ds-flash --output-last-message '$out' $p >'$rl' 2>&1" ;;
    codex-glm)   echo "${sc}codex exec $cx --profile glm-flash --output-last-message '$out' $p >'$rl' 2>&1" ;;
    claude)      echo "claude --model $CLAUDE_MODEL $cl -p $p > '$out'" ;;
    claude-opus) echo "claude --model $CLAUDE_OPUS_MODEL $cl -p $p > '$out'" ;;
    agy)         echo "agy --print $p > '$out'" ;;
    luna-oc)   echo "opencode run --model $M_LUNA $p > '$out'" ;;
    ds-flash)    echo "opencode run --model $M_DS_FLASH $p > '$out'" ;;
    glm-flash)   echo "opencode run --model $M_GLM_FLASH $p > '$out'" ;;
    glm)         echo "opencode run --model $M_GLM $p > '$out'" ;;
    kimi-code)   echo "opencode run --model $M_KIMI_CODE $p > '$out'" ;;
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
