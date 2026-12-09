#!/usr/bin/env bash
# Offline tests for review rounds (ROUNDLIMIT-001): critique verdicts and delegate's round limit.
# No model calls: DELEGATE_TEST_RUN points both tools at a stub. Everything lives in .scratch/ inside the worktree.
# Run: bash global/bin/tests/test-round-limit.sh
set -u
export ORCA_KIT_PROFILE=legacy  # existing round-limit fixtures use specialist aliases
HERE="$(cd "$(dirname "$0")" && pwd)"
WT="$(cd "$HERE/../../.." && pwd)"
BIN="$WT/global/bin"
SB="$WT/.scratch/roundlimit-tests"
trap '[ -n "${KEEP:-}" ] || rm -rf "$SB"' EXIT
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
  quota:*)   printf '%s\n' "${mode#quota:}" >&2; exit 1 ;;
  password)  printf '## Issues\nnone\nVERDICT: pass (no failures; previous failure fixed)\n===END===\n' > "$out" ;;
  boldfail)  printf '## Issues\n1. **[BLOCKING]** x\n**VERDICT:** FAIL\n===END===\n' > "$out" ;;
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

echo "case 10: verdict token parsing"
plan ds-flash password; crit ds-flash T10 >/dev/null
has "'pass (no failures)' is a pass" "verdict: pass" "$(tail -5 "$LOG/T10.md")"
plan ds-flash boldfail; crit ds-flash T10 >/dev/null
has "'**VERDICT:** FAIL' is a fail" "verdict: fail (1 blocking)" "$(tail -5 "$LOG/T10.md")"

echo "case 11: 2 critics, mixed verdicts = failed round (both orders)"
two() { ( cd "$SB/repo" && envs "$BIN/critique" change.diff --role dev --only "ds-flash glm-flash" --task "$1" ) >/dev/null 2>&1; }
plan ds-flash fail; plan glm-flash pass
work agy-med T11 >/dev/null; two T11; work agy-med T11 >/dev/null; two T11
ck "fail+pass twice -> refused" 10 "$(work agy-med T11)"
plan ds-flash pass; plan glm-flash fail
work agy-med T11b >/dev/null; two T11b; work agy-med T11b >/dev/null; two T11b
ck "pass+fail twice -> refused" 10 "$(work agy-med T11b)"

echo "case 12: a pass after escalation ends the loop for the old model too"
plan ds-flash fail; plan glm-flash fail
work agy-med T12 >/dev/null; crit ds-flash T12 >/dev/null; work agy-med T12 >/dev/null; crit ds-flash T12 >/dev/null
work agy T12 >/dev/null; plan ds-flash pass; crit ds-flash T12 >/dev/null
ck "agy-med allowed again" 0 "$(work agy-med T12)"

echo "case 13: --fallback marks the model that ran and skips round-limited fallbacks"
# glm-flash (OpenCode pool) falls back to claude (Claude pool): separate quota pools.
fb() { ( cd "$SB/repo" && envs "$BIN/delegate" "$1" "fix it" --out "docs/dev/out-$RANDOM.md" --task "$2" --edit --fallback "$3" ) >"$SB/o" 2>&1; echo $?; }
Q="quota:You have exhausted your capacity on this model. Your quota will reset after 1h0m0s."
plan glm-flash "$Q"; plan claude work; plan ds-flash fail
ck "falls back to claude" 0 "$(fb glm-flash T13 claude)"
has "round marked for claude" "- Round: edit claude" "$(cat "$LOG/T13.md")"
crit ds-flash T13 >/dev/null
work claude T13 >/dev/null; crit ds-flash T13 >/dev/null
ck "claude limited directly" 10 "$(work claude T13)"
rm -f "$SB/kit/model-blocks.env"
fb glm-flash T13 claude >/dev/null
has "limited fallback skipped" "skipping claude (round limit" "$(cat "$SB/o")"

echo "case 14: subscription profile excludes Go aliases; legacy switch restores routes"
profile_probe() { env -u ORCA_KIT_HOME -u MODEL_PROFILE ORCA_KIT_PROFILE="${1:-subscriptions}" KIT_HOME="$SB/kit" bash -c '. "$1"; printf "%s|%s|%s|%s|%s" "$MODEL_PROFILE" "$(profile_allows_alias ds-flash; echo $?)" "$TIER_CHEAP_NEWCODE_READ" "$TIER_CHEAP_NEWCODE_EDIT" "$(family codex):$(family luna-oc)"' _ "$BIN/orca-kit-lib.sh"; }
profile_sub="$(profile_probe subscriptions)"
profile_legacy="$(profile_probe legacy)"
ck "default profile excludes Go aliases and keeps Codex routes" "subscriptions|1|codex agy claude|codex claude agy|gpt:gpt" "$profile_sub"
ck "legacy switch restores Go aliases and old code routes" "legacy|0|glm-flash hy4-flash agy|ds-flash glm-flash agy|gpt:gpt" "$profile_legacy"

echo "case 15: --review-of removes same-family aliases through another provider"
same_family_out="$( ( cd "$SB/repo" && env -u ORCA_KIT_HOME ORCA_KIT_PROFILE=subscriptions KIT_HOME="$SB/kit" DELEGATE_TEST_RUN="$SB/stub.sh" STUB_PLAN="$SB/plan" DELEGATE_TIMEOUT=10 "$BIN/delegate" codex "review" --out docs/dev/same-family.md --task T15 --review-of luna-oc ) 2>&1 )"; same_family_st=$?
ck "cross-provider same-family chain is refused" 1 "$same_family_st"
has "refusal identifies the shared family" "every model in the chain is the author's family (gpt)" "$same_family_out"

echo; echo "pass: $PASS  fail: $FAIL"
[ "$FAIL" -eq 0 ]
