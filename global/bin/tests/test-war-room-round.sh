#!/usr/bin/env bash
# Offline routing and sequencing checks for war-room-round.
set -u
WT="$(cd "$(dirname "$0")/../../.." && pwd)"
SB="$(mktemp -d)"; trap 'rm -rf "$SB"' EXIT
PASS=0; FAIL=0
check() {
  if [ "$2" = "$3" ]; then PASS=$((PASS+1)); echo "ok $PASS - $1"
  else FAIL=$((FAIL+1)); echo "not ok - $1 (want '$2', got '$3')"; fi
}
contains() {
  case "$3" in *"$2"*) PASS=$((PASS+1)); echo "ok $PASS - $1";;
    *) FAIL=$((FAIL+1)); echo "not ok - $1 (missing '$2')";; esac
}

mkdir -p "$SB/bin" "$SB/fail"
cat > "$SB/bin/gemini-app" <<'EOS'
#!/usr/bin/env bash
exit 0
EOS
chmod +x "$SB/bin/gemini-app"
cat > "$SB/stub.sh" <<'EOS'
#!/usr/bin/env bash
alias_name="$1"; out="$2"
echo "$alias_name${M_CODEX:+:$M_CODEX:$M_CODEX_EFFORT}" >> "$STUB_CALLS"
[ "${DELEGATE_WEB:-0}" = 1 ] && echo "$alias_name" >> "$WEB_CALLS"
if [ "$alias_name" = muse-app ]; then
  [ "${MUSE_APP_ENABLED:-}" = 1 ] && [ "${MUSE_USAGE_SCOPE:-}" = personal ] && [ "${MUSE_NO_THIRD_PARTY_DATA:-}" = 1 ] || exit 41
  echo ok >> "$MUSE_ENV_OK"
  if mkdir "$MUSE_ACTIVE" 2>/dev/null; then
    sleep 3
    rmdir "$MUSE_ACTIVE"
  else
    echo overlap >> "$STUB_CALLS"
    exit 42
  fi
else
  case "$alias_name" in gem-app-hydrogen|codex) sleep 2 ;; esac  # long enough to overlap a Muse call
  [ ! -d "$MUSE_ACTIVE" ] || echo "$alias_name" >> "$WITH_MUSE"
fi
[ ! -f "$SB_FAIL/$alias_name" ] || { echo 'stub: forced failure' >&2; exit 1; }
if [ "$alias_name" = gem-app ] || [ "$alias_name" = codex ]; then
  printf 'Answer from %s.\n---DECISIONS---\nterm: settled\n===END===\n' "$alias_name" > "$out"
else
  printf 'Answer from %s. based on topic.md\n===END===\n' "$alias_name" > "$out"
fi
EOS
chmod +x "$SB/stub.sh"
export DELEGATE_TEST_RUN="$SB/stub.sh" STUB_CALLS="$SB/calls" SB_FAIL="$SB/fail"
export WEB_CALLS="$SB/web-calls" MUSE_ACTIVE="$SB/muse-active" MUSE_ENV_OK="$SB/muse-env-ok" WITH_MUSE="$SB/with-muse" KIT_HOME="$SB/kit" PATH="$SB/bin:$WT/global/bin:$PATH" DELEGATE_TIMEOUT=20
unset ORCA_KIT_HOME GEM_APP_OFF
R="$SB/war-room/standard"; WR="$WT/global/bin/war-room-round"

echo 'case 1: alias shares gem-app quota and family'
alias_info="$(bash -c '. "$1" >/dev/null; printf "%s %s %s %s\n" "$(pool_key gem-app-hydrogen)" "$(family gem-app-hydrogen)" "$M_GEM_APP_HYDROGEN" "$(profile_allows_alias gem-app-hydrogen && echo allowed)"' _ "$WT/global/bin/orca-kit-lib.sh")"
check 'hydrogen maps to its own pool, Gemini family, configured model, allowed profile' 'gem-app-hydrogen gemini gemini-hydrogen allowed' "$alias_info"

echo 'case 2: standard round routes Muse, hydrogen, Codex Luna, and gem-app'
out1="$("$WR" "$R" 'Personal question: free tier or trial?' 2>&1)"; rc=$?
check 'standard round exits 0' 0 "$rc"
contains 'standard reply returned' 'Answer from gem-app.' "$out1"
check 'round 1 has 3 answers, 3 critiques, 1 synthesis' 7 "$(wc -l < "$STUB_CALLS" | tr -d ' ')"
check 'Codex Luna answers and critiques at high effort' 2 "$(grep -c '^codex:gpt-6-luna:high$' "$STUB_CALLS")"
check 'synthesizer gets 3 answers and 3 critiques' 6 "$(ls "$R"/round-1/answer-[123].md "$R"/round-1/critique-of-[123].md | wc -l | tr -d ' ')"
check 'Muse called twice, once as answerer and once as critic' 2 "$(grep -c '^muse-app$' "$STUB_CALLS")"
check 'hydrogen called twice' 2 "$(grep -c '^gem-app-hydrogen$' "$STUB_CALLS")"
check 'gem-app synthesizes' 1 "$(grep -c '^gem-app$' "$STUB_CALLS")"
check 'Muse never overlaps another Muse call' 0 "$(grep -c '^overlap$' "$STUB_CALLS" || true)"
check 'other debaters run while Muse runs' yes "$([ -s "$WITH_MUSE" ] && echo yes || echo no)"
check 'no plain Codex, Claude, or AGY quota used' 0 "$(grep -Ec '^(codex|claude|claude-opus|agy|agy-neon)$' "$STUB_CALLS" || true)"
check 'Muse opt-in flags reached both calls' 2 "$(wc -l < "$MUSE_ENV_OK" | tr -d ' ')"
check 'debaters search the web (Muse too); critics and synthesizer do not' 'codex gem-app-hydrogen muse-app' "$(sort "$WEB_CALLS" | tr '\n' ' ' | sed 's/ $//')"

echo 'case 3: gem-app synthesis fallback is codex-luna'
: > "$STUB_CALLS"; touch "$SB/fail/gem-app"
out2="$("$WR" "$R" 'Another personal question' --synth gem-app 2>&1)"; rc=$?
check 'synthesis failure exits 3' 3 "$rc"
contains 'failure names configured fallback' 'Fallback: codex-luna' "$out2"
check 'failed gem-app gets one retry' 2 "$(grep -c '^gem-app$' "$STUB_CALLS")"
rm "$SB/fail/gem-app"

echo 'case 4: deep mode routes Claude Opus, AGY Neon, and Codex Luna'
: > "$STUB_CALLS"; RD="$SB/war-room/deep"
out3="$("$WR" "$RD" 'High-stakes scenario' --deep 2>&1)"; rc=$?
check 'deep round exits 0' 0 "$rc"
check 'deep Claude Opus answers and critiques' 2 "$(grep -c '^claude-opus$' "$STUB_CALLS")"
check 'deep AGY Neon answers and critiques' 2 "$(grep -c '^agy-neon$' "$STUB_CALLS")"
check 'deep Codex Luna synthesizes' 1 "$(grep -c '^codex:gpt-6-luna:high$' "$STUB_CALLS")"
check 'deep mode does not call Muse, gem-app or Codex Terra' 0 "$(grep -Ec '^(muse-app|gem-app|gem-app-hydrogen|codex)$' "$STUB_CALLS" || true)"
check 'deep round has 2 answers, 2 critiques, 1 synthesis' 5 "$(wc -l < "$STUB_CALLS" | tr -d ' ')"
touch "$SB/fail/codex"
out3b="$("$WR" "$SB/war-room/deep2" 'High-stakes scenario' --deep 2>&1)"; rc=$?
check 'deep Codex Luna failure exits 3' 3 "$rc"
contains 'deep Codex Luna falls back to Claude Opus' 'Fallback: claude-opus' "$out3b"
rm "$SB/fail/codex"

echo 'case 5: any failed debater is dropped and the debate goes on with the other two'
: > "$STUB_CALLS"; touch "$SB/fail/muse-app"; MR="$SB/war-room/muse-failure"
out4="$("$WR" "$MR" 'Personal question' 2>&1)"; rc=$?
check 'Muse failure: round still exits 0' 0 "$rc"
check 'Muse called once, never retried, not asked to critique after failing' 1 "$(grep -c '^muse-app$' "$STUB_CALLS")"
contains 'bot is told Muse was skipped' 'muse-app failed on answer-a.md' "$out4"
check 'two answers and two critiques reach the synthesizer' 4 "$(ls "$MR"/round-1/answer-[123].md "$MR"/round-1/critique-of-[123].md 2>/dev/null | wc -l | tr -d ' ')"
check 'round has a reply' 1 "$([ -s "$MR/round-1/reply.md" ] && echo 1 || echo 0)"
check 'skip recorded in state.json' 1 "$(python3 -c 'import json,sys; print(len(json.load(open(sys.argv[1]))["skipped"]["1"]))' "$MR/state.json")"
rm "$SB/fail/muse-app"
: > "$STUB_CALLS"; touch "$SB/fail/codex"; CR="$SB/war-room/codex-failure"
out5="$("$WR" "$CR" 'Personal question' 2>&1)"; rc=$?
check 'Codex Luna failure: round still exits 0' 0 "$rc"
check 'failed Codex Luna gets its one retry, then is dropped' 2 "$(grep -c '^codex:gpt-6-luna:high$' "$STUB_CALLS")"
contains 'bot is told Codex Luna was skipped' 'codex-luna failed on answer-c.md' "$out5"
touch "$SB/fail/muse-app"; NR="$SB/war-room/two-failures"
out6="$("$WR" "$NR" 'Personal question' 2>&1)"; rc=$?
check 'only one debater left: exits 3' 3 "$rc"
contains 'says too few debaters answered' 'only 1 of 3 debaters answered' "$out6"
rm "$SB/fail/codex" "$SB/fail/muse-app"

echo 'case 6: subscriptions codex route takes the Luna model and an allowlisted effort'
LIB="$WT/global/bin/orca-kit-lib.sh"
cmd="$(env -u ORCA_KIT_PROFILE MODEL_PROFILE=subscriptions M_CODEX=gpt-6-luna M_CODEX_EFFORT=high DELEGATE_CODEX_EXEC='codex exec' bash -c '. "$1"; headless_cmd codex /tmp/pf.txt /tmp/out.md read' _ "$LIB")"
contains 'model override reaches codex' "-c model='gpt-6-luna'" "$cmd"
contains 'effort reaches codex' "-c model_reasoning_effort='high'" "$cmd"
cmd="$(env -u ORCA_KIT_PROFILE MODEL_PROFILE=subscriptions M_CODEX_EFFORT="high' x" DELEGATE_CODEX_EXEC='codex exec' bash -c '. "$1"; headless_cmd codex /tmp/pf.txt /tmp/out.md read' _ "$LIB")"
check 'unknown effort is dropped' 0 "$(printf '%s' "$cmd" | grep -c model_reasoning_effort || true)"
cmd="$(env -u ORCA_KIT_PROFILE -u M_CODEX MODEL_PROFILE=subscriptions DELEGATE_CODEX_EXEC='codex exec' bash -c '. "$1"; headless_cmd codex /tmp/pf.txt /tmp/out.md read' _ "$LIB")"
contains 'default codex model unchanged' "-c model='gpt-6.1-terra'" "$cmd"

echo 'case 7: a heading cut at 80 bytes never splits a UTF-8 character'
printf 'Based on the supplied topic, a fair comparison must account for each president\xe2\x80\x99s time.\n===END===\n' > "$SB/utf8.md"
check 'cleaner heading is valid UTF-8' ok "$("$WT/global/bin/orca-kit-clean" "$SB/utf8.md" | python3 -c 'import sys; sys.stdin.buffer.read().decode("utf-8"); print("ok")' 2>&1)"
contains 'debaters are told to use their own knowledge' 'never refuse for lack of supplied evidence' "$(cat "$WT/global/bin/war-room-round")"

echo 'case 8: flags before run_dir work (no argument-order trap)'
: > "$STUB_CALLS"
out8="$("$WR" --deep "$SB/war-room/flag-first" 'High-stakes scenario' 2>&1)"; rc=$?
check 'flags before run_dir exits 0' 0 "$rc"
check 'flag-first deep round runs 2 answers, 2 critiques, 1 synthesis' 5 "$(wc -l < "$STUB_CALLS" | tr -d ' ')"

echo 'case 9: deep-mode debater failure falls back to unused deep alias instead of aborting'
: > "$STUB_CALLS"; touch "$SB/fail/claude-opus"
out9="$("$WR" --deep "$SB/war-room/deep-fb" 'High-stakes scenario' 2>&1)"; rc=$?
check 'deep debater fallback exits 0' 0 "$rc"
contains 'bot is told agy-opus took over for claude-opus' 'used fallback agy-opus instead' "$out9"
check 'agy-opus ran for answer and critique' 2 "$(grep -c '^agy-opus$' "$STUB_CALLS")"
check 'no gem-app or muse-app ran in deep fallback' 0 "$(grep -Ec '^(muse-app|gem-app|gem-app-hydrogen)$' "$STUB_CALLS" || true)"
rm "$SB/fail/claude-opus"

echo 'case 10: --synth <fallback> resumes from saved answers/critiques without re-running debaters'
: > "$STUB_CALLS"; touch "$SB/fail/gem-app"; RES="$SB/war-room/resume-synth"
out10a="$("$WR" "$RES" 'Personal question to resume' 2>&1)"; rc=$?
check 'initial synthesis failure exits 3' 3 "$rc"
: > "$STUB_CALLS"; rm "$SB/fail/gem-app"
out10b="$("$WR" "$RES" 'Personal question to resume' --synth gem-app-hydrogen 2>&1)"; rc=$?
check 'resumed synthesis exits 0' 0 "$rc"
check 'resumed synthesis runs only the synthesizer (1 call, no debaters)' 1 "$(wc -l < "$STUB_CALLS" | tr -d ' ')"
check 'resumed synthesis ran gem-app-hydrogen' 1 "$(grep -c '^gem-app-hydrogen$' "$STUB_CALLS")"

echo 'case 11: critique failure does not fall back to an active debater, and fallback_asked_at is recorded'
check 'synth failure records fallback_asked_at then clears it on resume' 'no' "$(python3 -c 'import json,sys; print("yes" if "fallback_asked_at" in json.load(open(sys.argv[1])) else "no")' "$RES/state.json")"
: > "$STUB_CALLS"; touch "$SB/fail/gem-app"; FA="$SB/war-room/fb-asked"
"$WR" "$FA" 'Check fallback_asked_at timestamp' >/dev/null 2>&1 || true
check 'fallback_asked_at recorded in state.json on synth failure' 'yes' "$(python3 -c 'import json,sys; print("yes" if isinstance(json.load(open(sys.argv[1])).get("fallback_asked_at"), int) else "no")' "$FA/state.json")"
rm "$SB/fail/gem-app"

echo 'case 12: strip masks muse unless named in topic, and preserves topic model terms'
strip_out="$(python3 -c '
import importlib.util, importlib.machinery, pathlib, sys
p = pathlib.Path(sys.argv[1])
loader = importlib.machinery.SourceFileLoader("wr", str(p))
spec = importlib.util.spec_from_loader("wr", loader)
m = importlib.util.module_from_spec(spec); loader.exec_module(m)
print(m.strip("Muse and Claude agree"))
print(m.strip("Muse and Claude agree", keep={"claude"}))
' "$WR")"
check 'strip masks muse and claude by default' '[model] and [model] agree' "$(printf '%s\n' "$strip_out" | sed -n '1p')"
check 'strip keeps model words present in topic' '[model] and Claude agree' "$(printf '%s\n' "$strip_out" | sed -n '2p')"

echo 'case 13: resume respects mode switch and resumes interrupted round-1 critiques'
: > "$STUB_CALLS"; SW="$SB/war-room/mode-switch"
touch "$SB/fail/gem-app"
"$WR" "$SW" 'Topic that switches to deep' >/dev/null 2>&1 || true
rm "$SB/fail/gem-app"
: > "$STUB_CALLS"
out13a="$("$WR" --deep "$SW" 'Topic that switches to deep' 2>&1)"; rc=$?
check 'normal->deep switch exits 0' 0 "$rc"
check 'normal->deep switch re-runs deep debaters (5 calls, no normal reuse)' 5 "$(wc -l < "$STUB_CALLS" | tr -d ' ')"
check 'normal->deep switch clears stale answer-3.md' 0 "$([ -e "$SW/round-1/answer-3.md" ] && echo 1 || echo 0)"
# Interrupted critiques: simulate round-1 stopped right after answers (critiques_done=false, no critique files)
: > "$STUB_CALLS"; IC="$SB/war-room/interrupted-crit"
touch "$SB/fail/gem-app"
"$WR" "$IC" 'Interrupted critiques topic' >/dev/null 2>&1 || true
rm -f "$SB/fail/gem-app" "$IC"/round-1/critique-of-*.md
python3 -c 'import json,sys; p=sys.argv[1]; s=json.load(open(p)); s["round_meta"]["1"]["critiques_done"]=False; json.dump(s,open(p,"w"))' "$IC/state.json"
: > "$STUB_CALLS"
out13b="$("$WR" "$IC" 'Interrupted critiques topic' 2>&1)"; rc=$?
check 'interrupted critiques resume exits 0' 0 "$rc"
check 'interrupted critiques re-runs only critiques + synth (4 calls, not 7)' 4 "$(wc -l < "$STUB_CALLS" | tr -d ' ')"
check 'resumed round has all 3 critiques' 3 "$(ls "$IC"/round-1/critique-of-[123].md | wc -l | tr -d ' ')"

echo 'case 14: concurrent run on same run_dir fails fast with exit 2 without wiping files'
LK="$SB/war-room/locked-run"
mkdir -p "$LK/round-1"
printf 'existing answer\n' > "$LK/round-1/answer-1.md"
python3 -c '
import fcntl, sys, time
f = open(sys.argv[1], "w")
fcntl.flock(f.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
time.sleep(5)
' "$LK/.lock" &
LOCK_PID=$!
sleep 0.2
out14="$("$WR" "$LK" 'Different topic while locked' 2>&1)"; rc=$?
kill "$LOCK_PID" 2>/dev/null || true
wait "$LOCK_PID" 2>/dev/null || true
check 'locked run_dir exits 2' 2 "$rc"
check 'locked run_dir mentions already running' 1 "$(printf '%s' "$out14" | grep -c 'already running')"
check 'locked run_dir preserves existing answer-1.md' 'existing answer' "$(cat "$LK/round-1/answer-1.md")"

echo 'case 15: DELEGATE_INLINED=1 keeps gem-app on 1-shot ask instead of gem-app-worker'
hc_inlined="$(bash -c '. "'"$WT/global/bin/orca-kit-lib.sh"'"; DELEGATE_GEM_TOOLS=1 DELEGATE_WEB=0 DELEGATE_INLINED=1 headless_cmd gem-app /tmp/p.txt /tmp/o.txt read /dev/null ""')"
hc_repo_read="$(bash -c '. "'"$WT/global/bin/orca-kit-lib.sh"'"; DELEGATE_GEM_TOOLS=1 DELEGATE_WEB=0 DELEGATE_INLINED=0 headless_cmd gem-app /tmp/p.txt /tmp/o.txt read /dev/null ""')"
check 'inlined gem-app uses 1-shot gemini-app ask' 1 "$(printf '%s' "$hc_inlined" | grep -c 'gemini-app ask')"
check 'inlined gem-app does not launch gem-app-worker' 0 "$(printf '%s' "$hc_inlined" | grep -c 'gem-app-worker/run.mjs')"
check 'non-inlined repo-read gem-app still uses gem-app-worker' 1 "$(printf '%s' "$hc_repo_read" | grep -c 'gem-app-worker/run.mjs')"

echo "checks passed: $PASS, failed: $FAIL"
[ "$FAIL" -eq 0 ] && echo 'ALL CASES PASS' || { echo 'FAILURES PRESENT'; exit 1; }
