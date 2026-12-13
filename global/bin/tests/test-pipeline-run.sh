#!/usr/bin/env bash
# Offline sequencing checks for pipeline-run: stub delegate, swarm, critique and review-round log their calls.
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

mkdir -p "$SB/bin" "$SB/repo"
# delegate stub: first arg is an alias or --tier; STUB_FAIL lists "alias" or "tier:<t>" that fail; STUB_FIX makes a
# dev fix round write a file; the review answers STUB_REVIEW (pass|fail).
cat > "$SB/bin/delegate" <<'EOS'
#!/usr/bin/env bash
who="$1"; [ "$1" = --tier ] && who="tier:$2"
out=""; edit=0; prev=""
for a in "$@"; do
  [ "$prev" = --out ] && out="$a"; [ "$prev" = --review-of ] && echo "review-of:$a" >>"$STUB_CALLS"
  [ "$a" = --edit-auto ] && edit=auto; prev="$a"
done
echo "delegate $who${edit:+ $edit}" | sed 's/ 0$//' >>"$STUB_CALLS"
case " ${STUB_FAIL:-} " in *" $who "*) echo "✗ $who failed"; exit 1 ;; esac
case "$who" in
  tier:product|tier:ux) a=gem-app ;; tier:dev) a=codex; [ -n "${STUB_FIX:-}" ] && echo fixed >"$STUB_FIX" ;;
  tier:review) a=gem-app-hydrogen; printf 'Looks fine.\nVERDICT: %s\n' "${STUB_REVIEW:-pass}" >"$out" ;;
  *) a="$who" ;;
esac
[ "$who" = tier:review ] || echo "answer" >"$out"
echo "✓ $a done in 1s → $out   [model: stub]"
EOS
cat > "$SB/bin/swarm" <<'EOS'
#!/usr/bin/env bash
echo "swarm" >>"$STUB_CALLS"; out=""; prev=""
for a in "$@"; do [ "$prev" = --out ] && out="$a"; prev="$a"; done
echo ideas >"$out"
EOS
cat > "$SB/bin/critique" <<'EOS'
#!/usr/bin/env bash
prev=""; ro=""; for a in "$@"; do [ "$prev" = --review-of ] && ro="$a"; prev="$a"; done
echo "critique review-of:$ro" >>"$STUB_CALLS"
v="${STUB_CRIT:-pass}"; echo "x [BLOCKING]" >"$SB_DIR/crit.md"
echo "✓ muse-app   verdict: $v   [→ $SB_DIR/crit.md]"
EOS
cat > "$SB/bin/review-round" <<'EOS'
#!/usr/bin/env bash
prev=""; fx=""; for a in "$@"; do [ "$prev" = --fixer ] && fx="$a"; prev="$a"; done
echo "review-round fixer:$fx" >>"$STUB_CALLS"
echo "✓ muse-app   verdict: ${STUB_ROUND2:-pass}   [→ x]"
EOS
chmod +x "$SB/bin/"*
export PIPELINE_RUN_BIN="$SB/bin" STUB_CALLS="$SB/calls" SB_DIR="$SB"
PR="$WT/global/bin/pipeline-run"
cd "$SB/repo" && git init -q && git -c user.email=t@t -c user.name=t commit -q --allow-empty -m init
echo 'Write the PRD.' >"$SB/instr.md"; echo 'Write code.' >"$SB/code.md"; echo 'Write tests.' >"$SB/tests.md"
calls() { tr '\n' '|' <"$STUB_CALLS"; }

echo 'case 1: Product doc with brainstorm, check passes'
: >"$STUB_CALLS"
out="$("$PR" doc --tier product --brainstorm --task T1 --instr "$SB/instr.md" --out "$SB/repo/PRD.md" 2>&1)"; rc=$?
check 'exits 0' 0 "$rc"
check 'brainstorm, draft, one check by another family' 'swarm|delegate tier:product|critique review-of:gem-app|' "$(calls)"
contains 'report says the check passed' 'check: pass' "$out"

echo 'case 2: UX doc, check fails, one fix round by the writer'
: >"$STUB_CALLS"
out="$(STUB_CRIT=fail "$PR" doc --tier ux --task T2 --instr "$SB/instr.md" --out "$SB/repo/ux.md" 2>&1)"; rc=$?
check 'exits 0 after round 2 passes' 0 "$rc"
check 'no brainstorm; round 2 fixed by the writer' 'delegate tier:ux|critique review-of:gem-app|review-round fixer:gem-app|' "$(calls)"

echo 'case 3: round 2 still fails'
: >"$STUB_CALLS"
out="$(STUB_CRIT=fail STUB_ROUND2=fail "$PR" doc --tier ux --task T3 --instr "$SB/instr.md" --out "$SB/repo/ux3.md" 2>&1)"; rc=$?
check 'exits 1' 1 "$rc"
contains 'report says what is next' 'go up a tier or ask Ivan' "$out"

echo 'case 4: draft fails, nothing else runs'
: >"$STUB_CALLS"
out="$(STUB_FAIL=tier:product "$PR" doc --tier product --task T4 --instr "$SB/instr.md" --out "$SB/repo/p4.md" 2>&1)"; rc=$?
check 'exits 1' 1 "$rc"
check 'only the draft was tried' 'delegate tier:product|' "$(calls)"

dev() { "$PR" dev --task "$1" --code "$SB/code.md" --code-files "a.js" --code-test "node a.test.js" \
  --tests "$SB/tests.md" --tests-files "a.test.js" --tests-test "node a.test.js" --check "$2" 2>&1; }

echo 'case 5: Dev, both edits checked inside, check passes: no extra review'
: >"$STUB_CALLS"
out="$(dev T5 true)"; rc=$?
check 'exits 0' 0 "$rc"
check 'code and tests ran, no fix and no review' '2 0 0' "$(grep -c 'auto$' "$STUB_CALLS") $(grep -c 'tier:dev' "$STUB_CALLS") $(grep -c 'tier:review' "$STUB_CALLS")"
contains 'report says no review needed' 'review: not needed' "$out"

echo 'case 6: Muse fails, luna writes the code: it gets one review'
: >"$STUB_CALLS"
out="$(STUB_FAIL=muse-app dev T6 true)"; rc=$?
check 'exits 0' 0 "$rc"
check 'luna wrote code, one review skipping its family' '1 1 1' "$(grep -c 'tier:dev' "$STUB_CALLS") $(grep -c 'tier:review' "$STUB_CALLS") $(grep -c 'review-of:codex' "$STUB_CALLS")"

echo 'case 7: check fails twice: two fix rounds, then a review of the fixes'
: >"$STUB_CALLS"
out="$(cd "$SB/repo" && STUB_FIX="$SB/repo/fix.txt" dev T7 false)"; rc=$?
check 'exits 1 (check still fails)' 1 "$rc"
check 'two fix rounds then one review' '2 1' "$(grep -c 'tier:dev' "$STUB_CALLS") $(grep -c 'tier:review' "$STUB_CALLS")"
contains 'report says still failing' 'still failing after 2 fix round(s)' "$out"

echo 'case 8: check passes after one fix, review fails'
: >"$STUB_CALLS"; rm -f "$SB/repo/flag"
out="$(cd "$SB/repo" && STUB_FIX="$SB/repo/fix2.txt" STUB_REVIEW=fail dev T8 '[ -f flag ] || { touch flag; false; }')"; rc=$?
check 'exits 1 when the review fails' 1 "$rc"
check 'one fix round, one review' '1 1' "$(grep -c 'tier:dev' "$STUB_CALLS") $(grep -c 'tier:review' "$STUB_CALLS")"
contains 'report says review failed' 'review: fail' "$out"

echo 'case 9: usage'
"$PR" nope >/dev/null 2>&1; check 'unknown kind exits non-zero' 1 "$?"

echo "pipeline-run: $PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ]
