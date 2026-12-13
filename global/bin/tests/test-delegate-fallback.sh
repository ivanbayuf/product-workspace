#!/usr/bin/env bash
# Offline tests for delegate's automatic fallback + automatic return (PIPE-007).
# No model calls, no network. Fake errors come from a stub that DELEGATE_TEST_RUN points at;
# fake dates come from DELEGATE_NOW_EPOCH. Everything (KIT_HOME, notes, logs, outputs) lives
# in .scratch/pipe007-tests/ INSIDE the worktree, never in ~/.config.
#
# Run: bash global/bin/tests/test-delegate-fallback.sh
set -u

HERE="$(cd "$(dirname "$0")" && pwd)"
WT="$(cd "$HERE/../../.." && pwd)"
DELEGATE="$WT/global/bin/delegate"
LIB="$WT/global/bin/orca-kit-lib.sh"
SB="$WT/.scratch/pipe007-tests"
export GEM_APP_OFF=1  # gem-app (PIPE-074) only where a case turns it on
export ORCA_KIT_PROFILE=legacy  # this suite's fixtures exercise the legacy OpenCode aliases
cleanup() { rm -rf "$SB" "${PLAIN_DIR:-}"; }
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

PASS=0; FAIL=0
ROWS="$SB/rows.md"

say()  { printf '%s\n' "$*"; }
fail() { FAIL=$((FAIL + 1)); CASE_FAIL=$((CASE_FAIL + 1)); say "  FAIL: $*"; }
ck()   { if [ "$2" = "$3" ]; then PASS=$((PASS + 1)); say "  ok   $1"
         else fail "$1"; say "         expected: [$2]"; say "         actual:   [$3]"; fi; }
ck_has() { case "$3" in *"$2"*) PASS=$((PASS + 1)); say "  ok   $1" ;;
           *) fail "$1 (missing '$2' in output)";; esac; }
ck_no()  { case "$3" in *"$2"*) fail "$1 (found '$2')" ;;
           *) PASS=$((PASS + 1)); say "  ok   $1";; esac; }

begin_case() { CASE_N="$1"; CASE_DESC="$2"; CASE_FAIL=0; say ""; say "case $CASE_N: $CASE_DESC"; }
end_case() {
  if [ "$CASE_FAIL" -eq 0 ]; then printf '| %s | %s | pass |\n' "$CASE_N" "$CASE_DESC" >> "$ROWS"
  else printf '| %s | %s | FAIL (%s checks) |\n' "$CASE_N" "$CASE_DESC" "$CASE_FAIL" >> "$ROWS"; fi
}

rm -rf "$SB"; mkdir -p "$SB/repo"
: > "$ROWS"
( cd "$SB/repo" && git init -q ) || { say "cannot init the scratch git repo"; exit 2; }
mkdir -p "$SB/repo/docs/logs"

# --- stub model runner: reads <plan>/<alias>, exits 1 with the fake error on stderr ---
STUB="$SB/stub.sh"
cat > "$STUB" <<'EOS'
#!/usr/bin/env bash
alias_name="$1"; out="$2"
printf '%s\n' "$alias_name" >> "$STUB_CALLS"
mode="ok"
[ -f "$STUB_PLAN/$alias_name" ] && IFS= read -r mode < "$STUB_PLAN/$alias_name"
case "$mode" in
  ok)      printf '# done\n\nThe step was completed.\n\n===END===\n' > "$out" ;;
  quota:*) printf '%s\n' "${mode#quota:}" >&2; exit 1 ;;
  temp:*)  printf '%s\n' "${mode#temp:}" >&2; exit 1 ;;
  needlog:*) [ -f "${mode#needlog:}" ] || { echo "stub: task log missing at run time" >&2; exit 2; }
           printf "# done\n\nThe step was completed.\n\n===END===\n" > "$out" ;;
  sleep:*) sleep "${mode#sleep:}" ;;
  failmark) printf '# cannot\n\nThe Notion tool is not available.\n\n===FAILED===\n' > "$out" ;;
  touch:*) printf 'x\n' > "${mode#touch:}"; printf '# done\n\nThe step was completed.\n\n===END===\n' > "$out" ;;
  perm_nopath)
           printf 'Error: The user rejected permission to use this specific tool call.\n' >&2
           exit 1 ;;
  perm:*)  p_rest="${mode#perm:}"
           p_tool="${p_rest%%|*}"; p_path="${p_rest#*|}"
           printf 'permission requested: %s (%s); auto-rejecting\nError: The user rejected permission to use this specific tool call.\n' "$p_tool" "$p_path" >&2
           exit 1 ;;
  *)       printf 'stub: bad mode %s\n' "$mode" >&2; exit 2 ;;
esac
EOS
chmod +x "$STUB"

new_case() { # <n> -> prints the case dir
  d="$SB/c$1"; rm -rf "$d"; mkdir -p "$d/plan"; : > "$d/calls"; printf '%s\n' "$d"
}
plan()  { printf '%s\n' "$2" > "$1/plan/$3"; }        # <dir> <mode> <alias>
note()  { mkdir -p "$1/kit"; printf '%s=%s|%s\n' "$3" "$2" "$4" >> "$1/kit/model-blocks.env"; }
block_epoch() { sed -n "s/^$2=\([0-9][0-9]*\)|.*/\1/p" "$1/kit/model-blocks.env" 2>/dev/null; }
block_has()   { grep -q "^$2=" "$1/kit/model-blocks.env" 2>/dev/null; }
calls_of()    { tr '\n' ' ' < "$1/calls" | sed 's/ *$//'; }

run_d() { # <dir> <fake-now> <delegate args...>
  d="$1"; n="$2"; shift 2
  ( cd "$SB/repo" &&
    env -u ORCA_KIT_HOME -u HERMES_PROFILE -u HERMES_PROFILE_NAME -u HERMES_SESSION_PROFILE -u REPO_GUARD_PROJECT -u ORCA_AGENT_SESSION_ID \
        KIT_HOME="$d/kit" DELEGATE_TEST_RUN="$STUB" \
        DELEGATE_TIMEOUT=10 DELEGATE_NOW_EPOCH="$n" \
        STUB_CALLS="$d/calls" STUB_PLAN="$d/plan" \
        HERMES_HOME="$SB/isolated-hermes" \
        "$DELEGATE" "$@" ) > "$d/stdout" 2> "$d/stderr"
}

NOW=1800000000                                                   # 2027-01-15T08:00:00Z
CAP_EPOCH=$((NOW + 1800))
CAP_ISO="$(date -u -d "@$CAP_EPOCH" "+%Y-%m-%dT%H:%M:%SZ" 2>/dev/null || date -u -r "$CAP_EPOCH" "+%Y-%m-%dT%H:%M:%SZ")"
FUTURE_ISO="2027-01-20T09:30:00Z"
FUTURE_EPOCH="$(date -u -d "2027-01-20 09:30:00" "+%s" 2>/dev/null || date -u -j -f "%Y-%m-%d %H:%M:%S" "2027-01-20 09:30:00" "+%s")"

say "=== PIPE-007 delegate fallback tests (offline) ==="

# Precheck: the lib must honor a caller-provided KIT_HOME (tests depend on it).
got="$(KIT_HOME="$SB/probe-kit" bash -c '. "$1"; printf "%s" "$KIT_HOME"' _ "$LIB")"
begin_case 0 "precheck: lib honors caller KIT_HOME (isolation)"
ck "KIT_HOME is the caller value" "$SB/probe-kit" "$got"
case "$got" in "$HOME"/.config/*) fail "KIT_HOME escaped to \$HOME/.config";; esac
end_case

# 1 quota error with a parseable reset time.
d="$(new_case 1)"; plan "$d" "quota:quota exceeded for codex; resets 2027-01-20T09:30:00Z" codex; plan "$d" ok luna-oc
run_d "$d" "$NOW" codex "do the step" --out out/c1.md --task C1 --fallback "luna-oc"
st=$?
begin_case 1 "quota, parseable far reset -> capped at 30m, next model, switch logged"
ck "exit 0" 0 "$st"
ck "next model ran" "codex luna-oc" "$(calls_of "$d")"
ck "note capped at now+30m" "$CAP_EPOCH" "$(block_epoch "$d" codex)"
ck "note remembers who took over" "luna-oc" "$(sed -n 's/^codex=[0-9]*|//p' "$d/kit/model-blocks.env")"
ck_has "switch line" "fallback: codex -> luna-oc (quota, blocked until $CAP_ISO)" "$(cat "$d/stdout")"
ck "answer kept" "ok" "$( [ -s "$SB/repo/out/c1.md" ] && echo ok || echo missing )"
end_case

# 2 after the reset date: original tried first, note cleared, return logged.
d="$(new_case 2)"; note "$d" "$FUTURE_EPOCH" codex luna-oc; plan "$d" ok codex; plan "$d" ok luna-oc
run_d "$d" "$((FUTURE_EPOCH + 60))" codex "do the step" --out out/c2.md --task C2 --fallback "luna-oc"
st=$?
begin_case 2 "reset passed (fake clock) -> original first, note cleared, return logged"
ck "exit 0" 0 "$st"
ck "original ran alone" "codex" "$(calls_of "$d")"
ck "note cleared" "no" "$( block_has "$d" codex && echo yes || echo no )"
ck_has "return line" "return: luna-oc -> codex (block expired, note cleared)" "$(cat "$d/stdout")"
end_case

# 3 quota error with no parseable reset -> 30 minutes.
d="$(new_case 3)"; plan "$d" "quota:quota exceeded for codex, please wait" codex; plan "$d" ok luna-oc
run_d "$d" "$NOW" codex "do the step" --out out/c3.md --task C3 --fallback "luna-oc"
st=$?
begin_case 3 "quota, unparseable reset -> note expires in 30m"
ck "exit 0" 0 "$st"
ck "note is now+30m" "$CAP_EPOCH" "$(block_epoch "$d" codex)"
ck_has "switch line shows the 30m deadline" "blocked until $CAP_ISO" "$(cat "$d/stdout")"
end_case

# 4 temporary 5xx -> retry same once, then next for this call only, no note.
d="$(new_case 4)"; plan "$d" "temp:503 Service Unavailable" codex; plan "$d" ok luna-oc
run_d "$d" "$NOW" codex "do the step" --out out/c4.md --task C4 --fallback "luna-oc"
st=$?
begin_case 4 "temporary 5xx -> one retry, then next for this call, no note"
ck "exit 0" 0 "$st"
ck "codex retried once then luna" "codex codex luna-oc" "$(calls_of "$d")"
ck "no note written" "no" "$( [ -f "$d/kit/model-blocks.env" ] && block_has "$d" codex && echo yes || echo no )"
ck_has "retry line" "retry: codex" "$(cat "$d/stdout")"
ck_has "switch line" "fallback: codex -> luna-oc (temporary, no note)" "$(cat "$d/stdout")"
end_case

# 5 unknown error -> treated as temporary.
d="$(new_case 5)"; plan "$d" "temp:frobnicator exploded unexpectedly" codex; plan "$d" ok luna-oc
run_d "$d" "$NOW" codex "do the step" --out out/c5.md --task C5 --fallback "luna-oc"
st=$?
begin_case 5 "unknown error -> treated as temporary"
ck "exit 0" 0 "$st"
ck "retry then next" "codex codex luna-oc" "$(calls_of "$d")"
ck "no note written" "no" "$( [ -f "$d/kit/model-blocks.env" ] && block_has "$d" codex && echo yes || echo no )"
end_case

# 7 guard (b): ★ step, primary claude-opus -> park, never switch.
d="$(new_case 7)"; plan "$d" "quota:usage limit reached; resets 2027-01-20T09:30:00Z" claude-opus
plan "$d" ok luna-oc
run_d "$d" "$NOW" claude-opus "do the step" --out out/c7.md --task C7 --star --fallback "luna-oc"
st=$?
begin_case 7 "guard (b): ★ step, claude-opus fails -> park, no switch"
ck "non-zero exit" "nonzero" "$( [ "$st" -ne 0 ] && echo nonzero || echo zero )"
ck "no switch happened" "claude-opus" "$(calls_of "$d")"
ck_has "park message" "parked" "$(cat "$d/stdout")"
ck "no answer written" "missing" "$( [ -e "$SB/repo/out/c7.md" ] && echo present || echo missing )"
end_case

# 8 guard (c): every list entry blocked -> park, non-zero exit.
d="$(new_case 8)"; note "$d" "$((NOW + 99999))" codex none; note "$d" "$((NOW + 99999))" luna-oc none
plan "$d" ok codex; plan "$d" ok luna-oc
run_d "$d" "$NOW" codex "do the step" --out out/c8.md --task C8 --fallback "luna-oc"
st=$?
begin_case 8 "guard (c): all entries blocked -> park, non-zero exit"
ck "non-zero exit" "nonzero" "$( [ "$st" -ne 0 ] && echo nonzero || echo zero )"
ck "nothing ran" "" "$(calls_of "$d")"
ck_has "park message" "parked" "$(cat "$d/stdout")"
end_case

# 9 no --fallback -> unchanged behavior: fail, no switch, no note.
d="$(new_case 9)"; plan "$d" "quota:quota exceeded; resets 2027-01-20T09:30:00Z" codex
run_d "$d" "$NOW" codex "do the step" --out out/c9.md --task C9
st=$?
begin_case 9 "no --fallback -> unchanged single-model failure"
ck "non-zero exit" "nonzero" "$( [ "$st" -ne 0 ] && echo nonzero || echo zero )"
ck "one attempt only" "codex" "$(calls_of "$d")"
ck_has "failure line" "failed after" "$(cat "$d/stdout")"
ck "no note written" "no" "$( [ -f "$d/kit/model-blocks.env" ] && block_has "$d" codex && echo yes || echo no )"
ck "no answer written" "missing" "$( [ -e "$SB/repo/out/c9.md" ] && echo present || echo missing )"
end_case

# 10 a model already blocked at call start is skipped without a failed attempt.
d="$(new_case 10)"; note "$d" "$((NOW + 99999))" codex none; plan "$d" ok codex; plan "$d" ok luna-oc
run_d "$d" "$NOW" codex "do the step" --out out/c10.md --task C10 --fallback "luna-oc"
st=$?
begin_case 10 "blocked model skipped at call start"
ck "exit 0" 0 "$st"
ck "only luna ran (no failed codex attempt)" "luna-oc" "$(calls_of "$d")"
ck_has "skip line" "skipping codex (pool codex blocked until" "$(cat "$d/stdout")"
ck "answer kept" "ok" "$( [ -s "$SB/repo/out/c10.md" ] && echo ok || echo missing )"
end_case

# 11 reset time with a numeric offset (>30m away) -> capped at 30m in delegate block.
d="$(new_case 11)"; plan "$d" "quota:quota exceeded for codex; resets 2027-01-20T09:30:00+02:00" codex; plan "$d" ok luna-oc
run_d "$d" "$NOW" codex "do the step" --out out/c11.md --task C11 --fallback "luna-oc"
st=$?
OFFSET_EPOCH="$(date -u -d "2027-01-20 07:30:00" "+%s" 2>/dev/null || date -u -j -f "%Y-%m-%d %H:%M:%S" "2027-01-20 07:30:00" "+%s")"
begin_case 11 "quota, far numeric offset -> capped at 30m in delegate block"
ck "exit 0" 0 "$st"
ck "note capped at now+30m" "$CAP_EPOCH" "$(block_epoch "$d" codex)"
ck_has "switch line shows 30m cap" "blocked until $CAP_ISO" "$(cat "$d/stdout")"
ck "next model ran" "codex luna-oc" "$(calls_of "$d")"
end_case

# 12 codex's real usage-limit wording (month name + 12h clock, >30m away) -> quota, capped at 30m,
#    switch to luna-oc.
EXACT_ERR="You've hit your usage limit ... or try again at Dec 15th, 2026 3:24 PM."
RESET_EPOCH="$(date -d "2026-12-15 15:24:00" "+%s" 2>/dev/null || date -j -f "%Y-%m-%d %H:%M:%S" "2026-12-15 15:24:00" "+%s")"
CAP12_EPOCH=$((1765000000 + 1800))
CAP12_UTC="$(date -u -d "@$CAP12_EPOCH" "+%Y-%m-%dT%H:%M:%SZ" 2>/dev/null || date -u -r "$CAP12_EPOCH" "+%Y-%m-%dT%H:%M:%SZ")"
d="$(new_case 12)"; plan "$d" "quota:$EXACT_ERR" codex; plan "$d" ok luna-oc
run_d "$d" 1765000000 codex "do the step" --out out/c12.md --task C12 --fallback "luna-oc"
st=$?
begin_case 12 "codex real usage-limit line -> quota, capped at 30m, switch"
ck "exit 0" 0 "$st"
ck "note capped at now+30m" "$CAP12_EPOCH" "$(block_epoch "$d" codex)"
ck "note remembers who took over" "luna-oc" "$(sed -n 's/^codex=[0-9]*|//p' "$d/kit/model-blocks.env")"
ck_has "switch line" "fallback: codex -> luna-oc (quota, blocked until $CAP12_UTC)" "$(cat "$d/stdout")"
ck "answer kept" "ok" "$( [ -s "$SB/repo/out/c12.md" ] && echo ok || echo missing )"
end_case

# 13 the case 12 codex block, rerun after the reset (faked clock): codex first, note
#    cleared, the takeover model was not called, and the return is logged.
d="$(new_case 13)"; note "$d" "$RESET_EPOCH" codex luna-oc; plan "$d" ok codex; plan "$d" ok luna-oc
run_d "$d" "$((RESET_EPOCH + 60))" codex "do the step" --out out/c13.md --task C13 --fallback "luna-oc"
st=$?
begin_case 13 "case 12 rerun after the reset (faked clock) -> codex first, note cleared, return logged"
ck "exit 0" 0 "$st"
ck "codex ran alone" "codex" "$(calls_of "$d")"
ck "note cleared" "no" "$( block_has "$d" codex && echo yes || echo no )"
ck_has "return line" "return: luna-oc -> codex (block expired, note cleared)" "$(cat "$d/stdout")"
end_case

# 14 the codex command override: DELEGATE_CODEX_EXEC rewrites the codex exec prefix.
d="$(new_case 14)"
got="$(KIT_HOME="$d/kit" DELEGATE_CODEX_EXEC="pipeline-codex" bash -c '. "'"$LIB"'"; headless_cmd codex /tmp/pf.txt /tmp/out.md read /dev/null')"
begin_case 14 "DELEGATE_CODEX_EXEC override -> codex alias runs via pipeline-codex"
ck_has "prefix swapped" "pipeline-codex --sandbox read-only --output-last-message '/tmp/out.md'" "$got"
ck_no "plain codex exec gone" "codex exec" "$got"
end_case

# 14b claude -p: exact --allowedTools per mode (edit = narrow Bash checks only, read = no Bash),
#     and keys.env variables are not inherited by the claude child.
d="$(new_case 14b)"
mkdir -p "$d/bin" "$d/kit"; printf 'FAKE_SECRET=s3cr3t\n' > "$d/kit/keys.env"
printf '#!/bin/sh\nprintf "%%s\\n" "${FAKE_SECRET:-unset}"\n' > "$d/bin/claude"; chmod +x "$d/bin/claude"
printf 'x\n' > "$d/pf.txt"
h_edit="$(env -u DELEGATE_WEB -u DELEGATE_NOTION -u DELEGATE_FIGMA DELEGATE_FORCE_ORCA=1 KIT_HOME="$d/kit" bash -c '. "'"$LIB"'"; headless_cmd claude /tmp/pf.txt /tmp/out.md edit')"
h_read="$(env -u DELEGATE_WEB -u DELEGATE_NOTION -u DELEGATE_FIGMA DELEGATE_FORCE_ORCA=1 KIT_HOME="$d/kit" bash -c '. "'"$LIB"'"; headless_cmd claude /tmp/pf.txt /tmp/out.md read')"
h_hermes="$(env -u DELEGATE_WEB DELEGATE_FORCE_HERMES=1 DELEGATE_NOTION=0 KIT_HOME="$d/kit" bash -c '. "'"$LIB"'"; headless_cmd claude /tmp/pf.txt /tmp/out.md read')"
tools_of() { printf '%s' "$1" | sed -nE "s/.*--allowedTools '([^']*)'.*/\1/p"; }
begin_case 14b "headless_cmd exact --allowedTools per mode; Hermes/DELEGATE_NOTION gating; keys.env not inherited by claude"
ck "edit allowedTools" "mcp__claude_ai_Notion,mcp__Workers,mcp__figma-console,Bash(git status:*),Bash(rtk git status:*),Bash(git diff:*),Bash(rtk git diff:*),Bash(git branch --show-current),Bash(rtk git branch --show-current),Bash(ls:*),Bash(rtk ls:*),Bash(grep:*),Bash(rtk grep:*),Bash(python3 -m pytest:*),Bash(rtk bypass python3 -m pytest:*),Bash(rtk pytest:*),Bash(pytest:*),Bash(python3 -m unittest:*),Bash(bash global/bin/tests/test-*)" "$(tools_of "$h_edit")"
ck "read allowedTools (Figma: read tools only, no figma_call)" "mcp__claude_ai_Notion,mcp__Workers,mcp__figma-console__figma_get_status,mcp__figma-console__figma_list_open_files,mcp__figma-console__figma_get_selection,mcp__figma-console__figma_take_screenshot,mcp__figma-console__figma_capture_screenshot,mcp__figma-console__figma_get_component,mcp__figma-console__figma_get_component_details,mcp__figma-console__figma_get_component_image,mcp__figma-console__figma_enable_toolsets,mcp__figma-console__figma_get_variables,mcp__figma-console__figma_get_styles,mcp__figma-console__figma_get_text_styles,mcp__figma-console__figma_get_comments,mcp__figma-console__figma_get_annotations,mcp__figma-console__figma_search_components,mcp__figma-console__figma_get_design_system_summary,mcp__figma-console__figma_get_token_values" "$(tools_of "$h_read")"
ck_no "Hermes + DELEGATE_NOTION=0 omits figma and notion allowedTools" "mcp__" "$h_hermes"
ck_has "edit mode allows rtk bypass python3 -m pytest" "Bash(rtk bypass python3 -m pytest:*)" "$(tools_of "$h_edit")"
ck_no "read mode omits rtk bypass python3 -m pytest" "Bash(rtk bypass python3 -m pytest:*)" "$(tools_of "$h_read")"
KIT_HOME="$d/kit" PATH="$d/bin:$PATH" bash -c '. "'"$LIB"'"; [ "$FAKE_SECRET" = s3cr3t ] || exit 9; eval "$(headless_cmd claude '"$d"'/pf.txt '"$d"'/out.md edit)"'
ck "parent had the key, claude child did not" "unset" "$(cat "$d/out.md" 2>/dev/null)"
end_case

# 14c pipeline-codex on PATH is NOT picked up without the explicit DELEGATE_CODEX_EXEC opt-in.
d="$(new_case 14c)"
mkdir -p "$d/bin"; printf '#!/bin/sh\n' > "$d/bin/pipeline-codex"; chmod +x "$d/bin/pipeline-codex"
got="$(env -u DELEGATE_CODEX_EXEC PATH="$d/bin:$PATH" KIT_HOME="$d/kit" bash -c '. "'"$LIB"'"; headless_cmd codex /tmp/pf.txt /tmp/out.md read')"
begin_case 14c "pipeline-codex on PATH is ignored without DELEGATE_CODEX_EXEC"
ck_has "plain codex exec" "codex exec --sandbox read-only" "$got"
ck_no "no pipeline-codex" "pipeline-codex" "$got"
end_case

# 15 lowercase am/pm with an ordinal day (>30m away) -> capped at 30m in delegate block.
d="$(new_case 15)"; plan "$d" "quota:You've hit your usage limit. Try again at Dec 3rd, 2026 3:24 pm." codex; plan "$d" ok luna-oc
run_d "$d" 1765000000 codex "do the step" --out out/c15.md --task C15 --fallback "luna-oc"
st=$?
LOWER_EPOCH="$(date -d "2026-12-03 15:24:00" "+%s" 2>/dev/null || date -j -f "%Y-%m-%d %H:%M:%S" "2026-12-03 15:24:00" "+%s")"
begin_case 15 "codex line lowercase pm (ordinal day) -> capped at 30m in delegate block"
ck "exit 0" 0 "$st"
ck "note capped at now+30m" "$CAP12_EPOCH" "$(block_epoch "$d" codex)"
ck "next model ran" "codex luna-oc" "$(calls_of "$d")"
end_case

# 16 agy* headless_cmd generation (model flags + edit permissions for agy only).
d="$(new_case 16)"
cmd_read="$(KIT_HOME="$d/kit" bash -c '. "'"$LIB"'"; headless_cmd agy-neon /tmp/pf.txt /tmp/out.md read /dev/null')"
cmd_edit="$(KIT_HOME="$d/kit" bash -c '. "'"$LIB"'"; headless_cmd agy /tmp/pf.txt /tmp/out.md edit /dev/null')"
begin_case 16 "agy* headless_cmd passes exact model ID and plan/edit flags"
ck_has "agy-neon passes neon model" "agy --model gemini-4-neon-high" "$cmd_read"
ck_has "read mode uses plan + skip-perms" "--mode plan --dangerously-skip-permissions --print" "$cmd_read"
ck_no "read mode has no accept-edits" "--mode accept-edits" "$cmd_read"
ck_has "agy edit passes hydrogen model" "agy --model gemini-4-hydrogen-high" "$cmd_edit"
ck_has "agy edit passes accept-edits + skip-perms" "--mode accept-edits --dangerously-skip-permissions --print" "$cmd_edit"
end_case

# 17 PIPE-091: agy-neon allowed on --edit (primary and fallback), gem-app still rejected.
d="$(new_case 17)"; plan "$d" "temp:503" ds-flash; plan "$d" ok agy-neon; plan "$d" ok agy
run_d "$d" "$NOW" agy-neon "edit code" --out out/c17a.md --task C17 --edit --no-guard
st_pri=$?
run_d "$d" "$NOW" ds-flash "edit code" --out out/c17b.md --task C17 --edit --no-guard --fallback "agy-neon"
st_fb=$?
run_d "$d" "$NOW" gem-app "edit code" --out out/c17c.md --task C17 --edit --no-guard
st_gem=$?
cmd_neon_ed="$(KIT_HOME="$d/kit" bash -c '. "'"$LIB"'"; headless_cmd agy-neon /tmp/pf.txt /tmp/out.md edit /dev/null')"
begin_case 17 "PIPE-091: --edit allows agy-neon (primary and fallback) and rejects gem-app"
ck "agy-neon primary --edit succeeds" 0 "$st_pri"
ck "agy-neon fallback --edit succeeds" 0 "$st_fb"
ck_has "agy-neon edit passes accept-edits" "agy --model gemini-4-neon-high --mode accept-edits --dangerously-skip-permissions --print" "$cmd_neon_ed"
ck "gem-app --edit rejected" "nonzero" "$( [ "$st_gem" -ne 0 ] && echo nonzero || echo zero )"
end_case

# 18 agy fallback runs on product without --redacted.
d="$(new_case 18)"; plan "$d" "temp:503 down" ds-flash; plan "$d" ok agy; plan "$d" ok claude
run_d "$d" "$NOW" ds-flash "frame prd" --out docs/product/c18-prd.md --task C18 --role product --fallback "agy claude"
st_prd=$?
calls_prd="$(calls_of "$d")"
begin_case 18 "agy allowed on product without --redacted"
ck "product agy exit 0" 0 "$st_prd"
ck "product used agy fallback" "ds-flash ds-flash agy" "$calls_prd"
end_case

# 20 agy-med allowed on --edit and emits gemini-4-hydrogen-medium with accept-edits.
d="$(new_case 20)"; plan "$d" ok agy-med
run_d "$d" "$NOW" agy-med "fix medium ui bug" --out out/c20.md --task C20 --role ui --edit --no-guard --fallback "agy"
st_med=$?
cmd_med="$(KIT_HOME="$d/kit" bash -c '. "'"$LIB"'"; headless_cmd agy-med /tmp/pf.txt /tmp/out.md edit /dev/null')"
begin_case 20 "agy-med --edit succeeds and passes gemini-4-hydrogen-medium"
ck "agy-med --edit exits 0" 0 "$st_med"
ck_has "agy-med passes hydrogen medium" "agy --model gemini-4-hydrogen-medium" "$cmd_med"
ck_has "agy-med uses accept-edits" "--mode accept-edits --dangerously-skip-permissions --print" "$cmd_med"
end_case

# --- repo guard wiring (REPO-001): G1-G4 ---
GUARD="$SB/guard"
rm -rf "$GUARD"
mkdir -p "$GUARD/hermes/profiles/guardtest" "$GUARD/home"
git init -q "$GUARD/wd" || { say "cannot init the guard fixture"; exit 2; }
git -C "$GUARD/wd" remote add origin https://github.com/acme/wrong-origin.git
WD_REAL="$(cd "$GUARD/wd" && pwd -P)"
cat > "$GUARD/hermes/profiles/guardtest/project.yaml" <<EOF
schema_version: 2
active: demo
projects:
  demo:
    github_repo: https://github.com/acme/expected-repo.git
    default_branch: main
    workdir: $WD_REAL
    status: verified
EOF

# guardhere: bound workdir IS the checkout delegate edits ($SB/repo, origin
# wrong-origin), so the origin check still fails with exit 3 under --workdir passing.
git -C "$SB/repo" remote add origin https://github.com/acme/wrong-origin.git 2>/dev/null || true
SB_REAL="$(cd "$SB/repo" && pwd -P)"
mkdir -p "$GUARD/hermes/profiles/guardhere"
cat > "$GUARD/hermes/profiles/guardhere/project.yaml" <<EOF
schema_version: 2
active: demo
projects:
  demo:
    github_repo: https://github.com/acme/expected-repo.git
    default_branch: main
    workdir: $SB_REAL
    status: verified
EOF

# guardwd: bound workdir is a second clean checkout with the CORRECT origin, so
# only the edited-checkout binding check (exit 5) can block a delegate run from $SB/repo.
git init -q "$GUARD/wd2" || { say "cannot init the guard wd2 fixture"; exit 2; }
git -C "$GUARD/wd2" remote add origin https://github.com/acme/expected-repo.git
WD2_REAL="$(cd "$GUARD/wd2" && pwd -P)"
mkdir -p "$GUARD/hermes/profiles/guardwd"
cat > "$GUARD/hermes/profiles/guardwd/project.yaml" <<EOF
schema_version: 2
active: demo
projects:
  demo:
    github_repo: https://github.com/acme/expected-repo.git
    default_branch: main
    workdir: $WD2_REAL
    status: verified
EOF

run_g() { # <dir> <fake-now> <delegate args...>; isolated HERMES_HOME/HOME
  d="$1"; n="$2"; shift 2
  ( cd "$SB/repo" &&
    env -u ORCA_KIT_HOME -u HERMES_PROFILE -u HERMES_PROFILE_NAME -u HERMES_SESSION_PROFILE -u REPO_GUARD_PROJECT -u ORCA_AGENT_SESSION_ID \
        KIT_HOME="$d/kit" DELEGATE_TEST_RUN="$STUB" \
        DELEGATE_TIMEOUT=10 DELEGATE_NOW_EPOCH="$n" \
        STUB_CALLS="$d/calls" STUB_PLAN="$d/plan" \
        HERMES_HOME="$GUARD/hermes" HOME="$GUARD/home" \
        "$DELEGATE" "$@" ) > "$d/stdout" 2> "$d/stderr"
}

run_gd() { # <delegate-path> <dir> <fake-now> <delegate args...>; run_g with a given delegate path
  dl="$1"; d="$2"; n="$3"; shift 3
  ( cd "$SB/repo" &&
    env -u ORCA_KIT_HOME -u HERMES_PROFILE -u HERMES_PROFILE_NAME -u HERMES_SESSION_PROFILE -u REPO_GUARD_PROJECT -u ORCA_AGENT_SESSION_ID \
        KIT_HOME="$d/kit" DELEGATE_TEST_RUN="$STUB" \
        DELEGATE_TIMEOUT=10 DELEGATE_NOW_EPOCH="$n" \
        STUB_CALLS="$d/calls" STUB_PLAN="$d/plan" \
        HERMES_HOME="$GUARD/hermes" HOME="$GUARD/home" \
        "$dl" "$@" ) > "$d/stdout" 2> "$d/stderr"
}

run_gs() { # <dir> <fake-now> <session-profile> <delegate args...>; HERMES_SESSION_PROFILE set
  d="$1"; n="$2"; sp="$3"; shift 3
  ( cd "$SB/repo" &&
    env -u ORCA_KIT_HOME -u HERMES_PROFILE -u HERMES_PROFILE_NAME -u REPO_GUARD_PROJECT -u ORCA_AGENT_SESSION_ID \
        KIT_HOME="$d/kit" DELEGATE_TEST_RUN="$STUB" \
        DELEGATE_TIMEOUT=10 DELEGATE_NOW_EPOCH="$n" \
        STUB_CALLS="$d/calls" STUB_PLAN="$d/plan" \
        HERMES_SESSION_PROFILE="$sp" \
        HERMES_HOME="$GUARD/hermes" HOME="$GUARD/home" \
        "$DELEGATE" "$@" ) > "$d/stdout" 2> "$d/stderr"
}

run_gin() { # <cwd> <dir> <fake-now> <delegate args...>; like run_g, run from <cwd>
  gw="$1"; d="$2"; n="$3"; shift 3
  ( cd "$gw" &&
    env -u ORCA_KIT_HOME -u HERMES_PROFILE -u HERMES_PROFILE_NAME -u HERMES_SESSION_PROFILE -u REPO_GUARD_PROJECT -u ORCA_AGENT_SESSION_ID \
        GIT_CEILING_DIRECTORIES="$(dirname "$gw")" \
        KIT_HOME="$d/kit" DELEGATE_TEST_RUN="$STUB" \
        DELEGATE_TIMEOUT=10 DELEGATE_NOW_EPOCH="$n" \
        STUB_CALLS="$d/calls" STUB_PLAN="$d/plan" \
        HERMES_HOME="$GUARD/hermes" HOME="$GUARD/home" \
        "$DELEGATE" "$@" ) > "$d/stdout" 2> "$d/stderr"
}

run_go() { # <dir> <fake-now> <delegate args...>; like run_g but ORCA_AGENT_SESSION_ID is set
  d="$1"; n="$2"; shift 2
  ( cd "$SB/repo" &&
    env -u ORCA_KIT_HOME -u HERMES_PROFILE -u HERMES_PROFILE_NAME -u HERMES_SESSION_PROFILE -u REPO_GUARD_PROJECT \
        ORCA_AGENT_SESSION_ID="test-orca-session" \
        KIT_HOME="$d/kit" DELEGATE_TEST_RUN="$STUB" \
        DELEGATE_TIMEOUT=10 DELEGATE_NOW_EPOCH="$n" \
        STUB_CALLS="$d/calls" STUB_PLAN="$d/plan" \
        HERMES_HOME="$GUARD/hermes" HOME="$GUARD/home" \
        "$DELEGATE" "$@" ) > "$d/stdout" 2> "$d/stderr"
}

# G1 wrong-origin binding stops --edit before any model call.
d="$(new_case 21)"
run_g "$d" "$NOW" codex "edit code" --out out/g1.md --task C21 --edit --profile guardhere --project demo
st=$?
begin_case 21 "G1: failed guard check stops --edit before any model call"
ck "exit equals the guard code" 3 "$st"
ck "stub never called" "" "$(calls_of "$d")"
ck "no answer written" "missing" "$( [ -e "$SB/repo/out/g1.md" ] && echo present || echo missing )"
ck_has "guard message shown" "does not match bound repo" "$(cat "$d/stdout" "$d/stderr")"
ck_has "blocked task-log entry" "Status: blocked" "$(cat "$SB/repo/docs/logs/C21.md" 2>/dev/null)"
end_case

# G2 --no-guard bypasses the check and runs the step.
d="$(new_case 22)"
run_g "$d" "$NOW" codex "edit code" --out out/g2.md --task C22 --edit --profile guardtest --project demo --no-guard
st=$?
begin_case 22 "G2: --no-guard bypasses the check and runs the step"
ck "exit 0" 0 "$st"
ck "stub ran" "codex" "$(calls_of "$d")"
ck_has "bypass note" "note: repo guard bypassed (--no-guard)" "$(cat "$d/stdout")"
ck "answer kept" "ok" "$( [ -s "$SB/repo/out/g2.md" ] && echo ok || echo missing )"
end_case

# G3 policy: no binding + the step needs the repo (--edit) -> stop, one sentence,
# exact bind command, exit 9, no model, no file written.
d="$(new_case 23)"
rm -f "$SB/repo/docs/logs/C23.md"
run_g "$d" "$NOW" codex "edit code" --out out/g3.md --task C23 --edit --profile nobind
st=$?
begin_case 23 "G3: no binding + --edit stops with exit 9, one sentence and the exact bind command"
ck "exit 9 (needs binding, not a guard mismatch)" 9 "$st"
ck "stub never called" "" "$(calls_of "$d")"
ck "no answer written" "missing" "$( [ -e "$SB/repo/out/g3.md" ] && echo present || echo missing )"
ck_has "one-sentence reason" "needs binding: profile 'nobind' has no verified repo bound" "$(cat "$d/stdout")"
ck_has "exact bind command names the profile" "repo-guard bind --profile 'nobind'" "$(cat "$d/stdout")"
ck_has "bind command names the edited checkout" "--workdir '$SB_REAL'" "$(cat "$d/stdout")"
ck_has "says nothing was edited" "nothing was edited; waiting for the binding" "$(cat "$d/stdout")"
ck_has "task-log entry says needs binding" "needs binding" "$(cat "$SB/repo/docs/logs/C23.md" 2>/dev/null)"
end_case

# G4 read-only step never invokes the guard, even when the bound check would fail.
d="$(new_case 24)"
run_g "$d" "$NOW" codex "read the thing" --out out/g4.md --task C24 --profile guardtest --project demo
st=$?
begin_case 24 "G4: read-only step never invokes the guard"
ck "exit 0" 0 "$st"
ck "stub ran" "codex" "$(calls_of "$d")"
ck_no "no guard output" "repo-guard" "$(cat "$d/stdout" "$d/stderr")"
ck_no "no success line" "guard: ok" "$(cat "$d/stdout")"
ck_no "no skip note" "note: repo guard" "$(cat "$d/stdout")"
ck "answer kept" "ok" "$( [ -s "$SB/repo/out/g4.md" ] && echo ok || echo missing )"
end_case

# G5 no --profile and HERMES_PROFILE unset: HERMES_SESSION_PROFILE selects the
# guard profile, so the failing guardhere binding blocks the edit.
d="$(new_case 25)"
run_gs "$d" "$NOW" guardhere codex "edit code" --out out/g5.md --task C25 --edit --project demo
st=$?
begin_case 25 "G5: guard uses HERMES_SESSION_PROFILE when --profile and HERMES_PROFILE are unset"
ck "exit equals the guard code" 3 "$st"
ck "stub never called" "" "$(calls_of "$d")"
ck_has "guard message shown" "does not match bound repo" "$(cat "$d/stdout" "$d/stderr")"
ck_no "no default fallback" "no binding for profile default" "$(cat "$d/stdout" "$d/stderr")"
ck "no answer written" "missing" "$( [ -e "$SB/repo/out/g5.md" ] && echo present || echo missing )"
end_case

# G6 delegate invoked through a symlink still finds repo-guard next to the real
# file, so the failing guardhere check runs and blocks the edit with exit 3.
d="$(new_case 26)"
mkdir -p "$d/bin"
ln -s "$DELEGATE" "$d/bin/delegate"
ln -s "$LIB" "$d/bin/orca-kit-lib.sh"
run_gd "$d/bin/delegate" "$d" "$NOW" codex "edit code" --out out/g26.md --task C26 --edit --profile guardhere --project demo
st=$?
begin_case 26 "G6: delegate via a symlink runs the guard next to the real file; a failing guard blocks with exit 3"
ck "exit equals the guard code" 3 "$st"
ck "stub never called" "" "$(calls_of "$d")"
ck_has "guard message shown" "does not match bound repo" "$(cat "$d/stdout" "$d/stderr")"
ck_no "no guard-skipped note" "repo-guard not found" "$(cat "$d/stdout" "$d/stderr")"
ck_has "blocked task-log entry" "Status: blocked" "$(cat "$SB/repo/docs/logs/C26.md" 2>/dev/null)"
ck "no answer written" "missing" "$( [ -e "$SB/repo/out/g26.md" ] && echo present || echo missing )"
end_case

# G7 repo-guard missing next to the resolved delegate fails closed: exit 3,
# a blocked task-log entry, no model call.
d="$(new_case 27)"
mkdir -p "$d/bin"
cp "$DELEGATE" "$d/bin/delegate"
cp "$LIB" "$d/bin/orca-kit-lib.sh"
chmod +x "$d/bin/delegate"
run_gd "$d/bin/delegate" "$d" "$NOW" codex "edit code" --out out/g27.md --task C27 --edit --profile guardhere --project demo
st=$?
begin_case 27 "G7: repo-guard missing next to the resolved delegate fails closed with exit 3"
ck "exit 3" 3 "$st"
ck "stub never called" "" "$(calls_of "$d")"
ck_has "fail-closed message on stderr" "blocking the edit" "$(cat "$d/stderr")"
ck_has "blocked task-log entry" "Status: blocked" "$(cat "$SB/repo/docs/logs/C27.md" 2>/dev/null)"
ck "no answer written" "missing" "$( [ -e "$SB/repo/out/g27.md" ] && echo present || echo missing )"
end_case

# G8 the bound workdir is valid and clean, but the --edit step runs from a
# DIFFERENT clean checkout: blocked with exit 5 and both paths named.
d="$(new_case 28)"
run_g "$d" "$NOW" codex "edit code" --out out/g28.md --task C28 --edit --profile guardwd --project demo
st=$?
begin_case 28 "G8: --edit from a different clean checkout than the bound workdir blocks with exit 5"
ck "exit equals the guard code" 5 "$st"
ck "stub never called" "" "$(calls_of "$d")"
ck_has "names the edited checkout" "$SB_REAL" "$(cat "$d/stdout" "$d/stderr")"
ck_has "names the bound workdir" "$WD2_REAL" "$(cat "$d/stdout" "$d/stderr")"
ck_has "blocked task-log entry" "Status: blocked" "$(cat "$SB/repo/docs/logs/C28.md" 2>/dev/null)"
ck "no answer written" "missing" "$( [ -e "$SB/repo/out/g28.md" ] && echo present || echo missing )"
end_case

# G9 no binding + read-only step in a directory that is not a git repo at all:
# the bot carries on normally (policy: no binding never blocks non-repo work).
# The directory must sit OUTSIDE the worktree, else git reports the worktree
# toplevel and the step is no longer repo-less.
PLAIN_DIR="$(mktemp -d "${TMPDIR:-/tmp}/pipe007-plain.XXXXXX")"
d9="$(new_case 29)"
run_gin "$PLAIN_DIR" "$d9" "$NOW" codex "read the folder" --out out/g9.md --task C29 --profile nobind
st=$?
d="$d9"
begin_case 29 "G9: no binding + read-only step outside any repo continues normally"
ck "exit 0" 0 "$st"
ck "stub ran" "codex" "$(calls_of "$d9")"
ck "answer kept" "ok" "$( [ -s "$PLAIN_DIR/out/g9.md" ] && echo ok || echo missing )"
ck_no "no guard output" "repo-guard" "$(cat "$d9/stdout" "$d9/stderr")"
ck_no "does not ask for a binding" "needs binding" "$(cat "$d9/stdout" "$d9/stderr")"
end_case

# G10 --edit in a checkout whose origin is known but the profile has no binding:
# the bind command shown is copy-paste ready (real repo URL, slug, workdir).
git init -q "$GUARD/wd3" || { say "cannot init the guard wd3 fixture"; exit 2; }
git -C "$GUARD/wd3" remote add origin https://github.com/acme/Needs-Bind.git
WD3_REAL="$(cd "$GUARD/wd3" && pwd -P)"
d10="$(new_case 30)"
run_gin "$GUARD/wd3" "$d10" "$NOW" codex "edit code" --out out/g10.md --task C30 --edit --profile nobind
st=$?
d="$d10"
begin_case 30 "G10: no binding + --edit prints a copy-paste-ready bind command from the checkout origin"
ck "exit 9" 9 "$st"
ck "stub never called" "" "$(calls_of "$d10")"
ck_has "repo URL filled in" "--repo 'https://github.com/acme/Needs-Bind.git'" "$(cat "$d10/stdout")"
ck_has "slug derived from the origin" "--project 'needs-bind'" "$(cat "$d10/stdout")"
ck_has "workdir is the edited checkout" "--workdir '$WD3_REAL'" "$(cat "$d10/stdout")"
end_case

# G11 two slugs bound, no --project, cwd outside both -> ambiguous: still not a
# mismatch, still exit 9, still no model; the hint names --project, not a bind.
mkdir -p "$GUARD/hermes/profiles/ambig"
cat > "$GUARD/hermes/profiles/ambig/project.yaml" <<EOF
schema_version: 2
projects:
  demo:
    github_repo: https://github.com/acme/expected-repo.git
    default_branch: main
    workdir: $WD_REAL
    status: verified
  other:
    github_repo: https://github.com/acme/other-repo.git
    default_branch: main
    workdir: $WD2_REAL
    status: verified
EOF
d="$(new_case 31)"
run_g "$d" "$NOW" codex "edit code" --out out/g11.md --task C31 --edit --profile ambig
st=$?
begin_case 31 "G11: ambiguous binding + --edit exits 9 with a --project hint, no model"
ck "exit 9" 9 "$st"
ck "stub never called" "" "$(calls_of "$d")"
ck_has "one-sentence reason" "several projects are bound for profile 'ambig'" "$(cat "$d/stdout")"
ck_has "--project hint" "repo-guard check --profile ambig --project" "$(cat "$d/stdout")"
ck "no answer written" "missing" "$( [ -e "$SB/repo/out/g11.md" ] && echo present || echo missing )"
end_case

# G12 no binding + a credentialed https origin: the printed bind command must
# not leak the token. The repo URL is printed with userinfo stripped.
git init -q "$GUARD/wd4" || { say "cannot init the guard wd4 fixture"; exit 2; }
git -C "$GUARD/wd4" remote add origin https://user:tok@github.com/acme/leak-test.git
d12="$(new_case 32)"
run_gin "$GUARD/wd4" "$d12" "$NOW" codex "edit code" --out out/g12.md --task C32 --edit --profile nobind
st=$?
d="$d12"
begin_case 32 "G12: a credentialed https origin is stripped from the printed bind command"
ck "exit 9" 9 "$st"
ck "stub never called" "" "$(calls_of "$d12")"
ck_has "token-free repo URL printed" "--repo 'https://github.com/acme/leak-test.git'" "$(cat "$d12/stdout")"
ck_has "slug comes from the last path segment" "--project 'leak-test'" "$(cat "$d12/stdout")"
ck_no "no userinfo credentials" "user:tok@" "$(cat "$d12/stdout")"
ck_has "command is the bind command" "repo-guard bind --profile 'nobind'" "$(cat "$d12/stdout")"
end_case

# G13 SCP-style origin: the slug is derived from host/path, not the whole URL,
# and a plain git@ prefix is kept in the printed repo URL.
git init -q "$GUARD/wd5" || { say "cannot init the guard wd5 fixture"; exit 2; }
git -C "$GUARD/wd5" remote add origin git@github.com:acme/app.git
d13="$(new_case 33)"
run_gin "$GUARD/wd5" "$d13" "$NOW" codex "edit code" --out out/g13.md --task C33 --edit --profile nobind
st=$?
d="$d13"
begin_case 33 "G13: an SCP origin derives the slug from host/path, not the whole URL"
ck "exit 9" 9 "$st"
ck "stub never called" "" "$(calls_of "$d13")"
ck_has "slug is the last path segment" "--project 'app'" "$(cat "$d13/stdout")"
ck_no "no garbage slug" "git-github.com-acme-app" "$(cat "$d13/stdout")"
ck_has "plain git@ SCP URL kept verbatim" "--repo 'git@github.com:acme/app.git'" "$(cat "$d13/stdout")"
end_case

# G14 a workdir containing a space: every printed value is single-quoted, so the
# bind command round-trips copy-paste.
git init -q "$GUARD/wd space" || { say "cannot init the guard space fixture"; exit 2; }
git -C "$GUARD/wd space" remote add origin https://github.com/acme/space-repo.git
WD_SPACE_REAL="$(cd "$GUARD/wd space" && pwd -P)"
d14="$(new_case 34)"
run_gin "$GUARD/wd space" "$d14" "$NOW" codex "edit code" --out out/g14.md --task C34 --edit --profile nobind
st=$?
d="$d14"
begin_case 34 "G14: a workdir containing a space is single-quoted in the printed command"
ck "exit 9" 9 "$st"
ck "stub never called" "" "$(calls_of "$d14")"
ck_has "workdir is single-quoted" "--workdir '$WD_SPACE_REAL'" "$(cat "$d14/stdout")"
ck "workdir round-trips from the quoted value" "$WD_SPACE_REAL" "$(sed -n "s/.*--workdir '\\([^']*\\)'.*/\\1/p" "$d14/stdout" | head -n 1)"
end_case

# G15 an Orca session (ORCA_AGENT_SESSION_ID set) skips the guard note and runs
# the edit step even when the profile binding would fail.
d="$(new_case 35)"
run_go "$d" "$NOW" codex "edit code" --out out/g35.md --task C35 --edit --profile guardhere --project demo
st=$?
begin_case 35 "G15: ORCA_AGENT_SESSION_ID set skips the repo guard with one note line"
ck "exit 0 despite a failing binding" 0 "$st"
ck "stub ran" "codex" "$(calls_of "$d")"
ck_has "one-line skip note" "note: repo guard skipped (ORCA_AGENT_SESSION_ID set" "$(cat "$d/stdout")"
ck_no "no guard mismatch output" "does not match bound repo" "$(cat "$d/stdout" "$d/stderr")"
ck "answer kept" "ok" "$( [ -s "$SB/repo/out/g35.md" ] && echo ok || echo missing )"
end_case

# 36 agy-sonnet and agy-opus: headless_cmd + --edit gate (agy-opus requires --star).
d="$(new_case 36)"; plan "$d" ok agy-sonnet; plan "$d" ok agy-opus
cmd_ason="$(KIT_HOME="$d/kit" bash -c '. "'"$LIB"'"; headless_cmd agy-sonnet /tmp/pf.txt /tmp/out.md read /dev/null')"
cmd_aop="$(KIT_HOME="$d/kit" bash -c '. "'"$LIB"'"; headless_cmd agy-opus /tmp/pf.txt /tmp/out.md edit /dev/null')"
run_d "$d" "$NOW" agy-sonnet "edit ui" --out out/c36-son.md --task C36 --role ui --edit --no-guard
st_son=$?
run_d "$d" "$NOW" agy-opus "edit non-star" --out out/c36-op1.md --task C36 --role ui --edit --no-guard
st_op_nostar=$?
run_d "$d" "$NOW" agy-opus "edit star" --out out/c36-op2.md --task C36 --role ui --edit --star --no-guard
st_op_star=$?
begin_case 36 "agy-sonnet and agy-opus headless_cmd and --edit gate"
ck_has "agy-sonnet model id" "agy --model claude-sonnet-5-5-medium" "$cmd_ason"
ck_has "agy-opus model id" "agy --model claude-opus-5-5-medium" "$cmd_aop"
ck "agy-sonnet --edit succeeds" 0 "$st_son"
ck "agy-opus --edit without --star rejected" "nonzero" "$( [ "$st_op_nostar" -ne 0 ] && echo nonzero || echo zero )"
ck "agy-opus --edit with --star succeeds" 0 "$st_op_star"
end_case

# 37 two-pool quota tracking: agy-gemini (agy-neon/agy) vs agy-claude (agy-sonnet/agy-opus).
d="$(new_case 37)"
plan "$d" "quota:usage limit resets 2099-01-01T00:00:00Z" agy-neon
plan "$d" ok agy
plan "$d" ok agy-sonnet
run_d "$d" "$NOW" agy-neon "review code" --out out/c37a.md --task C37 --role dev --fallback "agy agy-sonnet"
st_37a=$?
calls_37a="$(calls_of "$d")"
: > "$d/calls"
plan "$d" "quota:usage limit resets 2099-01-01T00:00:00Z" agy-sonnet
plan "$d" ok agy-opus
plan "$d" ok claude
run_d "$d" "$NOW" agy-sonnet "review prd" --out out/c37b.md --task C37 --role product --fallback "agy-opus claude"
st_37b=$?
calls_37b="$(calls_of "$d")"
begin_case 37 "2-pool quota: agy-neon blocks agy but not agy-sonnet; agy-sonnet blocks agy-opus"
ck "first run exit 0" 0 "$st_37a"
ck "agy-neon skipped blocked agy pool and used agy-sonnet" "agy-neon agy-sonnet" "$calls_37a"
ck "second run exit 0" 0 "$st_37b"
ck "agy-sonnet skipped blocked agy-opus pool and used claude" "agy-sonnet claude" "$calls_37b"
end_case

# 38 ★ step: agy-opus -> claude-opus -> agy-neon (PIPE-091), never drops to other non-Opus models.
d="$(new_case 38)"
plan "$d" "quota:usage limit resets 2099-01-01T00:00:00Z" agy-opus
plan "$d" ok claude-opus
run_d "$d" "$NOW" agy-opus "polish prd" --out out/c38a.md --task C38 --role product --star --fallback "claude-opus"
st_38a=$?
calls_38a="$(calls_of "$d")"
: > "$d/calls"
d2="$(new_case 3802)"
plan "$d2" "quota:usage limit resets 2099-01-01T00:00:00Z" agy-opus
plan "$d2" ok claude
run_d "$d2" "$NOW" agy-opus "polish prd" --out out/c38b.md --task C38 --role product --star --fallback "claude"
st_38b=$?
calls_38b="$(calls_of "$d2")"
d3="$(new_case 3803)"
note "$d3" "$((NOW + 99999))" agy-claude none
plan "$d3" "quota:usage limit resets 2099-01-01T00:00:00Z" claude-opus
plan "$d3" ok agy-neon
run_d "$d3" "$NOW" --tier star "polish code" --out out/c38c.md --task C38C --role dev --edit --no-guard
st_38c=$?
calls_38c="$(calls_of "$d3")"
begin_case 38 "★ step: agy-opus -> claude-opus -> agy-neon allowed; other non-Opus models still blocked"
ck "agy-opus -> claude-opus exit 0" 0 "$st_38a"
ck "agy-opus fell back to claude-opus" "agy-opus claude-opus" "$calls_38a"
ck "agy-opus -> claude (Sonnet) parks (non-zero)" "nonzero" "$( [ "$st_38b" -ne 0 ] && echo nonzero || echo zero )"
ck "non-Opus claude never ran" "agy-opus" "$calls_38b"
ck "--tier star --edit falls back to agy-neon when both Opus fail/block" 0 "$st_38c"
ck "agy-opus skipped (blocked), claude-opus -> agy-neon ran" "claude-opus agy-neon" "$calls_38c"
ck_has "logs ★ fallback below Opus tag" "★ fallback below Opus" "$(cat "$d3/stdout")"
end_case

# 39 PIPE-025: a new --task id gets its log created before the model runs (the prompt tells the worker to read it).
d="$(new_case 39)"
plan "$d" "needlog:$SB/repo/docs/logs/C39.md" glm-flash
run_d "$d" "$NOW" glm-flash "fix css" --out out/c39.md --task C39 --role ui
st_39=$?
begin_case 39 "new task id: log exists before the model runs, one header"
ck "step succeeds" 0 "$st_39"
ck "one header line" 1 "$(grep -c "^# Task log: C39$" "$SB/repo/docs/logs/C39.md")"
end_case

# 40 PIPE-028: Antigravity relative "Resets in <h><m><s>" durations parse to now + duration;
# the absolute codex form still parses through the earlier branch.
d="$(new_case 40)"
r1="$(KIT_HOME="$d/kit" DELEGATE_NOW_EPOCH=1000000000 bash -c '. "'"$LIB"'"; parse_reset_epoch "Third-party quota reached. Resets in 1h7m46s."')"
r2="$(KIT_HOME="$d/kit" DELEGATE_NOW_EPOCH=1000000000 bash -c '. "'"$LIB"'"; parse_reset_epoch "resets in 45m"')"
r3="$(KIT_HOME="$d/kit" DELEGATE_NOW_EPOCH=1000000000 bash -c '. "'"$LIB"'"; parse_reset_epoch "Resets in 2h"')"
r4="$(KIT_HOME="$d/kit" DELEGATE_NOW_EPOCH=1000000000 bash -c '. "'"$LIB"'"; parse_reset_epoch "try again at Dec 15th, 2026 2:24 PM"')"
begin_case 40 "PIPE-028: relative 'Resets in' duration -> now + duration; absolute form still works"
ck "1h7m46s -> now+4066" "1000004066" "$r1"
ck "45m -> now+2700" "1000002700" "$r2"
ck "2h -> now+7200" "1000007200" "$r3"
ck "absolute codex form still non-empty" "nonempty" "$( [ -n "$r4" ] && echo nonempty || echo empty )"
end_case

# 41 AUDIT-001-FIX: critique validates --role instead of passing it to eval.
out_41="$("$WT/global/bin/critique" "$WT/global/bin/critique" --role 'dev}$((1+1))' 2>&1)"
st_41=$?
begin_case 41 "critique rejects unknown --role without eval injection"
ck "exit non-zero" "nonzero" "$( [ "$st_41" -ne 0 ] && echo nonzero || echo zero )"
ck_has "reports unknown role" "unknown role" "$out_41"
ck_no "did not evaluate parameter/arithmetic expansion" "dev}2" "$out_41"
end_case

# 42 AUDIT-001-FIX: critique stores outs in a bash array so paths with spaces work.
d="$(new_case 42)"
mkdir -p "$d/repo with spaces/docs/logs" "$d/bin"
( cd "$d/repo with spaces" && git init -q && git config user.email t@t.test && git config user.name t && echo "# log" > docs/logs/T42.md && echo "hi" > target.md && git add -A && git commit -qm init )
cat > "$d/bin/codex" <<'EOS'
#!/usr/bin/env bash
out=""
while [ $# -gt 0 ]; do
  case "$1" in
    --output-last-message) out="$2"; shift 2 ;;
    *) shift ;;
  esac
done
printf '# Critique\n\nVERDICT: pass\n===END===\n' > "$out"
EOS
chmod +x "$d/bin/codex"
out_42="$(cd "$d/repo with spaces" && env -u ORCA_KIT_HOME -u DELEGATE_CODEX_EXEC KIT_HOME="$d/kit" PATH="$d/bin:$PATH" "$WT/global/bin/critique" target.md --role dev --only codex --task T42 2>&1)"
st_42=$?
begin_case 42 "critique handles repo paths with spaces via outs array"
ck "critique exit 0" 0 "$st_42"
ck_has "critic succeeded" "✓ codex" "$out_42"
end_case

# 43 AUDIT-001-FIX: headless_cmd escapes single quotes in pf, out, rl.
cmd_43="$(bash -c '. "'"$LIB"'"; headless_cmd codex "/tmp/p'\''1.txt" "/tmp/out'\''2.md" read "/tmp/r'\''3.log"')"
bash -n -c "$cmd_43" 2>/dev/null
st_43=$?
begin_case 43 "headless_cmd escapes single quotes in pf, out, rl"
ck "generated command is valid bash" 0 "$st_43"
ck_has "escaped pf" "/tmp/p'\\''1.txt" "$cmd_43"
ck_has "escaped out" "/tmp/out'\\''2.md" "$cmd_43"
ck_has "escaped rl" "/tmp/r'\\''3.log" "$cmd_43"
end_case

# 44 AUDIT-001-FIX: delegate dies cleanly on trailing value-taking option.
out_44="$("$DELEGATE" codex "hi" --out 2>&1)"
st_44=$?
begin_case 44 "delegate dies on trailing --out without value"
ck "exit non-zero" "nonzero" "$( [ "$st_44" -ne 0 ] && echo nonzero || echo zero )"
ck_has "requires a value message" "--out requires a value" "$out_44"
end_case

# 45 AUDIT-001-FIX: orca-kit-doctor reads $KIT_HOME/models.env instead of hardcoded $HOME path.
d="$(new_case 45)"
mkdir -p "$d/kit" "$d/home/.config/orca-kit"
: > "$d/kit/models.env"
printf 'SWARM_MAX_WORKERS=2\n' > "$d/home/.config/orca-kit/models.env"
out_45a="$(env -u OPENCODE_API_KEY -u ORCA_KIT_HOME HOME="$d/home" ORCA_CLI_COMMAND=false KIT_HOME="$d/kit" "$WT/global/bin/orca-kit-doctor" 2>&1 || true)"
printf 'SWARM_MAX_WORKERS=2\n' > "$d/kit/models.env"
out_45b="$(env -u OPENCODE_API_KEY -u ORCA_KIT_HOME HOME="$d/home" ORCA_CLI_COMMAND=false KIT_HOME="$d/kit" "$WT/global/bin/orca-kit-doctor" 2>&1 || true)"
begin_case 45 "orca-kit-doctor checks \$KIT_HOME/models.env"
ck_has "warns when KIT_HOME/models.env lacks SWARM_MAX_WORKERS" "SWARM_MAX_WORKERS unset in models.env" "$out_45a"
ck_has "reports set when KIT_HOME/models.env sets SWARM_MAX_WORKERS" "SWARM_MAX_WORKERS set" "$out_45b"
end_case

# 46 AUDIT-001-FIX: critique dies cleanly on trailing value-taking option.
out_46="$("$WT/global/bin/critique" "$WT/global/bin/critique" --role 2>&1)"
st_46=$?
begin_case 46 "critique dies on trailing --role without value"
ck "exit non-zero" "nonzero" "$( [ "$st_46" -ne 0 ] && echo nonzero || echo zero )"
ck_has "requires a value message" "--role requires a value" "$out_46"
end_case

# 47 OPENCODE-PERMS-001: headless_cmd emits OPENCODE_PERMISSION for OpenCode aliases only.
d="$(new_case 47)"
mkdir -p "$d/kit" "$d/main-repo"
cat > "$d/kit/models.env" <<'EOF'
M_DS_FLASH=opencode-go/deepseek-v4.1-flash
M_GLM_FLASH=opencode-go/glm-4.5-flash
M_GLM=opencode-go/glm-4.5
M_LUNA=opencode-go/luna-oc-1
EOF
( cd "$d/main-repo" && git init -q && git config user.email t@t.test && git config user.name t && : > f && git add f && git commit -qm init && git worktree add -q "$d/linked-wt" -b wt47 )
main_real_47="$(cd "$d/main-repo" && pwd -P)"
cmd_oc_read="$(cd "$SB/repo" && PROCESS_DIR="$WT/global/process" KIT_HOME="$d/kit" bash -c '. "'"$LIB"'"; headless_cmd ds-flash /tmp/pf.txt /tmp/out.md read /dev/null')"
cmd_oc_edit="$(cd "$SB/repo" && PROCESS_DIR="$WT/global/process" KIT_HOME="$d/kit" bash -c '. "'"$LIB"'"; headless_cmd ds-flash /tmp/pf.txt /tmp/out.md edit /dev/null')"
cmd_oc_glm="$(cd "$SB/repo" && PROCESS_DIR="$WT/global" KIT_HOME="$d/kit" bash -c '. "'"$LIB"'"; headless_cmd glm-flash /tmp/pf.txt /tmp/out.md read /dev/null')"
cmd_oc_glm2="$(cd "$SB/repo" && PROCESS_DIR="$WT/global" KIT_HOME="$d/kit" bash -c '. "'"$LIB"'"; headless_cmd glm /tmp/pf.txt /tmp/out.md read /dev/null')"
cmd_oc_luna="$(cd "$SB/repo" && PROCESS_DIR="$WT/global" KIT_HOME="$d/kit" bash -c '. "'"$LIB"'"; headless_cmd luna-oc /tmp/pf.txt /tmp/out.md read /dev/null')"
cmd_oc_wt="$(cd "$d/linked-wt" && PROCESS_DIR="$WT/global/process" KIT_HOME="$d/kit" bash -c '. "'"$LIB"'"; headless_cmd ds-flash /tmp/pf.txt /tmp/out.md read /dev/null')"
cmd_cx_47="$(cd "$SB/repo" && KIT_HOME="$d/kit" bash -c '. "'"$LIB"'"; headless_cmd codex /tmp/pf.txt /tmp/out.md read /dev/null')"
cmd_cl_47="$(cd "$SB/repo" && KIT_HOME="$d/kit" bash -c '. "'"$LIB"'"; headless_cmd claude /tmp/pf.txt /tmp/out.md read /dev/null')"
cmd_ag_47="$(cd "$SB/repo" && KIT_HOME="$d/kit" bash -c '. "'"$LIB"'"; headless_cmd agy /tmp/pf.txt /tmp/out.md read /dev/null')"
bash -n -c "$cmd_oc_read" 2>/dev/null; st_47r=$?
bash -n -c "$cmd_oc_edit" 2>/dev/null; st_47e=$?
bash_deny_47='"bash":{"git commit *":"deny","git push *":"deny","git -* commit *":"deny","git -* push *":"deny","rtk git commit *":"deny","rtk git push *":"deny","rtk git -* commit *":"deny","rtk git -* push *":"deny"}'
begin_case 47 "OPENCODE-PERMS-001: OpenCode aliases emit OPENCODE_PERMISSION; others do not"
ck "read cmd is valid bash" 0 "$st_47r"
ck "edit cmd is valid bash" 0 "$st_47e"
ck_has "ds-flash read has OPENCODE_PERMISSION" "OPENCODE_PERMISSION=" "$cmd_oc_read"
ck_has "ds-flash passes --model" "--model opencode-go/deepseek-v4.1-flash " "$cmd_oc_read"
ck_has "glm-flash passes --model" "--model opencode-go/glm-4.5-flash " "$cmd_oc_glm"
ck_has "glm passes --model" "--model opencode-go/glm-4.5 " "$cmd_oc_glm2"
ck_has "luna-oc passes --model" "--model opencode-go/luna-oc-1 " "$cmd_oc_luna"
ck_has "read allows global/*" "\"$WT/global/*\":\"allow\"" "$cmd_oc_read"
ck_has "read allows /tmp/*" "\"/tmp/*\":\"allow\"" "$cmd_oc_read"
ck_no "normal clone omits in-repo .git/*" "$SB_REAL/.git/*" "$cmd_oc_read"
ck_has "linked worktree allows main <git-common-dir>/*" "\"$main_real_47/.git/*\":\"allow\"" "$cmd_oc_wt"
ck_has "read denies edit" '"edit":"deny"' "$cmd_oc_read"
ck_has "read restricts git commit/push in bash" "$bash_deny_47" "$cmd_oc_read"
ck_no "read bash does not emit *:allow" '"bash":{"*":"allow"' "$cmd_oc_read"
ck_has "edit mode allows worktree edits and denies .. and .git" '"edit":{"*":"allow","..":"deny","../*":"deny",".git":"deny",".git/*":"deny"}' "$cmd_oc_edit"
ck_has "edit mode also restricts git commit/push in bash" "$bash_deny_47" "$cmd_oc_edit"
ck_has "glm-flash accepts PROCESS_DIR=/global" "\"$WT/global/*\":\"allow\"" "$cmd_oc_glm"
ck_has "luna-oc has OPENCODE_PERMISSION" "OPENCODE_PERMISSION=" "$cmd_oc_luna"
ck_no "codex has no OPENCODE_PERMISSION" "OPENCODE_PERMISSION=" "$cmd_cx_47"
ck_no "claude has no OPENCODE_PERMISSION" "OPENCODE_PERMISSION=" "$cmd_cl_47"
ck_no "agy has no OPENCODE_PERMISSION" "OPENCODE_PERMISSION=" "$cmd_ag_47"
end_case

# 48 OPENCODE-PERMS-001: quote/space-safe paths (valid bash + valid JSON), custom PROCESS_DIR, and non-git dir.
d="$(new_case 48)"
mkdir -p "$d/bin" "$d/kit" "$d/nongit" "$d/custom-proc"
printf 'M_DS_FLASH=opencode-go/deepseek-v4.1-flash\n' > "$d/kit/models.env"
printf 'prompt\n' > "$d/pf.txt"
printf '#!/bin/sh\nprintf "%%s\\n" "$OPENCODE_PERMISSION"\n' > "$d/bin/opencode"
chmod +x "$d/bin/opencode"
q_proc="$d/it's \"my\"\\dir/global/process"
q_tmp="$d/tmp 'q'"
mkdir -p "$q_proc" "$q_tmp"
esc_48="$(bash -c '. "'"$LIB"'"; json_esc "$1"' _ $'a\\b\tc\nd')"
cmd_48q="$(cd "$SB/repo" && PROCESS_DIR="$q_proc" TMPDIR="$q_tmp/" KIT_HOME="$d/kit" bash -c '. "'"$LIB"'"; headless_cmd ds-flash "'"$d"'/pf.txt" "'"$d"'/out48.json" read /dev/null')"
bash -n -c "$cmd_48q" 2>/dev/null; st_48n=$?
PATH="$d/bin:$PATH" bash -c "$cmd_48q"
st_48run=$?
py_48="$(python3 -c 'import json,sys; d=json.load(open(sys.argv[1])); ext=d["external_directory"]; assert ext.get(sys.argv[2])=="allow"; assert ext.get(sys.argv[3])=="allow"; assert ext.get("/tmp/*")=="allow"; assert "*" not in d["bash"]; assert d["bash"].get("git -* commit *")=="deny"; assert d["bash"].get("rtk git -* push *")=="deny"; print("ok")' "$d/out48.json" "$d/it's \"my\"\\dir/global/*" "$q_tmp/*" 2>&1 || true)"
cmd_48cp="$(cd "$SB/repo" && PROCESS_DIR="$d/custom-proc" TMPDIR="/tmp" KIT_HOME="$d/kit" bash -c '. "'"$LIB"'"; headless_cmd ds-flash /tmp/pf.txt /tmp/out.md read /dev/null')"
cmd_48ng="$(cd "$d/nongit" && GIT_CEILING_DIRECTORIES="$d" PROCESS_DIR="$WT/global/process" TMPDIR="/tmp" KIT_HOME="$d/kit" bash -c '. "'"$LIB"'"; headless_cmd ds-flash /tmp/pf.txt /tmp/out.md read /dev/null')"
st_48ng=$?
cmd_48nge="$(cd "$d/nongit" && GIT_CEILING_DIRECTORIES="$d" PROCESS_DIR="$WT/global/process" TMPDIR="/tmp" KIT_HOME="$d/kit" bash -c '. "'"$LIB"'"; headless_cmd ds-flash /tmp/pf.txt /tmp/out.md edit /dev/null')"
st_48nge=$?
nongit_real_48="$(cd "$d/nongit" && pwd -P)"
tmp_real_48="$(cd /tmp 2>/dev/null && pwd -P || true)"
begin_case 48 "OPENCODE-PERMS-001: quote/space-safe JSON + bash quoting, custom PROCESS_DIR, and non-git dir"
ck "json_esc escapes backslash, tab, newline" 'a\\b\u0009c\u000ad' "$esc_48"
ck "quoted cmd passes bash -n" 0 "$st_48n"
ck "quoted cmd executes cleanly" 0 "$st_48run"
ck_has "quoted cmd passes --model from models.env" "--model opencode-go/deepseek-v4.1-flash " "$cmd_48q"
ck "mock opencode received valid JSON with escaped paths and bash rules" "ok" "$py_48"
ck_has "custom PROCESS_DIR (non-/global) is allowed" "\"$d/custom-proc/*\":\"allow\"" "$cmd_48cp"
if [ "$tmp_real_48" = "/private/tmp" ]; then
  ck_has "/tmp resolves to /private/tmp/*" '"/private/tmp/*":"allow"' "$cmd_48cp"
fi
ck "non-git dir read exits 0" 0 "$st_48ng"
ck_has "non-git dir still allows global/*" "\"$WT/global/*\":\"allow\"" "$cmd_48ng"
ck_no "non-git dir has no .git/*" ".git/*" "$cmd_48ng"
ck "non-git dir edit exits 0" 0 "$st_48nge"
ck_has "non-git dir edit confines edits to nongit dir" "\"edit\":{\"*\":\"deny\",\"${nongit_real_48#/}/*\":\"allow\"" "$cmd_48nge"
end_case

# 49 OPENCODE-PERMS-001: symlinked non-git dir edit keeps logical+canonical paths; .git dir edit fails closed.
d="$(new_case 49)"
mkdir -p "$d/kit" "$d/real-nongit" "$d/repo49"
printf 'M_DS_FLASH=opencode-go/deepseek-v4.1-flash\n' > "$d/kit/models.env"
ln -s "$d/real-nongit" "$d/link-nongit"
( cd "$d/repo49" && git init -q && git config user.email t@t.test && git config user.name t && : > f && git add f && git commit -qm init )
link_real_49="$(cd "$d/real-nongit" && pwd -P)"
link_log_49="$(cd -L "$d/link-nongit" && pwd)"
perm_49sym="$(cd -L "$d/link-nongit" && GIT_CEILING_DIRECTORIES="$d" PROCESS_DIR="$WT/global/process" TMPDIR="/tmp" KIT_HOME="$d/kit" bash -c '. "'"$LIB"'"; opencode_perm_json edit')"
perm_49git="$(cd "$d/repo49/.git" && PROCESS_DIR="$WT/global/process" TMPDIR="/tmp" KIT_HOME="$d/kit" bash -c '. "'"$LIB"'"; opencode_perm_json edit')"
begin_case 49 "OPENCODE-PERMS-001: symlinked non-git dir and .git dir edit mode"
ck_has "symlinked non-git edit allows canonical path" "\"${link_real_49#/}/*\":\"allow\"" "$perm_49sym"
ck_has "symlinked non-git edit allows logical path" "\"${link_log_49#/}/*\":\"allow\"" "$perm_49sym"
ck_has ".git dir edit mode denies edits" '"edit":"deny"' "$perm_49git"
end_case

# 50 DEEPSEEK-002: --in paths outside the repo (file, folder, relative, symlink) are allowed in external_directory.
d="$(new_case 50)"
mkdir -p "$d/bin" "$d/kit" "$d/outside-real/sub" "$d/outside-folder"
printf 'M_DS_FLASH=opencode-go/deepseek-v4.1-flash\n' > "$d/kit/models.env"
printf 'secret-free input\n' > "$d/outside-real/sub/spec.md"
ln -s "$d/outside-real" "$d/outside-link"
ln -s "$d/outside-folder" "$d/outside-folder-link"
cat > "$d/bin/opencode" <<'EOS'
#!/bin/sh
printf '%s\n' "$OPENCODE_PERMISSION" > "$MOCK_OC_PERM_OUT"
printf '# done\n\nRead inputs.\n\n===END===\n'
EOS
chmod +x "$d/bin/opencode"
out_f_dir_real_50="$(cd -P "$d/outside-real/sub" && pwd -P)"
out_f_dir_log_50="$(cd -L "$d/outside-link/sub" && pwd)"
out_d_real_50="$(cd -P "$d/outside-folder" && pwd -P)"
rel_in_50="../c50/outside-link/sub/spec.md"
( cd "$SB/repo" &&
  env -u ORCA_KIT_HOME -u HERMES_PROFILE -u HERMES_PROFILE_NAME -u HERMES_SESSION_PROFILE -u REPO_GUARD_PROJECT \
      ORCA_AGENT_SESSION_ID=test KIT_HOME="$d/kit" PATH="$d/bin:$PATH" MOCK_OC_PERM_OUT="$d/perm50.json" \
      "$DELEGATE" ds-flash "read external" --in "$rel_in_50" --in "$d/outside-folder-link" --in "$d/outside-folder-link" --out out/c50.md --task C50 ) >"$d/stdout" 2>"$d/stderr"
st_50=$?
py_50="$(python3 -c 'import json,sys
raw=open(sys.argv[1]).read()
d=json.loads(raw)
ext=d["external_directory"]
assert ext.get(sys.argv[2]+"/*")=="allow", ("missing resolved file parent/*", sys.argv[2]+"/*", ext)
assert ext.get(sys.argv[3]+"/*")=="allow", ("missing logical file parent/*", sys.argv[3]+"/*", ext)
assert ext.get(sys.argv[4]+"/*")=="allow", ("missing dir/*", sys.argv[4]+"/*", ext)
assert ext.get(sys.argv[4]) is None, ("dir without /* should not be added", ext)
assert raw.count(sys.argv[4]+"/*")==1, ("duplicate dir/* entry", raw)
print("ok")' "$d/perm50.json" "$out_f_dir_real_50" "$out_f_dir_log_50" "$out_d_real_50" 2>&1 || true)"
begin_case 50 "DEEPSEEK-002: --in outside file and folder (relative + symlink) added to external_directory"
ck "delegate with --in exits 0" 0 "$st_50"
ck "OPENCODE_PERMISSION has file parent/* (logical+resolved), resolved dir/*, and no duplicates" "ok" "$py_50"
end_case

# 51 DEEPSEEK-002: non---in outside paths are still rejected; critique adds no external_directory entries.
d="$(new_case 51)"
mkdir -p "$d/kit" "$d/allowed-in" "$d/not-allowed-out"
printf 'M_DS_FLASH=opencode-go/deepseek-v4.1-flash\n' > "$d/kit/models.env"
printf 'x\n' > "$d/allowed-in/a.md"
printf 'y\n' > "$d/not-allowed-out/b.md"
cmd_51d="$(cd "$SB/repo" && PROCESS_DIR="$WT/global/process" TMPDIR="/tmp" KIT_HOME="$d/kit" bash -c '. "'"$LIB"'"; headless_cmd ds-flash /tmp/pf.txt /tmp/out.md read /dev/null "'"$d"'/allowed-in/a.md"')"
cmd_51c="$(cd "$SB/repo" && PROCESS_DIR="$WT/global/process" TMPDIR="/tmp" KIT_HOME="$d/kit" bash -c '. "'"$LIB"'"; headless_cmd ds-flash /tmp/pf.txt /tmp/out.md read /dev/null')"
begin_case 51 "DEEPSEEK-002: non---in outside path stays absent and critique gains no external_directory"
ck_has "allowed --in file parent/* is present" "\"$d/allowed-in/*\":\"allow\"" "$cmd_51d"
ck_no "non---in outside dir is absent" "not-allowed-out" "$cmd_51d"
ck_no "critique (no --in) omits allowed-in" "allowed-in" "$cmd_51c"
end_case

# 52 DEEPSEEK-002: edits outside the repo are still denied even with --in outside paths.
d="$(new_case 52)"
mkdir -p "$d/kit" "$d/outside-edit-check"
printf 'M_DS_FLASH=opencode-go/deepseek-v4.1-flash\n' > "$d/kit/models.env"
printf 'x\n' > "$d/outside-edit-check/f.md"
perm_52r="$(cd "$SB/repo" && PROCESS_DIR="$WT/global/process" TMPDIR="/tmp" KIT_HOME="$d/kit" bash -c '. "'"$LIB"'"; opencode_perm_json read "'"$d"'/outside-edit-check/f.md"')"
perm_52e="$(cd "$SB/repo" && PROCESS_DIR="$WT/global/process" TMPDIR="/tmp" KIT_HOME="$d/kit" bash -c '. "'"$LIB"'"; opencode_perm_json edit "'"$d"'/outside-edit-check/f.md"')"
begin_case 52 "DEEPSEEK-002: edit rules stay unchanged with --in outside paths"
ck_has "read mode still denies all edits" '"edit":"deny"' "$perm_52r"
ck_has "edit mode keeps exact repo-only edit rule" '"edit":{"*":"allow","..":"deny","../*":"deny",".git":"deny",".git/*":"deny"}' "$perm_52e"
end_case

# 53 DEEPSEEK-002: permission-rejected message in delegate and critique.
d53="$(new_case 53)"
mkdir -p "$d53/kit" "$SB/repo/docs/dev"
printf 'diff\n' > "$SB/repo/docs/dev/c53.diff"
plan "$d53" "perm:external_directory|/tmp/*" ds-flash
run_d "$d53" "$NOW" ds-flash "do step" --out out/c53.md --task C53
st_53d=$?
d53b="$(new_case 53b)"; plan "$d53b" "perm_nopath" ds-flash
run_d "$d53b" "$NOW" ds-flash "do step" --out out/c53b.md --task C53B
st_53b=$?
( cd "$SB/repo" &&
  env -u ORCA_KIT_HOME -u HERMES_PROFILE -u HERMES_PROFILE_NAME -u HERMES_SESSION_PROFILE -u REPO_GUARD_PROJECT \
      ORCA_AGENT_SESSION_ID=test KIT_HOME="$d53/kit" DELEGATE_TEST_RUN="$STUB" \
      DELEGATE_TIMEOUT=10 STUB_CALLS="$d53/calls-crit" STUB_PLAN="$d53/plan" \
      "$WT/global/bin/critique" docs/dev/c53.diff --role dev --only ds-flash --task C53C ) >"$d53/c_stdout" 2>"$d53/c_stderr"
st_53c=$?
begin_case 53 "DEEPSEEK-002: permission-rejected reports tool and path in delegate and critique"
ck "delegate exits non-zero" 1 "$st_53d"
ck_has "delegate stdout shows permission rejected: tool path" "permission rejected: external_directory /tmp/*" "$(cat "$d53/stdout")"
ck_has "delegate log Found shows permission rejected: tool path" "permission rejected: external_directory /tmp/*" "$(cat "$SB/repo/docs/logs/C53.md")"
ck "delegate no-path exits non-zero" 1 "$st_53b"
ck_has "delegate no-path reports permission rejected" "permission rejected" "$(cat "$d53b/stdout")"
ck "critique exits non-zero" 1 "$st_53c"
ck_has "critique stdout shows permission rejected: tool path" "permission rejected: external_directory /tmp/*" "$(cat "$d53/c_stdout")"
ck_has "critique log Found shows permission rejected: tool path" "permission rejected: external_directory /tmp/*" "$(cat "$SB/repo/docs/logs/C53C.md")"
end_case

# 54 DEEPSEEK-002: timeout reports 'timed out after <N>s' in delegate and critique.
d="$(new_case 54)"
mkdir -p "$d/kit" "$SB/repo/docs/dev"
printf 'diff\n' > "$SB/repo/docs/dev/c54.diff"
plan "$d" "sleep:5" ds-flash
run_d "$d" "$NOW" ds-flash "do step" --out out/c54.md --task C54 --timeout 1
st_54d=$?
( cd "$SB/repo" &&
  env -u ORCA_KIT_HOME -u HERMES_PROFILE -u HERMES_PROFILE_NAME -u HERMES_SESSION_PROFILE -u REPO_GUARD_PROJECT \
      ORCA_AGENT_SESSION_ID=test KIT_HOME="$d/kit" DELEGATE_TEST_RUN="$STUB" \
      DELEGATE_TIMEOUT=1 STUB_CALLS="$d/calls-crit" STUB_PLAN="$d/plan" \
      "$WT/global/bin/critique" docs/dev/c54.diff --role dev --only ds-flash --task C54C ) >"$d/c_stdout" 2>"$d/c_stderr"
st_54c=$?
begin_case 54 "DEEPSEEK-002: timeout reports 'timed out after <N>s' in delegate and critique"
ck "delegate timeout exits non-zero" 1 "$st_54d"
ck_has "delegate stdout shows timed out after 1s" "timed out after 1s" "$(cat "$d/stdout")"
ck_no "delegate stdout drops 'and was stopped'" "and was stopped" "$(cat "$d/stdout")"
ck_has "delegate log Found shows timed out after 1s" "timed out after 1s" "$(cat "$SB/repo/docs/logs/C54.md")"
ck "critique timeout exits non-zero" 1 "$st_54c"
ck_has "critique stdout shows timed out after 1s" "timed out after 1s" "$(cat "$d/c_stdout")"
ck_has "critique log Found shows timed out after 1s" "timed out after 1s" "$(cat "$SB/repo/docs/logs/C54C.md")"
end_case

# 55 DEEPSEEK-002: non-OpenCode alias with permission phrase + 429 is classified quota/blocked, not permission rejected; quota also wins for OpenCode aliases.
d55="$(new_case 55)"
mkdir -p "$d55/kit" "$SB/repo/docs/dev"
printf 'diff\n' > "$SB/repo/docs/dev/c55.diff"
plan "$d55" "quota:permission requested: external_directory (/tmp/*); auto-rejecting | Error: The user rejected permission to use this specific tool call. | 429 Too Many Requests" codex
plan "$d55" "ok" luna-oc
run_d "$d55" "$NOW" codex "do step" --fallback "luna-oc" --out out/c55.md --task C55
st_55d=$?
( cd "$SB/repo" &&
  env -u ORCA_KIT_HOME -u HERMES_PROFILE -u HERMES_PROFILE_NAME -u HERMES_SESSION_PROFILE -u REPO_GUARD_PROJECT \
      ORCA_AGENT_SESSION_ID=test KIT_HOME="$d55/kit" DELEGATE_TEST_RUN="$STUB" \
      DELEGATE_TIMEOUT=10 STUB_CALLS="$d55/calls-crit" STUB_PLAN="$d55/plan" \
      "$WT/global/bin/critique" docs/dev/c55.diff --role dev --only codex --task C55C ) >"$d55/c_stdout" 2>"$d55/c_stderr"
st_55c=$?
d55b="$(new_case 55b)"
plan "$d55b" "quota:permission requested: external_directory (/tmp/*); auto-rejecting | Error: The user rejected permission to use this specific tool call. | 429 Too Many Requests" ds-flash
plan "$d55b" "ok" luna-oc
run_d "$d55b" "$NOW" ds-flash "do step" --fallback "luna-oc" --out out/c55b.md --task C55B
st_55b=$?
begin_case 55 "DEEPSEEK-002: permission phrase + 429 on non-OpenCode (and OpenCode) reports quota/blocked, not permission rejected"
ck "codex delegate falls back and exits 0" 0 "$st_55d"
ck_no "codex delegate stdout omits permission rejected" "permission rejected" "$(cat "$d55/stdout")"
ck_has "codex delegate stdout shows quota blocked" "quota, blocked until" "$(cat "$d55/stdout")"
ck "codex is blocked as quota" 0 "$(block_has "$d55" codex; echo $?)"
ck "codex called once without temporary retry" "codex luna-oc" "$(calls_of "$d55")"
ck "codex critique exits non-zero" 1 "$st_55c"
ck_no "codex critique stdout omits permission rejected" "permission rejected" "$(cat "$d55/c_stdout")"
ck "ds-flash with permission phrase + 429 falls back and exits 0" 0 "$st_55b"
ck_no "ds-flash with 429 omits permission rejected" "permission rejected" "$(cat "$d55b/stdout")"
ck_has "ds-flash with 429 shows quota blocked" "quota, blocked until" "$(cat "$d55b/stdout")"
ck "ds-flash is blocked as quota" 0 "$(block_has "$d55b" ds-flash; echo $?)"
end_case

# 56 DEEPSEEK-002: refuse --in when granted folder is /, $HOME, or contains .env, suggest safe in-repo copy, and verify suggested copy is accepted.
d56a="$(new_case 56a)"
plan "$d56a" "ok" ds-flash
run_d "$d56a" "$NOW" ds-flash "read root" --in "/" --out out/c56a.md --task C56A
st_56a=$?

d56b="$(new_case 56b)"
mkdir -p "$d56b/fake-home"
printf 'hi\n' > "$d56b/fake-home/notes.md"
ln -s "$d56b/fake-home" "$d56b/home-link"
plan "$d56b" "ok" ds-flash
( cd "$SB/repo" &&
  env -u ORCA_KIT_HOME -u HERMES_PROFILE -u HERMES_PROFILE_NAME -u HERMES_SESSION_PROFILE -u REPO_GUARD_PROJECT -u ORCA_AGENT_SESSION_ID \
      HOME="$d56b/home-link" KIT_HOME="$d56b/kit" DELEGATE_TEST_RUN="$STUB" \
      DELEGATE_TIMEOUT=10 DELEGATE_NOW_EPOCH="$NOW" \
      STUB_CALLS="$d56b/calls" STUB_PLAN="$d56b/plan" \
      HERMES_HOME="$SB/isolated-hermes" \
      "$DELEGATE" ds-flash "read home" --in "$d56b/fake-home" --out out/c56b.md --task C56B ) >"$d56b/stdout" 2>"$d56b/stderr"
st_56b=$?

d56c="$(new_case 56c)"
mkdir -p "$d56c/env-dir"
printf 'SECRET_TEST_TOKEN=never_print_this\n' > "$d56c/env-dir/.env"
printf 'spec\n' > "$d56c/env-dir/spec.md"
plan "$d56c" "ok" ds-flash
run_d "$d56c" "$NOW" ds-flash "read env dir" --in "$d56c/env-dir/spec.md" --out out/c56c.md --task C56C
st_56c=$?

d56d="$(new_case 56d)"
mkdir -p "$SB/repo/.scratch/in"
cp "$d56c/env-dir/spec.md" "$SB/repo/.scratch/in/spec.md"
plan "$d56d" "ok" ds-flash
run_d "$d56d" "$NOW" ds-flash "read safe copy" --in "$SB/repo/.scratch/in/spec.md" --out out/c56d.md --task C56D
st_56d=$?
rm -rf "$SB/repo/.scratch"

begin_case 56 "DEEPSEEK-002: refuse --in for /, \$HOME, and .env folders; suggest in-repo copy and accept it"
ck "root --in exits non-zero" 1 "$st_56a"
ck "root --in never calls model" "" "$(calls_of "$d56a")"
ck_has "root refusal names / and reason root" "refusing --in /: granted folder / is root; copy the needed file to $SB_REAL/.scratch/in/<file-you-need> and pass $SB_REAL/.scratch/in/<file-you-need> instead" "$(cat "$d56a/stderr")"
ck "home --in exits non-zero" 1 "$st_56b"
ck "home --in never calls model" "" "$(calls_of "$d56b")"
ck_has "home refusal names path and reason home" "refusing --in $d56b/fake-home: granted folder " "$(cat "$d56b/stderr")"
ck_has "home refusal suggests in-repo copy" " is home; copy the needed file to $SB_REAL/.scratch/in/<file-you-need> and pass $SB_REAL/.scratch/in/<file-you-need> instead" "$(cat "$d56b/stderr")"
ck "env-dir --in exits non-zero" 1 "$st_56c"
ck "env-dir --in never calls model" "" "$(calls_of "$d56c")"
ck_has "env-dir refusal names path and reason contains .env" "refusing --in $d56c/env-dir/spec.md: granted folder " "$(cat "$d56c/stderr")"
ck_has "env-dir refusal suggests concrete in-repo copy" " is contains .env; copy the needed file to $SB_REAL/.scratch/in/spec.md and pass $SB_REAL/.scratch/in/spec.md instead" "$(cat "$d56c/stderr")"
ck_no "env-dir refusal never leaks .env contents" "never_print_this" "$(cat "$d56c/stdout" "$d56c/stderr")"
ck "suggested safe path exits 0" 0 "$st_56d"
ck "suggested safe path calls ds-flash" "ds-flash" "$(calls_of "$d56d")"
end_case

# 57 DEEPSEEK-002: guard only OpenCode aliases (including --fallback), skip in-repo paths even with root .env, and refuse $HOME ancestors.
printf 'REPO_SECRET=dont_leak\n' > "$SB/repo/.env"
printf '# repo agents\n' > "$SB/repo/AGENTS.md"

d57a="$(new_case 57a)"
plan "$d57a" "ok" claude
run_d "$d57a" "$NOW" claude "read repo file" --in "$SB/repo/AGENTS.md" --out out/c57a.md --task C57A
st_57a=$?

d57b="$(new_case 57b)"
plan "$d57b" "ok" ds-flash
run_d "$d57b" "$NOW" ds-flash "read repo file" --in "$SB/repo/AGENTS.md" --out out/c57b.md --task C57B
st_57b=$?

rm -f "$SB/repo/.env"

d57c="$(new_case 57c)"
plan "$d57c" "ok" claude
run_d "$d57c" "$NOW" claude "fallback to opencode" --fallback "ds-flash" --in "$d56c/env-dir/spec.md" --out out/c57c.md --task C57C
st_57c=$?

d57d="$(new_case 57d)"
mkdir -p "$d57d/parent/fake-home"
printf 'top\n' > "$d57d/parent/top.txt"
plan "$d57d" "ok" ds-flash
( cd "$SB/repo" &&
  env -u ORCA_KIT_HOME -u HERMES_PROFILE -u HERMES_PROFILE_NAME -u HERMES_SESSION_PROFILE -u REPO_GUARD_PROJECT -u ORCA_AGENT_SESSION_ID \
      HOME="$d57d/parent/fake-home" KIT_HOME="$d57d/kit" DELEGATE_TEST_RUN="$STUB" \
      DELEGATE_TIMEOUT=10 DELEGATE_NOW_EPOCH="$NOW" \
      STUB_CALLS="$d57d/calls" STUB_PLAN="$d57d/plan" \
      HERMES_HOME="$SB/isolated-hermes" \
      "$DELEGATE" ds-flash "read home ancestor" --in "$d57d/parent/top.txt" --out out/c57d.md --task C57D ) >"$d57d/stdout" 2>"$d57d/stderr"
st_57d=$?

begin_case 57 "DEEPSEEK-002: allow in-repo --in with root .env, scope guard to OpenCode aliases/--fallback, and refuse \$HOME ancestors"
ck "claude with in-repo --in and root .env exits 0" 0 "$st_57a"
ck "claude with in-repo --in calls claude" "claude" "$(calls_of "$d57a")"
ck "ds-flash with in-repo --in and root .env exits 0" 0 "$st_57b"
ck "ds-flash with in-repo --in calls ds-flash" "ds-flash" "$(calls_of "$d57b")"
ck "claude with --fallback ds-flash and external .env --in exits non-zero" 1 "$st_57c"
ck "claude with --fallback ds-flash never calls model on refusal" "" "$(calls_of "$d57c")"
ck "file under \$HOME ancestor exits non-zero" 1 "$st_57d"
ck "file under \$HOME ancestor never calls model" "" "$(calls_of "$d57d")"
ck_has "\$HOME ancestor refusal uses reason home and suggests safe copy" " is home; copy the needed file to $SB_REAL/.scratch/in/top.txt and pass $SB_REAL/.scratch/in/top.txt instead" "$(cat "$d57d/stderr")"
end_case

# 58 PIPE-050: every alias (OpenCode and non-OpenCode) receives external --in parent dir; read and edit modes for claude, codex, agy; no --add-dir without --in.
d58="$(new_case 58)"
mkdir -p "$d58/kit" "$d58/ext"
cat > "$d58/kit/models.env" <<'EOF'
M_DS_FLASH=opencode-go/deepseek-v4.1-flash
M_GLM_FLASH=opencode-go/glm-4.5-flash
M_GLM=opencode-go/glm-4.5
M_LUNA=opencode-go/luna-oc-1
EOF
printf 'spec\n' > "$d58/ext/spec.md"
ext_dir_58="$(cd -P "$d58/ext" && pwd -P)"
ext_first_58="$(cd -L "$d58/ext" && pwd)"  # first --add-dir is the path as given (differs from real path under a symlink)
begin_case 58 "PIPE-050: all aliases get external --in parent dir; read/edit modes and empty --in"
for al_58 in luna-oc ds-flash hy4-flash glm-flash glm; do
  cmd_58="$(cd "$SB/repo" && PROCESS_DIR="$WT/global/process" KIT_HOME="$d58/kit" bash -c '. "'"$LIB"'"; headless_cmd "'"$al_58"'" /tmp/pf.txt /tmp/out.md read /dev/null "'"$d58"'/ext/spec.md"')"
  ck_has "$al_58 OPENCODE_PERMISSION allows ext parent/*" "\"$ext_dir_58/*\":\"allow\"" "$cmd_58"
done
for al_58 in codex codex-ds codex-glm claude claude-opus agy-med agy agy-neon agy-sonnet agy-opus; do
  cmd_58="$(cd "$SB/repo" && KIT_HOME="$d58/kit" bash -c '. "'"$LIB"'"; headless_cmd "'"$al_58"'" /tmp/pf.txt /tmp/out.md read /dev/null "'"$d58"'/ext/spec.md"')"
  ck_has "$al_58 read has --add-dir" "--add-dir '$ext_dir_58'" "$cmd_58"
done
cmd_58_cl_r="$(cd "$SB/repo" && KIT_HOME="$d58/kit" bash -c '. "'"$LIB"'"; headless_cmd claude /tmp/pf.txt /tmp/out.md read /dev/null "'"$d58"'/ext/spec.md"')"
cmd_58_cl_e="$(cd "$SB/repo" && KIT_HOME="$d58/kit" bash -c '. "'"$LIB"'"; headless_cmd claude /tmp/pf.txt /tmp/out.md edit /dev/null "'"$d58"'/ext/spec.md"')"
cmd_58_cx_r="$(cd "$SB/repo" && KIT_HOME="$d58/kit" bash -c '. "'"$LIB"'"; headless_cmd codex /tmp/pf.txt /tmp/out.md read /dev/null "'"$d58"'/ext/spec.md"')"
cmd_58_cx_e="$(cd "$SB/repo" && KIT_HOME="$d58/kit" bash -c '. "'"$LIB"'"; headless_cmd codex /tmp/pf.txt /tmp/out.md edit /dev/null "'"$d58"'/ext/spec.md"')"
cmd_58_ag_r="$(cd "$SB/repo" && KIT_HOME="$d58/kit" bash -c '. "'"$LIB"'"; headless_cmd agy /tmp/pf.txt /tmp/out.md read /dev/null "'"$d58"'/ext/spec.md"')"
cmd_58_ag_e="$(cd "$SB/repo" && KIT_HOME="$d58/kit" bash -c '. "'"$LIB"'"; headless_cmd agy /tmp/pf.txt /tmp/out.md edit /dev/null "'"$d58"'/ext/spec.md"')"
ck_has "claude read uses --permission-mode plan" "--permission-mode plan" "$cmd_58_cl_r"
ck_has "claude edit uses --permission-mode acceptEdits" "--permission-mode acceptEdits" "$cmd_58_cl_e"
ck_has "claude edit has --add-dir" "--add-dir '$ext_dir_58'" "$cmd_58_cl_e"
ck_has "codex read keeps --sandbox read-only before --add-dir" "--sandbox read-only --add-dir '$ext_first_58'" "$cmd_58_cx_r"
ck_has "codex edit keeps --sandbox workspace-write before --add-dir" "--sandbox workspace-write --add-dir '$ext_first_58'" "$cmd_58_cx_e"
ck_has "agy read uses --mode plan" "--mode plan --dangerously-skip-permissions --add-dir '$ext_first_58'" "$cmd_58_ag_r"
ck_has "agy edit uses --mode accept-edits" "--mode accept-edits --dangerously-skip-permissions --add-dir '$ext_first_58'" "$cmd_58_ag_e"
for al_58 in claude codex agy; do
  cmd_58_noin="$(cd "$SB/repo" && KIT_HOME="$d58/kit" bash -c '. "'"$LIB"'"; headless_cmd "'"$al_58"'" /tmp/pf.txt /tmp/out.md read /dev/null')"
  ck_no "$al_58 without --in omits --add-dir" "--add-dir" "$cmd_58_noin"
done
end_case

# 59 PIPE-050: duplicate dirs appear once in --add-dir; quote/space paths stay valid bash.
d59="$(new_case 59)"
mkdir -p "$d59/kit" "$d59/dup" "$d59/sp 'q' dir"
printf 'a\n' > "$d59/dup/a.md"
printf 'b\n' > "$d59/dup/b.md"
printf 'q\n' > "$d59/sp 'q' dir/spec.md"
dup_dir_59="$(cd -P "$d59/dup" && pwd -P)"
ins_dup_59="$d59/dup/a.md
$d59/dup/b.md
$d59/dup/a.md"
begin_case 59 "PIPE-050: duplicate --add-dir deduplicated; quote/space paths pass bash -n"
for al_59 in claude codex agy; do
  cmd_59_dup="$(cd "$SB/repo" && KIT_HOME="$d59/kit" bash -c '. "'"$LIB"'"; headless_cmd "'"$al_59"'" /tmp/pf.txt /tmp/out.md read /dev/null "$1"' _ "$ins_dup_59")"
  cnt_59="$(printf '%s' "$cmd_59_dup" | grep -o -- "--add-dir '$dup_dir_59'" | wc -l | tr -d ' ')"
  ck "$al_59 emits duplicate dir once" "1" "$cnt_59"
  cmd_59_q="$(cd "$SB/repo" && KIT_HOME="$d59/kit" bash -c '. "'"$LIB"'"; headless_cmd "'"$al_59"'" /tmp/pf.txt /tmp/out.md read /dev/null "$1"' _ "$d59/sp 'q' dir/spec.md")"
  bash -n -c "$cmd_59_q" 2>/dev/null; st_59q=$?
  ck "$al_59 quote/space path passes bash -n" 0 "$st_59q"
  ck_has "$al_59 quote/space path has --add-dir" "--add-dir " "$cmd_59_q"
done
end_case

# 60 PIPE-050: guard_in_paths rejects / and $HOME (including symlink/logical path) for non-OpenCode alias.
d60="$(new_case 60)"
mkdir -p "$d60/fake-home"
printf 'hi\n' > "$d60/fake-home/notes.md"
ln -s "$d60/fake-home" "$d60/home-link"
g60_root_err="$(cd "$SB/repo" && HOME="$d60/home-link" bash -c '. "'"$LIB"'"; guard_in_paths "/" "claude"' 2>&1 >/dev/null)"; st_60r=$?
g60_home_err="$(cd "$SB/repo" && HOME="$d60/home-link" bash -c '. "'"$LIB"'"; guard_in_paths "'"$d60"'/fake-home" "claude"' 2>&1 >/dev/null)"; st_60h=$?
g60_link_err="$(cd "$SB/repo" && HOME="$d60/home-link" bash -c '. "'"$LIB"'"; guard_in_paths "'"$d60"'/home-link/notes.md" "claude"' 2>&1 >/dev/null)"; st_60l=$?
begin_case 60 "PIPE-050: guard_in_paths rejects / and \$HOME (including symlink) for non-OpenCode alias"
ck "guard_in_paths / for claude exits non-zero" 1 "$st_60r"
ck_has "guard_in_paths / reports root" "refusing --in /: granted folder / is root" "$g60_root_err"
ck "guard_in_paths fake-home for claude exits non-zero" 1 "$st_60h"
ck_has "guard_in_paths fake-home reports home" "is home" "$g60_home_err"
ck "guard_in_paths symlinked HOME/notes.md for claude exits non-zero" 1 "$st_60l"
ck_has "guard_in_paths symlinked HOME/notes.md reports home" "is home" "$g60_link_err"
end_case

# 61 PIPE-050: missing --in path fails before model run or task log entry.
d61="$(new_case 61)"
plan "$d61" "ok" claude
run_d "$d61" "$NOW" claude "read missing" --in "$d61/no-such-file.md" --out out/c61.md --task C61
st_61=$?
begin_case 61 "PIPE-050: missing --in path fails with clear error before model run or log entry"
ck "missing --in exits non-zero" 1 "$st_61"
ck_has "missing --in names file in stderr" "$d61/no-such-file.md" "$(cat "$d61/stderr")"
ck "missing --in never calls model" "" "$(calls_of "$d61")"
ck "missing --in writes no task log" 0 "$([ -e "$SB/repo/docs/logs/C61.md" ] && echo 1 || echo 0)"
end_case

# 62 PIPE-054: direct unit tests for parse_reset_epoch (valid + bad input) and <30m uncapped reset.
d62="$(new_case 62)"
p62_iso="$(KIT_HOME="$d62/kit" DELEGATE_NOW_EPOCH="$NOW" bash -c '. "'"$LIB"'"; parse_reset_epoch "resets 2027-01-20T09:30:00Z"')"
p62_off="$(KIT_HOME="$d62/kit" DELEGATE_NOW_EPOCH="$NOW" bash -c '. "'"$LIB"'"; parse_reset_epoch "resets 2027-01-20T09:30:00+02:00"')"
p62_pm="$(KIT_HOME="$d62/kit" DELEGATE_NOW_EPOCH="$NOW" bash -c '. "'"$LIB"'"; parse_reset_epoch "try again at Dec 15th, 2026 3:24 PM"')"
p62_low="$(KIT_HOME="$d62/kit" DELEGATE_NOW_EPOCH="$NOW" bash -c '. "'"$LIB"'"; parse_reset_epoch "try again at Dec 3rd, 2026 3:24 pm"')"
p62_short="$(KIT_HOME="$d62/kit" DELEGATE_NOW_EPOCH="$NOW" bash -c '. "'"$LIB"'"; parse_reset_epoch "Resets in 10m"')"
p62_bad="$(KIT_HOME="$d62/kit" DELEGATE_NOW_EPOCH="$NOW" bash -c '. "'"$LIB"'"; parse_reset_epoch "quota exceeded, please try again later"')"; st_62_bad=$?
p62_empty="$(KIT_HOME="$d62/kit" DELEGATE_NOW_EPOCH="$NOW" bash -c '. "'"$LIB"'"; parse_reset_epoch ""')"; st_62_empty=$?
plan "$d62" "quota:Resets in 10m" codex; plan "$d62" ok luna-oc
run_d "$d62" "$NOW" codex "do the step" --out out/c62.md --task C62 --fallback "luna-oc"
st_62_run=$?
begin_case 62 "PIPE-054: parse_reset_epoch direct unit tests (valid + bad input) and <30m reset uncapped"
ck "ISO UTC parses accurately" "$FUTURE_EPOCH" "$p62_iso"
ck "numeric offset parses accurately" "$OFFSET_EPOCH" "$p62_off"
ck "Codex PM parses accurately" "$RESET_EPOCH" "$p62_pm"
ck "Codex lowercase pm parses accurately" "$LOWER_EPOCH" "$p62_low"
ck "relative 10m parses to now+600" "$((NOW + 600))" "$p62_short"
ck "bad input returns non-zero" 1 "$st_62_bad"
ck "bad input prints nothing" "" "$p62_bad"
ck "empty input returns non-zero" 1 "$st_62_empty"
ck "empty input prints nothing" "" "$p62_empty"
ck "delegate <30m reset run exit 0" 0 "$st_62_run"
ck "delegate <30m reset stays uncapped (now+600)" "$((NOW + 600))" "$(block_epoch "$d62" codex)"
end_case

# 63 PIPE-059: --web accepts agy models (redacted guard applies), mixes with claude fallback; rejects others.
d63="$(new_case 63)"; plan "$d63" "quota:quota exceeded; resets 2027-01-20T09:30:00Z" agy-neon; plan "$d63" ok claude
run_d "$d63" "$NOW" agy-neon "desk research" --out out/c63.md --task C63 --role ux --web --redacted --fallback "claude"
st_63=$?
d63b="$(new_case 631)"
run_d "$d63b" "$NOW" agy-neon "desk research" --out out/c63b.md --task C63 --role ux --web
st_63b=$?
d63c="$(new_case 632)"
run_d "$d63c" "$NOW" ds-flash "desk research" --out out/c63c.md --task C63 --role ux --web --redacted
st_63c=$?
begin_case 63 "--web accepts agy and falls back to claude; rejects ds-flash; --redacted is a no-op"
ck "agy-neon --web exit 0" 0 "$st_63"
ck "agy-neon then claude ran" "agy-neon claude" "$(calls_of "$d63")"
ck "ux --web without --redacted runs (flag removed, PIPE-085)" 0 "$st_63b"
ck "--redacted still accepted" "agy-neon claude" "$(calls_of "$d63")"
ck "ds-flash --web rejected" 1 "$( [ "$st_63c" -ne 0 ] && echo 1 || echo 0 )"
end_case

# 64 PIPE-063/091: finish marker + short note ok; cached headless_xdg strips MCPs and interactive plugins across Orca & Hermes.
CLEAN_64="$(dirname "$LIB")/orca-kit-clean"
f64="$SB/c64.md"
printf 'answer\n===END===\nSkipped: did not check X.\n' > "$f64"; mk64a="$(perl "$CLEAN_64" "$f64" | sed -n 's/^marker=//p')"; body64a="$(cat "$f64")"
printf 'answer cut off mid\n' > "$f64"; mk64b="$(perl "$CLEAN_64" "$f64" | sed -n 's/^marker=//p')"
printf 'answer\n===END===\n%s\n' "$(printf 'x%.0s' $(seq 1 700))" > "$f64"; mk64c="$(perl "$CLEAN_64" "$f64" | sed -n 's/^marker=//p')"
mkdir -p "$SB/h64/.config/opencode/plugins"
touch "$SB/h64/.config/opencode/plugins/rtk.ts" "$SB/h64/.config/opencode/plugins/status.ts" "$SB/h64/.config/opencode/plugins/markdown-memory.ts" "$SB/h64/.config/opencode/plugins/ponytail.ts"
printf '{\n  // comment with "quote"\n  "plugin": ["ponytail@x", "status-bar", "markdown-memory", "other"], /* block */\n  "mcp": {\n    "notion": {"type":"local","enabled":true},\n    "Workers": {"type":"local","enabled":true},\n    "figma-console": {"type":"remote","enabled":true},\n    "figcraft": {"type":"local","enabled":true}\n  },\n  "url": "http://a//b",\n}\n' > "$SB/h64/.config/opencode/opencode.jsonc"
cmd64_on="$(HOME="$SB/h64" XDG_CONFIG_HOME= KIT_HOME="$SB/k64" DELEGATE_NO_PONYTAIL=1 bash -c '. "'"$LIB"'"; headless_cmd claude /tmp/pf.txt /tmp/out.md read; headless_cmd hy4-flash /tmp/pf.txt /tmp/out.md read')"
cmd64_cl_off="$(HOME="$SB/h64" XDG_CONFIG_HOME= KIT_HOME="$SB/k64" bash -c '. "'"$LIB"'"; headless_cmd claude /tmp/pf.txt /tmp/out.md read')"
cmd64_oc_dev="$(HOME="$SB/h64" XDG_CONFIG_HOME= KIT_HOME="$SB/k64" bash -c '. "'"$LIB"'"; headless_cmd hy4-flash /tmp/pf.txt /tmp/out.md read')"
HOME="$SB/h64" XDG_CONFIG_HOME= KIT_HOME="$SB/k64j" DELEGATE_NO_PONYTAIL=1 DELEGATE_FORCE_ORCA=1 bash -c '. "'"$LIB"'"; headless_xdg >/dev/null'
cfg64_np="$SB/k64j/headless-xdg/p0-n0-f0/opencode/opencode.json"
pony64_jsonc="$(cat "$cfg64_np" 2>/dev/null)"
# Cache hit test: set sentinel mtime in the future vs source so second call does not overwrite sentinel key
python3 -c 'import json,sys; p=sys.argv[1]; d=json.load(open(p)); d["_cached"]=True; json.dump(d,open(p,"w"))' "$cfg64_np"
HOME="$SB/h64" XDG_CONFIG_HOME= KIT_HOME="$SB/k64j" DELEGATE_NO_PONYTAIL=1 DELEGATE_FORCE_ORCA=1 bash -c '. "'"$LIB"'"; headless_xdg >/dev/null'
cached64_hit="$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1])).get("_cached",False))' "$cfg64_np")"
# Notion + Figma variant on Orca vs Hermes
HOME="$SB/h64" XDG_CONFIG_HOME= KIT_HOME="$SB/k64j" DELEGATE_NOTION=1 DELEGATE_FIGMA=1 DELEGATE_FORCE_ORCA=1 bash -c '. "'"$LIB"'"; headless_xdg >/dev/null'
HOME="$SB/h64" XDG_CONFIG_HOME= KIT_HOME="$SB/k64j" DELEGATE_NOTION=1 DELEGATE_FIGMA=1 DELEGATE_FORCE_HERMES=1 bash -c '. "'"$LIB"'"; headless_xdg >/dev/null'
mcp64_orca="$(python3 -c 'import json,sys; m=json.load(open(sys.argv[1]))["mcp"]; print(m["notion"]["enabled"],m["Workers"]["enabled"],m["figma-console"]["enabled"],m["figcraft"]["enabled"])' "$SB/k64j/headless-xdg/p1-n1-f1/opencode/opencode.json")"
mcp64_hermes="$(python3 -c 'import json,sys; m=json.load(open(sys.argv[1]))["mcp"]; print(m["notion"]["enabled"],m["Workers"]["enabled"],m["figma-console"]["enabled"],m["figcraft"]["enabled"])' "$SB/k64j/headless-xdg/p1-n1-f0/opencode/opencode.json")"
begin_case 64 "PIPE-063/091: marker + short note ok; cached headless_xdg strips MCPs + plugins across Orca & Hermes"
ck "marker then short note -> ok" "ok" "$mk64a"
ck "note kept, marker removed" "answer
Skipped: did not check X." "$body64a"
ck "cut-off answer -> missing" "missing" "$mk64b"
ck "long text after marker -> missing" "missing" "$mk64c"
ck_has "claude gets ponytail off" "\"ponytail@ponytail\":false" "$cmd64_on"
ck_has "opencode gets clean config home (Product/UX)" "XDG_CONFIG_HOME=" "$cmd64_on"
ck_has "opencode also gets clean config home on Dev/UI" "XDG_CONFIG_HOME=" "$cmd64_oc_dev"
ck "claude has no ponytail flag without DELEGATE_NO_PONYTAIL" "0" "$(printf '%s' "$cmd64_cl_off" | grep -c 'ponytail')"
ck "jsonc: ponytail/status/markdown-memory dropped, other + // in string kept" "other|http://a//b" "$(printf '%s' "$pony64_jsonc" | python3 -c 'import json,sys; c=json.load(sys.stdin); print("|".join(c["plugin"])+"|"+c["url"])' 2>&1)"
ck "default headless MCPs all disabled" "False False False False" "$(printf '%s' "$pony64_jsonc" | python3 -c 'import json,sys; m=json.load(sys.stdin)["mcp"]; print(m["notion"]["enabled"],m["Workers"]["enabled"],m["figma-console"]["enabled"],m["figcraft"]["enabled"])')"
ck "plugins dir keeps rtk.ts and drops status/markdown-memory/ponytail" "rtk.ts" "$(ls "$SB/k64j/headless-xdg/p0-n0-f0/opencode/plugins" | tr '\n' ' ' | sed 's/ $//')"
ck "headless_xdg reuses cached opencode.json when source mtime unchanged" "True" "$cached64_hit"
ck "Orca --notion --figma enables notion, Workers, figma-console, never figcraft" "True True True False" "$mcp64_orca"
ck "Hermes --notion --figma enables notion/Workers, keeps figma-console disabled" "True True False False" "$mcp64_hermes"
end_case

# 65 PIPE-064: a second critique on the same file is refused while one runs; stale lock is taken over.
d65="$(new_case 65)"; mkdir -p "$d65/kit" "$SB/repo/docs/ux"
printf 'draft\n' > "$SB/repo/docs/ux/c65.md"
plan "$d65" "sleep:3" hy4-flash
crit65() { ( cd "$SB/repo" &&
  env -u ORCA_KIT_HOME -u HERMES_PROFILE -u HERMES_PROFILE_NAME -u HERMES_SESSION_PROFILE -u REPO_GUARD_PROJECT \
      ORCA_AGENT_SESSION_ID=test KIT_HOME="$d65/kit" DELEGATE_TEST_RUN="$STUB" \
      DELEGATE_TIMEOUT=10 STUB_CALLS="$d65/calls" STUB_PLAN="$d65/plan" \
      "$WT/global/bin/critique" docs/ux/c65.md --role ux --only hy4-flash --task C65 ) 2>&1; }
crit65 >/dev/null & p65=$!
sleep 1; out65b="$(crit65)"; st65b=$?
wait "$p65"
calls65="$(wc -l < "$d65/calls" | tr -d ' ')"
locks65="$(ls "$d65/kit/locks" | wc -l | tr -d ' ')"
mkdir -p "$d65/kit/locks/critique-$(printf '%s' "$SB/repo/docs/ux/c65.md" | cksum | cut -d' ' -f1)"
echo 999999 > "$d65/kit/locks/critique-$(printf '%s' "$SB/repo/docs/ux/c65.md" | cksum | cut -d' ' -f1)/pid"
plan "$d65" "ok" hy4-flash; out65c="$(crit65)"
begin_case 65 "PIPE-064: no parallel critique on one file; stale lock taken over"
ck "second call exits non-zero" 1 "$st65b"
ck_has "second call says already running" "critique already running for docs/ux/c65.md" "$out65b"
ck "only the first call ran a critic" 1 "$calls65"
ck "lock released after run" 0 "$locks65"
ck_has "dead-pid lock is taken over" "▶ hy4-flash" "$out65c"
end_case

# 66 PIPE-066: --edit refuses the product-workspace main checkout; cross-repo edits there fail; review without --in warns.
d66="$(new_case 66)"; mkdir -p "$d66/kit"
PW66="$SB/pw66"; rm -rf "$PW66"; mkdir -p "$PW66/global" "$PW66/docs/logs"
cp -R "$WT/global/bin" "$PW66/global/bin"; cp -R "$WT/global/config" "$PW66/global/config" 2>/dev/null
( cd "$PW66" && git init -q -b main && git add -A && git -c user.email=t@t -c user.name=t commit -qm init )
printf '# Task log: T66\n' > "$PW66/docs/logs/T66.md"
out66a="$( cd "$PW66" && env -u ORCA_KIT_HOME KIT_HOME="$d66/kit" DELEGATE_TEST_RUN="$STUB" STUB_CALLS="$d66/calls" STUB_PLAN="$d66/plan" \
  "$PW66/global/bin/delegate" glm-flash "fix x" --out out66a.md --task T66 --edit --no-guard 2>&1 )"; st66a=$?
plan "$d66" "touch:$PW66/stray.txt" glm-flash
printf '# Task log: T66B\n' > "$SB/repo/docs/logs/T66B.md"
out66b="$( cd "$SB/repo" && env -u ORCA_KIT_HOME KIT_HOME="$d66/kit" DELEGATE_TEST_RUN="$STUB" STUB_CALLS="$d66/calls" STUB_PLAN="$d66/plan" DELEGATE_TIMEOUT=10 \
  "$PW66/global/bin/delegate" glm-flash "fix y" --out out/c66b.md --task T66B --edit --no-guard 2>&1 )"; st66b=$?
d66c="$(new_case 66c)"; run_d "$d66c" "$NOW" glm-flash "Review the change for bugs" --out out/c66c.md --task T66C
printf 'x\n' > "$SB/repo/docs/logs/in66d.txt"
out66d="$( cd "$PW66" && env -u ORCA_KIT_HOME KIT_HOME="$d66/kit" DELEGATE_TEST_RUN="$STUB" STUB_CALLS="$d66/calls" STUB_PLAN="$d66/plan" DELEGATE_TIMEOUT=10 \
  "$PW66/global/bin/delegate" glm-flash "fix z" --out docs/logs/c66d.md --task T66D --in "$SB/repo/docs/logs/in66d.txt" --edit --no-guard 2>&1 )"; st66d=$?
begin_case 66 "LEAN-ASKS-001: --edit from product-workspace main moves to a worktree or the inputs' repo; cross-repo edits caught; review without --in warns"
ck "edit from main checkout runs (in a worktree)" 0 "$st66a"
ck_has "says it made the worktree" "made the worktree" "$out66a"
ck "worktree is on the task branch" "claude/t66" "$(git -C "$SB/.wt-t66" branch --show-current 2>/dev/null)"
ck "main checkout stays on main" "main" "$(git -C "$PW66" branch --show-current)"
ck "edit with --in in another repo runs" 0 "$st66d"
ck_has "says it runs in the inputs' repo" "the --in files are in" "$out66d"
ck "summary lands in the inputs' repo" 1 "$([ -f "$SB/repo/docs/logs/c66d.md" ] && echo 1 || echo 0)"
ck "cross-repo edit of main checkout fails" 1 "$st66b"
ck_has "cross-repo edit says what happened" "changed files in the product-workspace main checkout" "$out66b"
ck_has "review without --in warns" "review step with no --in" "$(cat "$d66c/stderr")"
end_case

# 67 PIPE-071: --timeout covers the whole call incl. fallbacks; a killed delegate stops its model.
d67a="$(new_case 67a)"; plan "$d67a" "sleep:6" claude; plan "$d67a" "sleep:6" agy
t67=$(date +%s); run_d "$d67a" "$NOW" claude "slow" --out out/c67a.md --task C67A --timeout 3 --fallback "agy"; st67a=$?; e67a=$(( $(date +%s) - t67 ))
d67b="$(new_case 67b)"; plan "$d67b" "sleep:41.7" claude
run_d "$d67b" "$NOW" claude "slow" --out out/c67b.md --task C67B --timeout 60 &
bg67=$!; sleep 2; t67=$(date +%s)
# Signal only delegate (the run_d subshell itself, or its direct child), like a shell tool killing its command.
desc67() { for c in $(pgrep -P "$1"); do echo "$c"; desc67 "$c"; done; }
for p67 in $bg67 $(desc67 "$bg67"); do ps -o command= -p "$p67" | grep -q '^bash .*bin/delegate' && kill -TERM "$p67"; done
wait "$bg67" 2>/dev/null
e67b=$(( $(date +%s) - t67 )); sleep 1
left67="$(pgrep -f 'sleep 41.7' | wc -l | tr -d ' ')"
begin_case 67 "PIPE-071: whole-call time limit; killed delegate stops its model"
ck "budget used up -> exit 1" 1 "$st67a"
ck "whole call stays near --timeout (<10s)" 1 "$([ "$e67a" -lt 10 ] && echo 1 || echo 0)"
ck_has "fallback told the limit is used up" "time limit used up" "$(cat "$d67a/stdout")"
ck "killed delegate exits fast (<5s)" 1 "$([ "$e67b" -lt 5 ] && echo 1 || echo 0)"
ck "model process stopped too" 0 "$left67"
ck_has "kill is reported" "delegate was killed" "$(cat "$d67b/stderr")"
end_case

# 68 PIPE-072: a slow model leaves time for its fallback; a timeout is not retried; out of time stops at once;
#    a watch file with a finish marker ends a process that hangs on.
d68a="$(new_case 68a)"; plan "$d68a" "sleep:30" claude; plan "$d68a" "ok" agy
run_d "$d68a" "$NOW" claude "slow" --out out/c68a.md --task C68A --timeout 10 --fallback "agy"; st68a=$?
d68b="$(new_case 68b)"; plan "$d68b" "sleep:30" claude; plan "$d68b" "sleep:30" agy; plan "$d68b" "sleep:30" agy-neon
t68=$(date +%s); run_d "$d68b" "$NOW" claude "slow" --out out/c68b.md --task C68B --timeout 4 --fallback "agy agy-neon"; st68b=$?; e68b=$(( $(date +%s) - t68 ))
f68="$SB/c68.out"; rm -f "$f68"
t68=$(date +%s); ( . "$LIB"; run_limited 30 "printf 'answer\n===END===\n' > '$f68'; sleep 30" "$f68" ); st68c=$?; e68c=$(( $(date +%s) - t68 ))
f68d="$SB/c68d.out"; rm -f "$f68d"
( . "$LIB"; run_limited 3 "printf 'still writing\n' > '$f68d'; sleep 30" "$f68d" ); st68d=$?
begin_case 68 "PIPE-072: fallback keeps time; no retry after timeout; out of time stops; marker ends a hung run"
ck "slow first model, fallback succeeds" 0 "$st68a"
ck "timed-out model not retried" "claude agy" "$(calls_of "$d68a")"
ck_has "first model kept back time" "limit 5s; 10s left of 10s" "$(cat "$d68a/stdout")"
ck "out of time -> exit 1" 1 "$st68b"
ck "out of time stops near --timeout (<8s)" 1 "$([ "$e68b" -lt 8 ] && echo 1 || echo 0)"
ck "no retries, no runs with 0s left" "0 0" "$(grep -c '^retry:' "$d68b/stdout") $(grep -c 'limit 0s' "$d68b/stdout")"
ck "marker + quiet file -> exit 0" 0 "$st68c"
ck "hung process stopped soon after the marker (<10s)" 1 "$([ "$e68c" -lt 10 ] && echo 1 || echo 0)"
ck "no marker -> still times out (142)" 142 "$st68d"
end_case

# 69 PIPE-074: gem-app follows the last agy model on read steps with --in files; paced, capped, stops on warnings.
mkdir -p "$SB/gbin"; printf '#!/bin/sh\nexit 0\n' > "$SB/gbin/gemini-app"; chmod +x "$SB/gbin/gemini-app"
printf 'input\n' > "$SB/repo/in69.md"; printf 'png\n' > "$SB/repo/in69.png"
gem_run() { PATH="$SB/gbin:$PATH" GEM_APP_OFF=0 run_d "$@"; }
run_sub_d() { ORCA_KIT_PROFILE=subscriptions run_d "$@"; }
gem_sub_run() { ORCA_KIT_PROFILE=subscriptions gem_run "$@"; }
d69a="$(new_case 69a)"; plan "$d69a" "temp:overloaded" agy-neon
gem_run "$d69a" "$NOW" agy-neon "review it" --out out/c69a.md --task C69A --in in69.md --fallback "claude"; st69a=$?
calls69a="$(calls_of "$d69a")"
plan "$d69a" "temp:overloaded" agy-neon
gem_run "$d69a" "$NOW" agy-neon "review it" --out out/c69a2.md --task C69A --in in69.md --fallback "claude"; out69a2="$(cat "$d69a/stdout")"
d69b="$(new_case 69b)"; plan "$d69b" "temp:x" agy
gem_run "$d69b" "$NOW" agy "fix it" --out out/c69b.md --task C69B --in in69.md --edit --no-guard --fallback "claude"
d69c="$(new_case 69c)"; plan "$d69c" "temp:x" agy-neon
gem_run "$d69c" "$NOW" agy-neon "review it" --out out/c69c.md --task C69C --fallback "claude"
d69d="$(new_case 69d)"; plan "$d69d" "temp:x" agy-neon
gem_run "$d69d" "$NOW" agy-neon "Search the web for competitors" --out out/c69d.md --task C69D --in in69.md --fallback "claude"
d69j="$(new_case 69j)"; plan "$d69j" "temp:x" agy-neon
gem_run "$d69j" "$NOW" agy-neon "Search the web for competitors" --out out/c69j.md --task C69J --in in69.png --fallback "claude"
cmd69s="$(KIT_HOME="$SB/k69" bash -c '. "'"$LIB"'"; headless_cmd gem-app /tmp/pf.txt /tmp/out.md read /dev/null "'"$SB/repo/in69.md"'"')"
mkdir -p "$SB/repo/dir69"; printf 'x\n' > "$SB/repo/dir69/a.md"
d69k="$(new_case 69k)"; plan "$d69k" "temp:x" agy-neon
gem_run "$d69k" "$NOW" agy-neon "review it" --out out/c69k.md --task C69K --in in69.md --in dir69 --fallback "claude"
d69l="$(new_case 69l)"; plan "$d69l" "temp:x" agy-neon
gem_run "$d69l" "$NOW" agy-neon "check browser support" --out out/c69l.md --task C69L --in in69.png --fallback "claude"
head -c 17000 /dev/zero | tr '\0' 'x' > "$SB/repo/big69.md"
d69e="$(new_case 69e)"; plan "$d69e" "temp:x" agy-neon
gem_run "$d69e" "$NOW" agy-neon "Search the web for competitors" --out out/c69e.md --task C69E --in big69.md --fallback "claude"
d69m="$(new_case 69m)"; plan "$d69m" "temp:x" agy-neon
gem_run "$d69m" "$NOW" agy-neon "Search the web for competitors" --out out/c69m.md --task C69M --role ux --in in69.md --fallback "claude"
d69n="$(new_case 69n)"; plan "$d69n" "temp:x" agy-neon; plan "$d69n" "quota:usage limit reached" gem-app
gem_run "$d69n" "$NOW" agy-neon "review it" --out out/c69n.md --task C69N --in in69.md --fallback "claude"
b69n="$(block_epoch "$d69n" gem-app)"
d69o="$(new_case 69o)"; plan "$d69o" "temp:x" agy-sonnet
gem_run "$d69o" "$NOW" agy-sonnet "review it" --out out/c69o.md --task C69O --in in69.md --fallback "claude"
d69p="$(new_case 69p)"; plan "$d69p" "temp:x" agy-neon; plan "$d69p" "temp:Error: [NATIVE_TURN_ABORTED] Native response failed verification" gem-app
gem_run "$d69p" "$NOW" agy-neon "review it" --out out/c69p.md --task C69P --in in69.md --fallback "claude"
b69p="$(block_epoch "$d69p" gem-app)"
d69f="$(new_case 69f)"; plan "$d69f" "temp:x" agy-neon; plan "$d69f" "temp:Error: Not signed in to Google Gemini." gem-app
gem_run "$d69f" "$NOW" agy-neon "review it" --out out/c69f.md --task C69F --in in69.md --fallback "claude"
b69f="$(block_epoch "$d69f" gem-app)"
cmd69="$(KIT_HOME="$SB/k69" bash -c '. "'"$LIB"'"; headless_cmd gem-app /tmp/pf.txt /tmp/out.md read /dev/null "'"$SB/repo/in69.md"'
'"$SB/repo/in69.png"'"')"
d69i="$(new_case 69i)"; gem_run "$d69i" "$NOW" claude "fix" --out out/c69i.md --task C69I --in in69.md --edit --no-guard --fallback "gem-app"; st69i=$?
begin_case 69 "PIPE-074/079: gem-app after last agy; read+inputs only; no gap or cap; quota blocks to reset; warning blocks 7 days"
ck "read step: agy-neon x2 then gem-app" "agy-neon agy-neon gem-app" "$calls69a"
ck "gem-app answered" 0 "$st69a"
ck "second call right away still uses gem-app (no gap)" "agy-neon agy-neon gem-app agy-neon agy-neon gem-app" "$(calls_of "$d69a")"
ck "edit step: no gem-app" "agy agy claude" "$(calls_of "$d69b")"
ck "no --in files: no gem-app" "agy-neon agy-neon claude" "$(calls_of "$d69c")"
ck "web search step: gem-app runs" "agy-neon agy-neon gem-app" "$(calls_of "$d69d")"
ck "folder input: no gem-app" "agy-neon agy-neon claude" "$(calls_of "$d69k")"
ck "'browser' is not a web step (image still attached)" "agy-neon agy-neon gem-app" "$(calls_of "$d69l")"
ck "web step with image: gem-app runs (ask takes images)" "agy-neon agy-neon gem-app" "$(calls_of "$d69j")"
ck_has "gem-app always uses ask with files attached" "-f '$SB/repo/in69.md'" "$cmd69s"
ck_no "gem-app review command has no edit mode" "--edit" "$cmd69s"
ck_has "span citation markers stripped" "(start|end)_span" "$cmd69s"
ck "web step over 16 KB: gem-app runs (no search limit)" "agy-neon agy-neon gem-app" "$(calls_of "$d69e")"
ck "ux web step without --redacted: gem-app runs" "agy-neon agy-neon gem-app" "$(calls_of "$d69m")"
ck "Claude-only chain (agy-sonnet): no gem-app (G6)" "agy-sonnet agy-sonnet claude" "$(calls_of "$d69o")"
ck "gem-app quota: claude runs next" "agy-neon agy-neon gem-app claude" "$(calls_of "$d69n")"
ck "gem-app quota blocks past 30m (5h when unreadable)" 1 "$([ -n "$b69n" ] && [ "$b69n" -gt $(( $(date +%s) + 4 * 3600 )) ] && echo 1 || echo 0)"
ck "warning: gem-app not retried, claude runs" "agy-neon agy-neon gem-app claude" "$(calls_of "$d69f")"
ck "failed verification (reply error) is not an account warning: no 7-day block" 1 "$([ -z "$b69p" ] || [ "$b69p" -lt $(( $(date +%s) + 86400 )) ] && echo 1 || echo 0)"
ck "warning blocks ~7 days" 1 "$([ -n "$b69f" ] && [ "$b69f" -gt $(( $(date +%s) + 6 * 86400 )) ] && echo 1 || echo 0)"
ck_has "warning is reported" "account warning" "$(cat "$d69f/stderr")"
ck_has "png attached as image" "-i '$SB/repo/in69.png'" "$cmd69"
ck_has "md attached as file" "-f '$SB/repo/in69.md'" "$cmd69"
ck "no tool loop or web flags" 0 "$(printf '%s' "$cmd69" | grep -c -E -- '--tools|search')"
ck "explicit gem-app on --edit refused" 1 "$([ "$st69i" -ne 0 ] && echo 1 || echo 0)"
end_case

# 70 PIPE-075: --skill adds the skill's SKILL.md as an input and names it in the instructions; unknown skill refused.
d70="$(new_case 70)"
run_d "$d70" "$NOW" claude "review it" --out out/c70.md --task C70 --skill impeccable; st70=$?
d70b="$(new_case 70b)"
run_d "$d70b" "$NOW" claude "review it" --out out/c70b.md --task C70B --skill no-such-skill; st70b=$?
d70c="$(new_case 70c)"
run_d "$d70c" "$NOW" claude "review it" --out out/c70c.md --task C70C --skill ../skills; st70c=$?
d70d="$(new_case 70d)"
run_d "$d70d" "$NOW" claude "review it" --out out/c70d.md --task C70D --skill antislop-code; st70d=$?
head -c 50000 /dev/zero | tr '\0' 'a' > "$SB/repo/big70.md"
d70e="$(new_case 70e)"; plan "$d70e" "temp:x" agy-neon
gem_run "$d70e" "$NOW" agy-neon "Search the web for rivals" --out out/c70e.md --task C70E --in big70.md --skill antislop-ui --fallback "claude"
d70f="$(new_case 70f)"; plan "$d70f" "temp:x" agy-neon
gem_run "$d70f" "$NOW" agy-neon "review it" --out out/c70f.md --task C70F --skill impeccable --fallback "claude"
mkdir -p "$SB/g70/sk/ponytail" "$SB/g70/r/graphify-out"; touch "$SB/g70/sk/ponytail/SKILL.md" "$SB/g70/r/graphify-out/GRAPH_REPORT.md" "$SB/g70/r/a.md"
( cd "$SB/g70/r" && git init -q )
cmd70="$(cd "$SB/g70/r" && DELEGATE_SKILLS_DIR="$SB/g70/sk" KIT_HOME="$SB/k70" bash -c '. "'"$LIB"'"; headless_cmd gem-app /tmp/pf /tmp/o read /dev/null "'"$SB/g70/r/a.md"'
'"$SB/g70/sk/ponytail/SKILL.md"'"')"
cmd70n="$(cd "$SB/g70/r" && DELEGATE_NO_PONYTAIL=1 DELEGATE_SKILLS_DIR="$SB/g70/sk" KIT_HOME="$SB/k70" bash -c '. "'"$LIB"'"; headless_cmd gem-app /tmp/pf /tmp/o read /dev/null "'"$SB/g70/r/a.md"'"')"
begin_case 70 "PIPE-075: --skill input + instruction; unknown skill refused"
ck "--skill run succeeds" 0 "$st70"
ck_has "skill SKILL.md listed as read input" "skills-vendor/impeccable/SKILL.md" "$(cat "$SB/repo/docs/logs/C70.md" 2>/dev/null)"
ck "unknown skill refused" 1 "$([ "$st70b" -ne 0 ] && echo 1 || echo 0)"
ck_has "unknown skill message" "unknown skill 'no-such-skill'" "$(cat "$d70b/stdout" "$d70b/stderr" 2>/dev/null)"
ck "path-like skill name refused" 1 "$([ "$st70c" -ne 0 ] && echo 1 || echo 0)"
ck_has "review with only --skill still warns about missing --in" "review step with no --in" "$(cat "$d70d/stdout" "$d70d/stderr" 2>/dev/null)"
ck "web step with big input + skill: gem-app runs (no size limit)" "agy-neon agy-neon gem-app" "$(calls_of "$d70e")"
ck "skills alone are not inputs for gem-app" "agy-neon agy-neon claude" "$(calls_of "$d70f")"
ck "gem-app UI/Dev: ponytail attached once" 1 "$(printf '%s' "$cmd70" | grep -o 'ponytail/SKILL.md' | wc -l | tr -d ' ')"
ck_has "gem-app UI/Dev: graph report attached" "graphify-out/GRAPH_REPORT.md" "$cmd70"
ck "gem-app Product/UX: no ponytail, no graph" 0 "$(printf '%s' "$cmd70n" | grep -cE 'ponytail|GRAPH_REPORT')"
end_case

# 71 PIPE-088: --tier picks the chain; specialist tiers; --review-of drops the author's family; Big inputs refuse Cheap / short limits.
d71a="$(new_case 71a)"; plan "$d71a" "temp:x" agy
run_d "$d71a" "$NOW" --tier medium "draft it" --out out/c71a.md --task C71A; st71a=$?
d71b="$(new_case 71b)"; run_d "$d71b" "$NOW" --tier cheap-extract "extract" --out out/c71b.md --task C71B; st71b=$?
d71c="$(new_case 71c)"; run_d "$d71c" "$NOW" --tier cheap-newcode "new screen" --out out/c71c.md --task C71C --edit --no-guard; st71c=$?
d71d="$(new_case 71d)"; run_d "$d71d" "$NOW" --tier high "review" --out out/c71d.md --task C71D --review-of agy-sonnet; st71d=$?
d71e="$(new_case 71e)"; run_d "$d71e" "$NOW" --tier medium "x" --out out/c71e.md --task C71E --fallback "claude"; st71e=$?
d71f="$(new_case 71f)"; run_d "$d71f" "$NOW" --tier huge "x" --out out/c71f.md --task C71F; st71f=$?
head -c 160000 /dev/zero | tr '\0' 'a' > "$SB/repo/big71.md"
d71g="$(new_case 71g)"; run_d "$d71g" "$NOW" --tier cheap "verify" --out out/c71g.md --task C71G --in big71.md --timeout 1200; st71g=$?
d71h="$(new_case 71h)"; run_d "$d71h" "$NOW" --tier medium "verify" --out out/c71h.md --task C71H --in big71.md --timeout 600; st71h=$?
d71i="$(new_case 71i)"; run_d "$d71i" "$NOW" --tier medium "verify" --out out/c71i.md --task C71I --in big71.md --timeout 1200; st71i=$?
d71j="$(new_case 71j)"; run_d "$d71j" "$NOW" glm-flash "verify" --out out/c71j.md --task C71J --in big71.md --timeout 1200; st71j=$?
begin_case 71 "PIPE-088: --tier chains, specialist tiers, --review-of, Big-input refusal"
ck "medium: agy fails, next in chain runs" "agy agy agy-neon" "$(calls_of "$d71a")"
ck "medium exit 0" 0 "$st71a"
ck "cheap-extract leads with luna-oc" "luna-oc" "$(calls_of "$d71b")"
ck "cheap-newcode edit leads with ds-flash" "ds-flash" "$(calls_of "$d71c")"
ck "--review-of agy-sonnet drops the Claude family (agy-neon runs)" "agy-neon" "$(calls_of "$d71d")"
ck "--tier with --fallback refused" 1 "$st71e"
ck "unknown tier refused" 1 "$st71f"
ck "Big inputs + cheap tier refused, no model ran" "1 " "$st71g $(calls_of "$d71g")"
ck_has "refusal says split" "Split the step" "$(cat "$d71g/stderr")"
ck "Big inputs + short --timeout refused" 1 "$st71h"
ck "Big inputs + medium + 1200 runs" "0 agy" "$st71i $(calls_of "$d71i")"
ck "Big inputs + bare cheap alias refused" 1 "$st71j"
end_case

# 72 PIPE-089: --notion drops models that cannot read Notion; a model that reports ===FAILED=== is not retried.
printf '{"mcpServers":{"notion":{"command":"npx"}}}\n' > "$SB/agy-notion.json"; printf '{"mcpServers":{"figcraft":{}}}\n' > "$SB/agy-none.json"; printf '{"mcpServers":{"Workers":{"command":"npx","args":["-y","@notionhq/notion-mcp-server"]}}}\n' > "$SB/agy-workers.json"
d72a="$(new_case 72a)"; plan "$d72a" "temp:x" agy; plan "$d72a" "temp:x" agy-neon
AGY_MCP_CONFIG="$SB/agy-notion.json" gem_run "$d72a" "$NOW" --tier medium "read page" --out out/c72a.md --task C72A --in in69.md --notion; st72a=$?
d72b="$(new_case 72b)"
AGY_MCP_CONFIG="$SB/agy-none.json" gem_run "$d72b" "$NOW" --tier medium "read page" --out out/c72b.md --task C72B --in in69.md --notion; st72b=$?
d72c="$(new_case 72c)"
AGY_MCP_CONFIG="$SB/agy-none.json" run_d "$d72c" "$NOW" agy "read page" --out out/c72c.md --task C72C --notion; st72c=$?
d72d="$(new_case 72d)"; plan "$d72d" "failmark" agy
run_d "$d72d" "$NOW" --tier medium "read page" --out out/c72d.md --task C72D; st72d=$?
d72e="$(new_case 72e)"; plan "$d72e" "temp:x" agy; plan "$d72e" "temp:x" agy-neon
gem_run "$d72e" "$NOW" --tier medium "read page" --out out/c72e.md --task C72E --in in69.md; st72e=$?
d72f="$(new_case 72f)"; run_d "$d72f" "$NOW" --tier medium "read page" --out out/c72f.md --task C72F --notion --inline; st72f=$?
d72g="$(new_case 72g)"; plan "$d72g" "temp:x" agy; plan "$d72g" "temp:x" agy-neon
AGY_MCP_CONFIG="$SB/agy-workers.json" run_d "$d72g" "$NOW" --tier medium "read page" --out out/c72g.md --task C72G --notion; st72g=$?
begin_case 72 "PIPE-089: --notion chain, no retry after ===FAILED==="
ck "--notion, agy has Notion: agy models stay, gem-app dropped" "0 agy agy agy-neon agy-neon claude" "$st72a $(calls_of "$d72a")"
ck "--notion, agy has no Notion: only claude runs" "0 claude" "$st72b $(calls_of "$d72b")"
ck "--notion with only agy and no agy Notion: refused" "1 " "$st72c $(calls_of "$d72c")"
ck_has "refusal says attach an export" "attach a fresh export" "$(cat "$d72c/stderr")"
ck "===FAILED=== moves on without a retry" "0 agy agy-neon" "$st72d $(calls_of "$d72d")"
ck "without --notion gem-app still joins the read chain" "0 agy agy agy-neon agy-neon gem-app" "$st72e $(calls_of "$d72e")"
ck "--notion, Notion server under another name (VPS Workers): agy stays" "0 agy agy agy-neon agy-neon claude" "$st72g $(calls_of "$d72g")"
ck "--notion with --inline refused" "1 " "$st72f $(calls_of "$d72f")"
end_case

# 73 PIPE-091: suspect regex false-positive fix, perm skip (no retry), protected home subdirs, --figma Hermes refusal,
#    single-alias/swarm block_get, CHEAP_TIMEOUT, and critique cross-family fallback chain.
f73="$SB/c73.md"
printf '## Issues\nNone.\n## Confidence\nHigh; couldn'\''t inspect live runtime logs.\nVERDICT: pass\n===END===\n' > "$f73"
sus73a="$(perl "$CLEAN_64" "$f73" | sed -n 's/^suspect=//p')"
printf '## Issues\n- [BLOCKING] Bug\n## Confidence\nMedium; couldn'\''t see prod DB.\nVERDICT: fail\n===END===\n' > "$f73"
sus73b="$(perl "$CLEAN_64" "$f73" | sed -n 's/^suspect=//p')"
printf 'Fixed it.\nSkipped: couldn'\''t inspect VPS logs.\n===END===\n' > "$f73"
sus73c="$(perl "$CLEAN_64" "$f73" | sed -n 's/^suspect=//p')"
printf 'I cannot open the input file provided.\n===END===\n' > "$f73"
sus73d="$(perl "$CLEAN_64" "$f73" | sed -n 's/^suspect=//p')"

# Permission rejection skips immediately without burning a second retry on the same model
d73p="$(new_case 73p)"; plan "$d73p" "perm:external_directory|~/Documents/*" glm-flash; plan "$d73p" ok hy4-flash
run_d "$d73p" "$NOW" glm-flash "read it" --out out/c73p.md --task C73P --fallback "hy4-flash"; st73p=$?

# Protected home subdirs refused by guard_in_paths, while symlinked repo under $HOME (Hermes pattern) still allowed
d73h="$(new_case 73h)"; mkdir -p "$d73h/home/Documents" "$d73h/home/.ssh"
printf 'doc\n' > "$d73h/home/Documents/notes.md"; printf 'cfg\n' > "$d73h/home/.ssh/config"
ln -s "$SB/repo" "$d73h/home/sym-repo"
g73_doc="$(cd "$SB/repo" && HOME="$d73h/home" bash -c '. "'"$LIB"'"; guard_in_paths "'"$d73h"'/home/Documents/notes.md"' 2>&1 >/dev/null)"; st73_doc=$?
g73_ssh="$(cd "$SB/repo" && HOME="$d73h/home" bash -c '. "'"$LIB"'"; guard_in_paths "'"$d73h"'/home/.ssh/config"' 2>&1 >/dev/null)"; st73_ssh=$?
g73_sym="$(cd "$SB/repo" && HOME="$d73h/home" bash -c '. "'"$LIB"'"; guard_in_paths "'"$d73h"'/home/sym-repo/in69.md"' 2>&1 >/dev/null)"; st73_sym=$?

# --figma refused on Hermes, allowed on Orca (drops gem-app)
d73fh="$(new_case 73fh)"; DELEGATE_FORCE_HERMES=1 run_d "$d73fh" "$NOW" claude "inspect figma" --out out/c73fh.md --task C73FH --figma; st73fh=$?
d73fo="$(new_case 73fo)"; plan "$d73fo" ok agy
DELEGATE_FORCE_ORCA=1 gem_run "$d73fo" "$NOW" --tier medium "inspect figma" --out out/c73fo.md --task C73FO --in in69.md --figma; st73fo=$?

# Single-alias delegate and swarm honor model-blocks.env upfront
d73s="$(new_case 73s)"; note "$d73s" "$((NOW + 99999))" agy-claude none; plan "$d73s" ok agy-sonnet
run_d "$d73s" "$NOW" agy-sonnet "draft" --out out/c73s.md --task C73S; st73s=$?
d73sw="$(new_case 73sw)"; note "$d73sw" "$((NOW + 99999))" agy-claude none
plan "$d73sw" ok hy4-flash; plan "$d73sw" ok glm-flash; plan "$d73sw" ok agy-sonnet
cp "$WT/global/config/models.env" "$d73sw/kit/models.env"
out73sw="$( cd "$SB/repo" && env -u ORCA_KIT_HOME ORCA_AGENT_SESSION_ID=test KIT_HOME="$d73sw/kit" DELEGATE_TEST_RUN="$STUB" \
  DELEGATE_NOW_EPOCH="$NOW" STUB_CALLS="$d73sw/calls" STUB_PLAN="$d73sw/plan" \
  "$WT/global/bin/swarm" "extract" --aliases "agy-sonnet hy4-flash glm-flash" --out out/c73sw.md --task C73SW --role ux 2>&1 )"; st73sw=$?

# CHEAP_TIMEOUT caps --tier cheap when --timeout is omitted, while explicit --timeout wins
d73t1="$(new_case 73t1)"; d73t2="$(new_case 73t2)"
( cd "$SB/repo" && env -u ORCA_KIT_HOME ORCA_AGENT_SESSION_ID=test KIT_HOME="$d73t1/kit" DELEGATE_TEST_RUN="$STUB" \
  DELEGATE_TIMEOUT=600 CHEAP_TIMEOUT=300 STUB_CALLS="$d73t1/calls" STUB_PLAN="$d73t1/plan" \
  "$DELEGATE" --tier cheap "quick fix" --out out/c73t1.md --task C73T1 ) >"$d73t1/stdout" 2>"$d73t1/stderr"
( cd "$SB/repo" && env -u ORCA_KIT_HOME ORCA_AGENT_SESSION_ID=test KIT_HOME="$d73t2/kit" DELEGATE_TEST_RUN="$STUB" \
  DELEGATE_TIMEOUT=600 CHEAP_TIMEOUT=300 STUB_CALLS="$d73t2/calls" STUB_PLAN="$d73t2/plan" \
  "$DELEGATE" --tier cheap "run suite" --out out/c73t2.md --task C73T2 --timeout 900 ) >"$d73t2/stdout" 2>"$d73t2/stderr"

# Critique fallback chain: blocked/quota primary falls back cross-family, sets block note, and respects --review-of
d73c="$(new_case 73c)"; mkdir -p "$d73c/kit" "$SB/repo/docs/ux"
cp "$WT/global/config/models.env" "$d73c/kit/models.env"
printf 'draft under review\n' > "$SB/repo/docs/ux/c73c.md"
cat > "$d73c/cstub.sh" <<'EOS'
#!/usr/bin/env bash
a="$1"; out="$2"; printf '%s\n' "$a" >> "$STUB_CALLS"
m="$(cat "$STUB_PLAN/$a" 2>/dev/null || echo pass)"
case "$m" in
  quota:*) printf '%s\n' "${m#quota:}" >&2; exit 1 ;;
  *) printf '## Issues\nNone.\n## Confidence\nHigh; couldn'\''t inspect prod logs.\nVERDICT: pass\n===END===\n' > "$out" ;;
esac
EOS
chmod +x "$d73c/cstub.sh"
plan "$d73c" "quota:429 Too Many Requests; resets in 20m" hy4-flash
out73c="$( cd "$SB/repo" && env -u ORCA_KIT_HOME ORCA_AGENT_SESSION_ID=test KIT_HOME="$d73c/kit" DELEGATE_TEST_RUN="$d73c/cstub.sh" \
  DELEGATE_NOW_EPOCH="$NOW" DELEGATE_TIMEOUT=20 STUB_CALLS="$d73c/calls" STUB_PLAN="$d73c/plan" \
  "$WT/global/bin/critique" docs/ux/c73c.md --role ux --task C73C --review-of luna-oc 2>&1 )"; st73c=$?

begin_case 73 "PIPE-091: clean suspect fix, perm skip, protected home dirs, --figma Hermes gate, block_get, CHEAP_TIMEOUT, critique fallbacks"
ck "VERDICT: pass + Confidence couldn't inspect -> suspect=no" "no" "$sus73a"
ck "VERDICT: fail + Confidence couldn't see -> suspect=no" "no" "$sus73b"
ck "Skipped: couldn't inspect -> suspect=no" "no" "$sus73c"
ck "genuine cannot open input -> suspect=yes" "yes" "$sus73d"
ck "perm rejection falls back and exits 0" 0 "$st73p"
ck "perm rejection skips same-model retry (1 call each)" "glm-flash hy4-flash" "$(calls_of "$d73p")"
ck "Documents --in refused" 1 "$st73_doc"
ck_has "Documents refusal names protected home folder" "protected home folder (Documents)" "$g73_doc"
ck ".ssh --in refused" 1 "$st73_ssh"
ck "symlinked repo under \$HOME (Hermes) allowed" 0 "$st73_sym"
ck "--figma on Hermes refused before running model" "1 " "$st73fh $(calls_of "$d73fh")"
ck_has "--figma Hermes message" "Figma is unavailable on Hermes" "$(cat "$d73fh/stderr")"
ck "--figma on Orca runs" "0 agy" "$st73fo $(calls_of "$d73fo")"
ck "single-alias blocked model skipped without cold start" "1 " "$st73s $(calls_of "$d73s")"
ck "swarm skips blocked agy-sonnet and succeeds with other 2" 0 "$st73sw"
ck "swarm never launched blocked agy-sonnet" "glm-flash hy4-flash" "$(sort "$d73sw/calls" | tr '\n' ' ' | sed 's/ $//')"
ck_has "--tier cheap defaults to 300s budget (limit 150s)" "300s left of 300s" "$(cat "$d73t1/stdout")"
ck_has "--tier cheap honors explicit --timeout 900" "900s left of 900s" "$(cat "$d73t2/stdout")"
ck "critique falls back past 429 hy4-flash and exits 0" 0 "$st73c"
ck_has "critique skips luna-oc (--review-of) and falls back to agy-neon" "fallback: hy4-flash -> agy-neon" "$out73c"
ck "critique records quota block for hy4-flash" 0 "$(block_has "$d73c" hy4-flash; echo $?)"
end_case

# 75 PIPE-092: subscription profile refuses legacy aliases, accepts native tiers and explicit gem-app reviews.
d75a="$(new_case 75a)"
run_sub_d "$d75a" "$NOW" hy4-flash "legacy alias" --out out/c75a.md --task C75A; st75a=$?
d75b="$(new_case 75b)"
ORCA_KIT_PROFILE=legacy run_d "$d75b" "$NOW" hy4-flash "legacy alias" --out out/c75b.md --task C75B; st75b=$?
d75c="$(new_case 75c)"; plan "$d75c" ok codex
run_sub_d "$d75c" "$NOW" --tier cheap "subscription tier" --out out/c75c.md --task C75C; st75c=$?
d75d="$(new_case 75d)"; plan "$d75d" ok gem-app
gem_sub_run "$d75d" "$NOW" gem-app "inspect attached evidence" --out out/c75d.md --task C75D --review-of codex --in in69.md; st75d=$?
d75e="$(new_case 75e)"; plan "$d75e" ok gem-app
gem_sub_run "$d75e" "$NOW" gem-app "inspect attached evidence" --out out/c75e.md --task C75E --review-of agy-neon --in in69.md; st75e=$?
begin_case 75 "PIPE-092: subscription routing and explicit gem-app review eligibility"
ck "legacy-only alias refused in subscriptions before worker" 1 "$([ "$st75a" -ne 0 ] && [ -z "$(calls_of "$d75a")" ] && echo 1 || echo 0)"
ck_has "legacy alias refusal explains profile switch" "unavailable in the subscriptions profile" "$(cat "$d75a/stderr")"
ck "switch to legacy restores alias" "0 hy4-flash" "$st75b $(calls_of "$d75b")"
ck "subscription cheap tier uses native Codex" "0 codex" "$st75c $(calls_of "$d75c")"
ck "gem-app review of Codex runs with attached input" "0 gem-app" "$st75d $(calls_of "$d75d")"
ck "gem-app review of agy-neon refused before worker" 1 "$([ "$st75e" -ne 0 ] && [ -z "$(calls_of "$d75e")" ] && echo 1 || echo 0)"
end_case

# 74 PIPE-093: headless_xdg re-enables requested MCPs even when source has enabled:false;
#    cli_has_flag gates claude speedup flags across Orca & Hermes and invalidates same-size replacements;
#    agy* never gets --disable-slash-commands (it breaks --print and disables --mode plan).
d74="$(new_case 74)"
mkdir -p "$SB/h74/.config/opencode" "$d74/bin_new" "$d74/bin_old"
cat > "$SB/h74/.config/opencode/opencode.jsonc" <<'EOF'
{
  "mcp": {
    "notion": {"type": "local", "enabled": false},
    "Workers": {"type": "local", "enabled": false},
    "figma-console": {"type": "remote", "enabled": false},
    "figcraft": {"type": "local", "enabled": false},
    "drive": {"type": "local", "enabled": true}
  }
}
EOF
HOME="$SB/h74" XDG_CONFIG_HOME= KIT_HOME="$d74/kit" DELEGATE_NOTION=1 DELEGATE_FIGMA=1 DELEGATE_FORCE_ORCA=1 bash -c '. "'"$LIB"'"; headless_xdg >/dev/null'
HOME="$SB/h74" XDG_CONFIG_HOME= KIT_HOME="$d74/kit" DELEGATE_NOTION=1 DELEGATE_FIGMA=1 DELEGATE_FORCE_HERMES=1 bash -c '. "'"$LIB"'"; headless_xdg >/dev/null'
HOME="$SB/h74" XDG_CONFIG_HOME= KIT_HOME="$d74/kit" DELEGATE_NOTION=0 DELEGATE_FIGMA=0 DELEGATE_FORCE_ORCA=1 bash -c '. "'"$LIB"'"; headless_xdg >/dev/null'
m74_orca="$(python3 -c 'import json,sys; m=json.load(open(sys.argv[1]))["mcp"]; print(m["notion"]["enabled"],m["Workers"]["enabled"],m["figma-console"]["enabled"],m["figcraft"]["enabled"],m["drive"]["enabled"])' "$d74/kit/headless-xdg/p1-n1-f1/opencode/opencode.json")"
m74_hermes="$(python3 -c 'import json,sys; m=json.load(open(sys.argv[1]))["mcp"]; print(m["notion"]["enabled"],m["Workers"]["enabled"],m["figma-console"]["enabled"],m["figcraft"]["enabled"],m["drive"]["enabled"])' "$d74/kit/headless-xdg/p1-n1-f0/opencode/opencode.json")"
m74_off="$(python3 -c 'import json,sys; m=json.load(open(sys.argv[1]))["mcp"]; print(m["notion"]["enabled"],m["Workers"]["enabled"],m["figma-console"]["enabled"],m["figcraft"]["enabled"],m["drive"]["enabled"])' "$d74/kit/headless-xdg/p1-n0-f0/opencode/opencode.json")"

cat > "$d74/bin_new/claude" <<'EOS'
#!/bin/sh
cat <<'EOF'
Usage: claude [options] [prompt]
  --disable-slash-commands
  --no-session-persistence
  --no-chrome
  --strict-mcp-config
EOF
EOS
cat > "$d74/bin_old/claude" <<'EOS'
#!/bin/sh
cat <<'EOF'
Usage: claude [options] [prompt]
  --permission-mode
  --no-chrome-extension
EOF
EOS
chmod +x "$d74/bin_new/claude" "$d74/bin_old/claude"

# Same-size replacement with preserved mtime must invalidate cached help via inode/ctime metadata.
cat > "$d74/bin_old/cachecli" <<'EOS'
#!/bin/sh
echo 'Usage: cachecli --old-flag'
EOS
cat > "$d74/bin_new/cachecli" <<'EOS'
#!/bin/sh
echo 'Usage: cachecli --new-flag'
EOS
chmod +x "$d74/bin_old/cachecli" "$d74/bin_new/cachecli"
cp "$d74/bin_old/cachecli" "$d74/cachecli"
cache74_old="$(PATH="$d74:$PATH" KIT_HOME="$d74/kit" bash -c '. "'"$LIB"'"; cli_has_flag cachecli --old-flag && echo old')"
cp "$d74/bin_new/cachecli" "$d74/cachecli.new"
touch -r "$d74/cachecli" "$d74/cachecli.new"
mv "$d74/cachecli.new" "$d74/cachecli"
cache74_new="$(PATH="$d74:$PATH" KIT_HOME="$d74/kit" bash -c '. "'"$LIB"'"; cli_has_flag cachecli --new-flag && echo new; cli_has_flag cachecli --old-flag || echo old-absent')"

# Symlink identity stays in the cache key while target metadata tracks replacements.
ln -s "$d74/bin_old/cachecli" "$d74/cache-link"
cache74_link_old="$(PATH="$d74:$PATH" KIT_HOME="$d74/kit" bash -c '. "'"$LIB"'"; cli_has_flag cache-link --old-flag && echo old')"
cp "$d74/bin_new/cachecli" "$d74/bin_old/cachecli.new"
touch -r "$d74/bin_old/cachecli" "$d74/bin_old/cachecli.new"
mv "$d74/bin_old/cachecli.new" "$d74/bin_old/cachecli"
cache74_link_new="$(PATH="$d74:$PATH" KIT_HOME="$d74/kit" bash -c '. "'"$LIB"'"; cli_has_flag cache-link --new-flag && echo new; cli_has_flag cache-link --old-flag || echo old-absent')"

c74_off="$(PATH="$d74/bin_new:$PATH" KIT_HOME="$d74/kit" DELEGATE_FORCE_ORCA=1 DELEGATE_NOTION=0 DELEGATE_FIGMA=0 bash -c '. "'"$LIB"'"; headless_cmd claude /tmp/pf.txt /tmp/out.md read')"
c74_hermes="$(PATH="$d74/bin_new:$PATH" KIT_HOME="$d74/kit" DELEGATE_FORCE_HERMES=1 DELEGATE_NOTION=0 DELEGATE_FIGMA=1 bash -c '. "'"$LIB"'"; headless_cmd claude /tmp/pf.txt /tmp/out.md read')"
c74_not="$(PATH="$d74/bin_new:$PATH" KIT_HOME="$d74/kit" DELEGATE_FORCE_ORCA=1 DELEGATE_NOTION=1 DELEGATE_FIGMA=0 bash -c '. "'"$LIB"'"; headless_cmd claude /tmp/pf.txt /tmp/out.md read')"
c74_fig="$(PATH="$d74/bin_new:$PATH" KIT_HOME="$d74/kit" DELEGATE_FORCE_ORCA=1 DELEGATE_NOTION=0 DELEGATE_FIGMA=1 bash -c '. "'"$LIB"'"; headless_cmd claude /tmp/pf.txt /tmp/out.md read')"
c74_def="$(PATH="$d74/bin_new:$PATH" KIT_HOME="$d74/kit" env -u DELEGATE_NOTION -u DELEGATE_FIGMA DELEGATE_FORCE_ORCA=1 bash -c '. "'"$LIB"'"; headless_cmd claude /tmp/pf.txt /tmp/out.md read')"
c74_old="$(PATH="$d74/bin_old:$PATH" KIT_HOME="$d74/kit" DELEGATE_FORCE_ORCA=1 DELEGATE_NOTION=0 DELEGATE_FIGMA=0 bash -c '. "'"$LIB"'"; headless_cmd claude /tmp/pf.txt /tmp/out.md read')"

agy74="$(KIT_HOME="$d74/kit" bash -c '. "'"$LIB"'"; headless_cmd agy-neon /tmp/pf.txt /tmp/out.md read')"

# JSONC strings may contain comment markers, while comments may mention npx without configuring it.
mkdir -p "$SB/h74/.gemini/config"
cat > "$SB/h74/.config/opencode/opencode.jsonc" <<'EOF'
{
  // npx mention in comment is not a command
  "mcp": {
    "unrelated": {"command": "node", "args": ["npx", "unrelated-package"]},
    "other": {"command": "node", "args": ["--url", "https://example.test/a//b", "/* not a comment */"]},
  },
}
EOF
doctor74_false="$(env -u OPENCODE_API_KEY -u ORCA_KIT_PROFILE HOME="$SB/h74" KIT_HOME="$d74/kit" ORCA_CLI_COMMAND=false "$WT/global/bin/orca-kit-doctor" 2>&1 || true)"
cat > "$SB/h74/.config/opencode/opencode.jsonc" <<'EOF'
{
  "mcp": {
    "notion": {"command": "npx", "args": ["-y", "@notionhq/notion-mcp-server"],},
    "other": {"command": "node", "args": ["https://example.test/a/*b*/c"],},
  },
}
EOF
doctor74_npx="$(env -u OPENCODE_API_KEY -u ORCA_KIT_PROFILE HOME="$SB/h74" KIT_HOME="$d74/kit" ORCA_CLI_COMMAND=false "$WT/global/bin/orca-kit-doctor" 2>&1 || true)"
doctor74_legacy="$(env -u OPENCODE_API_KEY HOME="$SB/h74" KIT_HOME="$d74/kit" ORCA_KIT_PROFILE=legacy ORCA_CLI_COMMAND=false "$WT/global/bin/orca-kit-doctor" 2>&1 || true)"

begin_case 74 "PIPE-093: headless_xdg re-enables requested MCPs; cli_has_flag gates claude flags + refreshes on PATH swap; agy never gets --disable-slash-commands"
ck "Orca --notion --figma enables notion/Workers/figma-console from false, keeps figcraft/drive false" "True True True False False" "$m74_orca"
ck "Hermes --notion --figma enables notion/Workers from false, keeps figma-console/figcraft/drive false" "True True False False False" "$m74_hermes"
ck "Default (no --notion/--figma) keeps all MCPs false" "False False False False False" "$m74_off"
ck_has "claude (Orca, notion=0 figma=0) adds --strict-mcp-config" "--strict-mcp-config" "$c74_off"
ck_has "claude (Orca, notion=0 figma=0) adds --disable-slash-commands" "--disable-slash-commands" "$c74_off"
ck_has "claude (Orca, notion=0 figma=0) adds --no-session-persistence" "--no-session-persistence" "$c74_off"
ck_has "claude (Orca, notion=0 figma=0) adds --no-chrome" "--no-chrome" "$c74_off"
ck_has "claude (Hermes, notion=0 figma=1) adds --strict-mcp-config" "--strict-mcp-config" "$c74_hermes"
ck_no "claude (DELEGATE_NOTION=1) omits --strict-mcp-config" "--strict-mcp-config" "$c74_not"
ck_has "claude (DELEGATE_NOTION=1) still adds --disable-slash-commands" "--disable-slash-commands" "$c74_not"
ck_no "claude (Orca, DELEGATE_FIGMA=1) omits --strict-mcp-config" "--strict-mcp-config" "$c74_fig"
ck_no "claude (default unset env) omits --strict-mcp-config" "--strict-mcp-config" "$c74_def"
ck_no "older claude stub (PATH swap) omits --strict-mcp-config" "--strict-mcp-config" "$c74_old"
ck_no "older claude stub omits --disable-slash-commands" "--disable-slash-commands" "$c74_old"
ck_no "older claude stub omits --no-session-persistence" "--no-session-persistence" "$c74_old"
ck_no "older claude stub omits --no-chrome (even with --no-chrome-extension)" "--no-chrome" "$c74_old"
ck_no "agy-neon read never passes --disable-slash-commands" "--disable-slash-commands" "$agy74"
ck_has "agy-neon read keeps --mode plan --dangerously-skip-permissions --print" "--mode plan --dangerously-skip-permissions --print" "$agy74"
ck "initial cachecli help exposes old flag" old "$cache74_old"
ck "same-size cachecli replacement with preserved mtime exposes new help and drops old flag" "new
old-absent" "$cache74_new"
ck "same-target symlink cache follows executable upgrade" "old
new
old-absent" "$cache74_link_old
$cache74_link_new"
ck_no "doctor does not warn on unrelated npx or comment markers inside JSONC strings" "notion MCP runs via npx" "$doctor74_false"
ck_no "subscription doctor does not require OpenCode Go, its key, or legacy profiles" "OpenCode Go model IDs" "$doctor74_false"
ck_no "subscription doctor does not require OpenCode binary or Codex profiles" "opencode not found" "$doctor74_false"
ck_no "subscription doctor does not require legacy Codex profile files" "profile ds-flash missing" "$doctor74_false"
ck_has "legacy doctor preserves OpenCode Go checks" "OpenCode Go model IDs" "$doctor74_legacy"
ck_has "legacy doctor preserves OpenCode key check" "OPENCODE_API_KEY missing" "$doctor74_legacy"
ck_has "doctor recognizes npx in confirmed Notion command from JSONC with trailing commas" "notion MCP runs via npx" "$doctor74_npx"
end_case

say ""
say "=== results ==="
cat "$ROWS"
say ""
say "checks passed: $PASS, failed: $FAIL"
if [ "$FAIL" -eq 0 ]; then say "ALL CASES PASS"; exit 0; else say "FAILURES PRESENT"; exit 1; fi
