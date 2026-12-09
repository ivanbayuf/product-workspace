#!/usr/bin/env bash
# Offline test for war-room-round: stub models via DELEGATE_TEST_RUN, no network.
set -u
export ORCA_KIT_PROFILE=legacy  # existing war-room fixtures exercise legacy aliases
WT="$(cd "$(dirname "$0")/../../.." && pwd)"
SB="$(mktemp -d)"; trap 'rm -rf "$SB"' EXIT
PASS=0; FAIL=0
ck() { if [ "$2" = "$3" ]; then PASS=$((PASS+1)); echo "  ok   $1"; else FAIL=$((FAIL+1)); echo "  FAIL $1 (want '$2' got '$3')"; fi; }
has() { case "$3" in *"$2"*) PASS=$((PASS+1)); echo "  ok   $1";; *) FAIL=$((FAIL+1)); echo "  FAIL $1 (missing '$2')";; esac; }

cat > "$SB/stub.sh" <<'EOS'
#!/usr/bin/env bash
alias_name="$1"; out="$2"; echo "$alias_name" >> "$STUB_CALLS"
[ -f "$SB_FAIL/$alias_name" ] && { echo "stub: forced failure" >&2; exit 1; }
case "$alias_name" in
  luna-oc|hy4-flash) printf 'We think X. **Key point.** Do you mean Y?\n---DECISIONS---\nterm: recurred/middle/did-not-recur/unknown\n===END===\n' > "$out" ;;
  *) printf 'Answer from %s (claude sonnet). based on topic.md\n===END===\n' "$alias_name" > "$out" ;;
esac
EOS
chmod +x "$SB/stub.sh"
export GEM_APP_OFF=1 DELEGATE_TEST_RUN="$SB/stub.sh" STUB_CALLS="$SB/calls" SB_FAIL="$SB/fail" KIT_HOME="$SB/kit" PATH="$WT/global/bin:$PATH" DELEGATE_TIMEOUT=20
unset ORCA_KIT_HOME
mkdir -p "$SB/fail"
R="$SB/war-room/t1"; WR="$WT/global/bin/war-room-round"

echo "case 1: round 1 (topic)"
out1="$("$WR" "$R" "Free tier or trial?" 2>&1)"; st=$?
ck "round 1 exits 0" 0 "$st"
has "prints the reply" "We think X." "$out1"
ck "decisions marker not in reply" 0 "$(printf '%s' "$out1" | grep -c DECISIONS)"
has "decisions.md updated" "recurred/middle" "$(cat "$R/decisions.md")"
ck "round 1: 2 answers + 2 critiques + 1 synthesis" 5 "$(wc -l < "$SB/calls" | tr -d ' ')"
ck "model names stripped from relabeled answers" 0 "$(cat "$R"/round-1/answer-[12].md | grep -ciE 'claude|sonnet')"
ck "logs stay in run_dir" 1 "$(ls "$R/docs/logs" | grep -c . | awk '{print ($1>0)}')"

echo "case 2: round 2 (challenge), no cross-critique"
: > "$SB/calls"
out2="$("$WR" "$R" "But interviews are weak" 2>&1)"; st=$?
ck "round 2 exits 0" 0 "$st"
ck "round 2: 2 answers + 1 synthesis" 3 "$(wc -l < "$SB/calls" | tr -d ' ')"
ck "round counter" 2 "$(python3 -c "import json;print(json.load(open('$R/state.json'))['rounds'])")"

echo "case 3: debater fails twice -> exit 3 with fallback"
: > "$SB/calls"; touch "$SB/fail/agy-med"
out3="$("$WR" "$R" "another challenge" 2>&1)"; st=$?
ck "exit 3" 3 "$st"
has "names model and fallback" "agy-med failed twice" "$out3"
has "suggests fallback" "Fallback: agy" "$out3"
rm "$SB/fail/agy-med"

echo "case 4: --b override (fallback) and --solution"
out4="$("$WR" "$R" "another challenge" --b agy 2>&1)"; st=$?
ck "override run exits 0" 0 "$st"
has "override used agy" "agy" "$(tail -3 "$SB/calls")"
out5="$("$WR" "$R" --solution 2>&1)"; st=$?
ck "solution exits 0" 0 "$st"
[ -s "$R/solution.md" ] && ck "solution.md written" 1 1 || ck "solution.md written" 1 0

echo "checks passed: $PASS, failed: $FAIL"
[ "$FAIL" -eq 0 ] && echo "ALL CASES PASS" || { echo "FAILURES PRESENT"; exit 1; }
