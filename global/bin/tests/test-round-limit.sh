#!/usr/bin/env bash
# Offline tests for review rounds (ROUNDLIMIT-001): critique verdicts and delegate's round limit.
# No model calls: DELEGATE_TEST_RUN points both tools at a stub. Everything lives in .scratch/ inside the worktree.
# Run: bash global/bin/tests/test-round-limit.sh
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
WT="$(cd "$HERE/../../.." && pwd)"
BIN="$WT/global/bin"
SB="$WT/.scratch/roundlimit-tests"
trap 'rm -rf "$SB"' EXIT
PASS=0; FAIL=0
ck() { if [ "$2" = "$3" ]; then PASS=$((PASS+1)); echo "  ok   $1"; else FAIL=$((FAIL+1)); echo "  FAIL $1: expected [$2] got [$3]"; fi; }
has() { case "$3" in *"$2"*) PASS=$((PASS+1)); echo "  ok   $1";; *) FAIL=$((FAIL+1)); echo "  FAIL $1: missing [$2]";; esac; }

rm -rf "$SB"; mkdir -p "$SB/repo/docs/logs" "$SB/repo/docs/dev" "$SB/plan" "$SB/kit"
( cd "$SB/repo" && git init -q ) || exit 2
echo "diff" > "$SB/repo/change.diff"

# Stub: worker runs write a done answer; critics answer per $SB/plan/<alias> (pass | fail | noverdict).
cat > "$SB/stub.sh" <<'EOS'
#!/usr/bin/env bash
a="$1"; out="$2"; mode=pass
[ -f "$STUB_PLAN/$a" ] && IFS= read -r mode < "$STUB_PLAN/$a"
case "$mode" in
  pass)      printf '## Issues\n- [FOLLOW-UP] nit\n## Confidence\nhigh\nVERDICT: pass\n===END===\n' > "$out" ;;
  fail)      printf '## Issues\n- [BLOCKING] broken\n- [BLOCKING] also broken\n## Confidence\nhigh\n**VERDICT: fail**\n===END===\n' > "$out" ;;
  noverdict) printf '## Issues\n- something\n===END===\n' > "$out" ;;
  *)         printf '# done\n\nThe step was completed.\n\n===END===\n' > "$out" ;;
esac
EOS
plan() { printf '%s\n' "$2" > "$SB/plan/$1"; }
envs() { env -u ORCA_KIT_HOME -u HERMES_PROFILE -u HERMES_PROFILE_NAME -u HERMES_SESSION_PROFILE -u REPO_GUARD_PROJECT \
  ORCA_AGENT_SESSION_ID=test KIT_HOME="$SB/kit" DELEGATE_TEST_RUN="$SB/stub.sh" STUB_PLAN="$SB/plan" DELEGATE_TIMEOUT=10 "$@"; }
work() { ( cd "$SB/repo" && envs "$BIN/delegate" "$1" "fix it" --out "docs/dev/out-$RANDOM.md" --task "$2" --edit ${3:-} ) >"$SB/o" 2>&1; echo $?; }
crit() { ( cd "$SB/repo" && envs "$BIN/critique" change.diff --role dev --only "$1" --task "$2" ${3:-} ) >"$SB/o" 2>&1; echo $?; }
LOG="$SB/repo/docs/logs"

echo "case 1: verdicts are parsed and logged"
plan ds-flash pass; ck "pass exit" 0 "$(crit ds-flash T1)"
has "pass logged" "verdict: pass" "$(cat "$LOG/T1.md")"
plan ds-flash fail; crit ds-flash T1 >/dev/null
has "fail logged with count" "verdict: fail (2 blocking)" "$(cat "$LOG/T1.md")"

echo "case 2: missing VERDICT line = failed critique"
plan ds-flash noverdict; ck "noverdict exit" 1 "$(crit ds-flash T2)"
has "kept as partial" "gave no VERDICT line" "$(cat "$SB/o")"

echo "case 3: --prev switches to the narrow re-review prompt"
plan ds-flash pass; printf 'x\n' > "$SB/repo/prev.md"
ck "prev exit" 0 "$(crit ds-flash T3 '--prev prev.md')"
has "prompt is a re-review" "This is a RE-REVIEW" "$(cat "$(ls -t "$SB"/kit/prompts/*critique-ds-flash.txt | head -1)")"
ck "missing --prev file" 1 "$(crit ds-flash T3 '--prev nope.md')"

echo "case 4: two failed rounds on the same model -> third run refused (exit 10)"
plan agy-med work; plan ds-flash fail
ck "round 1 runs" 0 "$(work agy-med T4)"; crit ds-flash T4 >/dev/null
ck "round 2 runs" 0 "$(work agy-med T4)"; crit ds-flash T4 >/dev/null
ck "round 3 refused" 10 "$(work agy-med T4)"
has "says ROUND LIMIT" "ROUND LIMIT" "$(cat "$SB/o")"
has "blocked entry logged" "blocked: round limit" "$(cat "$LOG/T4.md")"

echo "case 5: escalating to another model starts a new count"
plan agy work; ck "agy runs" 0 "$(work agy T4)"

echo "case 6: --force-round overrides and is logged"
ck "forced run" 0 "$(work agy-med T4 --force-round)"
has "override logged" "round limit overridden" "$(cat "$LOG/T4.md")"

echo "case 7: a passing review resets the count"
ck "r1" 0 "$(work agy-med T7)"; crit ds-flash T7 >/dev/null
plan ds-flash pass; ck "r2" 0 "$(work agy-med T7)"; crit ds-flash T7 >/dev/null
plan ds-flash fail; ck "r3" 0 "$(work agy-med T7)"; crit ds-flash T7 >/dev/null
ck "r4 still allowed (only 1 fail in a row)" 0 "$(work agy-med T7)"

echo "case 8: read-only steps (Product/UX) are limited too"
ck "draft 1" 0 "$( ( cd "$SB/repo" && envs "$BIN/delegate" agy-sonnet "draft" --out docs/ux/d1.md --task T8 ) >"$SB/o" 2>&1; echo $?)"
mkdir -p "$SB/repo/docs/ux"; echo d > "$SB/repo/docs/ux/d.md"
( cd "$SB/repo" && envs "$BIN/critique" docs/ux/d.md --only ds-flash --task T8 ) >/dev/null 2>&1
ck "draft 2" 0 "$( ( cd "$SB/repo" && envs "$BIN/delegate" agy-sonnet "draft" --out docs/ux/d2.md --task T8 ) >"$SB/o" 2>&1; echo $?)"
( cd "$SB/repo" && envs "$BIN/critique" docs/ux/d.md --only ds-flash --task T8 ) >/dev/null 2>&1
ck "draft 3 refused" 10 "$( ( cd "$SB/repo" && envs "$BIN/delegate" agy-sonnet "draft" --out docs/ux/d3.md --task T8 ) >"$SB/o" 2>&1; echo $?)"

echo "case 9: no --task -> no limit"
ck "no task" 0 "$( ( cd "$SB/repo" && envs "$BIN/delegate" agy-med "x" --out docs/dev/n.md --edit ) >"$SB/o" 2>&1; echo $?)"

echo; echo "pass: $PASS  fail: $FAIL"
[ "$FAIL" -eq 0 ]
