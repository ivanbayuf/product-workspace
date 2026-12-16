#!/usr/bin/env bash
# Deterministic regression tests for re-audit findings R01, R02, R03, R06, R10.
set -euo pipefail

REPO_ROOT="$(cd -P "$(dirname "$0")/../../.." && pwd)"
BIN="$REPO_ROOT/global/bin"
LIB="$BIN/orca-kit-lib.sh"
PASS=0
FAIL=0

ok()   { PASS=$((PASS + 1)); printf '  PASS: %s\n' "$1"; }
fail() { FAIL=$((FAIL + 1)); printf '  FAIL: %s\n' "$1" >&2; }

_tmpbase="${TMPDIR:-/tmp}"; _tmpbase="${_tmpbase%/}"
TMP="$(mktemp -d "$_tmpbase/reaudit-r01-r11-XXXXXX")"
trap 'rm -rf "$TMP"' EXIT

# --- R01: Lock owner PID is alive and blocks a second process deterministically ---
printf 'Testing R01 (live lock owner PID & deterministic contention)...\n'
KIT1="$TMP/kit1"
mkdir -p "$KIT1"
(
  export KIT_HOME="$KIT1"
  . "$LIB"
  _block_lock_acquire
  touch "$TMP/r01.held"
  while [ ! -f "$TMP/r01.release" ]; do
    perl -e 'select(undef,undef,undef,0.05)' 2>/dev/null || sleep 1
  done
  _block_lock_release
) &
holder_sub=$!
for _ in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20; do
  [ -f "$TMP/r01.held" ] && break
  perl -e 'select(undef,undef,undef,0.05)' 2>/dev/null || sleep 1
done
owner_pid="$(readlink "$KIT1/locks/model-blocks.lock" 2>/dev/null || true)"
if [ -n "$owner_pid" ] && kill -0 "$owner_pid" 2>/dev/null; then
  ok "R01 lock owner PID ($owner_pid) is alive while subshell holds lock"
else
  fail "R01 lock owner PID ($owner_pid) is dead while subshell holds lock"
fi
if ( export KIT_HOME="$KIT1"; . "$LIB"; caller_pid p2; KIT_LOCK_PID="$p2" kit_lock_take model-blocks ); then
  fail "R01 second process stole lock while first process held it"
else
  ok "R01 second process blocked while first process holds lock"
fi
touch "$TMP/r01.release"
wait "$holder_sub"
if ( export KIT_HOME="$KIT1"; . "$LIB"; caller_pid p3; KIT_LOCK_PID="$p3" kit_lock_take model-blocks && KIT_LOCK_PID="$p3" kit_lock_release model-blocks ); then
  ok "R01 second process acquires lock cleanly after holder releases"
else
  fail "R01 second process could not acquire lock after release"
fi

# --- R02: Hermes HERMES_MAX_PARALLEL=2 enforced host-wide across separate delegate calls ---
printf 'Testing R02 (Hermes host-wide HERMES_MAX_PARALLEL=2 semaphore)...\n'
REPO2="$TMP/repo2"
KIT2="$TMP/kit2"
mkdir -p "$REPO2/docs/logs" "$REPO2/out" "$KIT2"
git init -q -b main "$REPO2"
git -C "$REPO2" config user.email "t@example.com"
git -C "$REPO2" config user.name "Test"
echo "seed" > "$REPO2/README.md"
git -C "$REPO2" add README.md && git -C "$REPO2" commit -q -m "init"

ACTIVE_DIR="$TMP/r02-active"
PEAK_FILE="$TMP/r02-peak"
mkdir -p "$ACTIVE_DIR"
echo 0 > "$PEAK_FILE"

STUB_RUN="$TMP/r02-worker.sh"
cat << 'WEOF' > "$STUB_RUN"
#!/usr/bin/env bash
alias_name="$1"
out_file="$2"
me="$ACTIVE_DIR/$$-$alias_name"
touch "$me"
cnt="$(ls -1 "$ACTIVE_DIR" 2>/dev/null | wc -l | tr -d ' ')"
prev="$(cat "$PEAK_FILE" 2>/dev/null || echo 0)"
if [ "$cnt" -gt "$prev" ]; then echo "$cnt" > "$PEAK_FILE"; fi
perl -e 'select(undef,undef,undef,0.45)' 2>/dev/null || sleep 1
rm -f "$me"
printf 'ok from %s\n===END===\n' "$alias_name" > "$out_file"
WEOF
chmod +x "$STUB_RUN"

( cd "$REPO2" && ACTIVE_DIR="$ACTIVE_DIR" PEAK_FILE="$PEAK_FILE" DELEGATE_FORCE_HERMES=1 HERMES_MAX_PARALLEL=2 KIT_HOME="$KIT2" DELEGATE_TEST_RUN="$STUB_RUN" "$BIN/delegate" codex "task 1" --out out/d1.md --task R02A --timeout 20 >/dev/null 2>&1 ) &
p_r02_1=$!
( cd "$REPO2" && ACTIVE_DIR="$ACTIVE_DIR" PEAK_FILE="$PEAK_FILE" DELEGATE_FORCE_HERMES=1 HERMES_MAX_PARALLEL=2 KIT_HOME="$KIT2" DELEGATE_TEST_RUN="$STUB_RUN" "$BIN/delegate" claude "task 2" --out out/d2.md --task R02B --timeout 20 >/dev/null 2>&1 ) &
p_r02_2=$!
( cd "$REPO2" && ACTIVE_DIR="$ACTIVE_DIR" PEAK_FILE="$PEAK_FILE" DELEGATE_FORCE_HERMES=1 HERMES_MAX_PARALLEL=2 KIT_HOME="$KIT2" DELEGATE_TEST_RUN="$STUB_RUN" "$BIN/delegate" agy-neon "task 3" --out out/d3.md --task R02C --timeout 20 >/dev/null 2>&1 ) &
p_r02_3=$!
rc2a=0; rc2b=0; rc2c=0
wait "$p_r02_1" || rc2a=$?
wait "$p_r02_2" || rc2b=$?
wait "$p_r02_3" || rc2c=$?
peak="$(cat "$PEAK_FILE")"
if [ "$rc2a" -eq 0 ] && [ "$rc2b" -eq 0 ] && [ "$rc2c" -eq 0 ] && [ "$peak" -le 2 ] && [ "$peak" -ge 1 ]; then
  ok "R02 three concurrent Hermes delegates capped at peak=$peak (<=2) and all succeeded"
else
  fail "R02 expected rc=0/0/0 and peak<=2, got rc=$rc2a/$rc2b/$rc2c peak=$peak"
fi

# --- R03: review-round propagates exit 10 and blocks fallback after worktree modification ---
printf 'Testing R03 (review-round exit 10 & dirty-worktree fallback guard)...\n'
REPO3="$TMP/repo3"
FAKEBIN3="$TMP/fakeglobal/bin"
mkdir -p "$REPO3/docs/product" "$FAKEBIN3"
ln -s "$REPO_ROOT/global/config" "$TMP/fakeglobal/config"
git init -q -b main "$REPO3"
git -C "$REPO3" config user.email "t@example.com"
git -C "$REPO3" config user.name "Test"
cp "$BIN/review-round" "$FAKEBIN3/review-round"
cp "$BIN/orca-kit-lib.sh" "$FAKEBIN3/orca-kit-lib.sh"
chmod +x "$FAKEBIN3/review-round"
printf 'draft v1\n' > "$REPO3/docs/product/draft.md"
printf -- '- [BLOCKING] Fix title\nVERDICT: fail\n' > "$REPO3/docs/product/crit.md"
git -C "$REPO3" add . && git -C "$REPO3" commit -q -m "init"

LOG3="$TMP/r03.calls"
cat << D3EOF > "$FAKEBIN3/delegate"
#!/usr/bin/env bash
echo "delegate \$1" >> "$LOG3"
case "\${R03_MODE:-}" in
  exit10) exit 10 ;;
  dirty1) echo "modified" >> "$REPO3/docs/product/draft.md"; exit 1 ;;
  clean1) [ "\$1" = "muse-app" ] && exit 1 || exit 0 ;;
esac
D3EOF
cat << C3EOF > "$FAKEBIN3/critique"
#!/usr/bin/env bash
echo "critique \$*" >> "$LOG3"
exit 0
C3EOF
chmod +x "$FAKEBIN3/delegate" "$FAKEBIN3/critique"

: > "$LOG3"
rc3a=0
( cd "$REPO3" && R03_MODE=exit10 "$FAKEBIN3/review-round" docs/product/draft.md --critique docs/product/crit.md --fixer muse-app --fallback codex --task R03A >/dev/null 2>&1 ) || rc3a=$?
if [ "$rc3a" -eq 10 ] && ! grep -q "delegate codex" "$LOG3" && ! grep -q "critique" "$LOG3"; then
  ok "R03 exit 10 propagated immediately without fallback or critique"
else
  fail "R03 exit 10 bypassed (rc=$rc3a, calls=$(tr '\n' ';' < "$LOG3"))"
fi

: > "$LOG3"
rc3b=0
( cd "$REPO3" && R03_MODE=dirty1 "$FAKEBIN3/review-round" docs/product/draft.md --critique docs/product/crit.md --fixer muse-app --fallback codex --task R03B >/dev/null 2>&1 ) || rc3b=$?
if [ "$rc3b" -eq 1 ] && ! grep -q "delegate codex" "$LOG3"; then
  ok "R03 failed edit that modified draft skips fallback to preserve edits"
else
  fail "R03 dirty failed edit triggered fallback (rc=$rc3b, calls=$(tr '\n' ';' < "$LOG3"))"
fi
git -C "$REPO3" checkout -- docs/product/draft.md

: > "$LOG3"
rc3c=0
( cd "$REPO3" && R03_MODE=clean1 "$FAKEBIN3/review-round" docs/product/draft.md --critique docs/product/crit.md --fixer muse-app --fallback codex --task R03C >/dev/null 2>&1 ) || rc3c=$?
if [ "$rc3c" -eq 0 ] && grep -q "delegate codex" "$LOG3" && grep -q "critique" "$LOG3"; then
  ok "R03 clean infrastructure failure falls back to codex and runs critique"
else
  fail "R03 clean failure did not fall back properly (rc=$rc3c, calls=$(tr '\n' ';' < "$LOG3"))"
fi

# --- R06: critique detects [BLOCKING] in Markdown headings and table rows ---
printf 'Testing R06 (critique [BLOCKING] detection in headings & tables)...\n'
REPO6="$TMP/repo6"
KIT6="$TMP/kit6"
STUBBIN6="$TMP/stubbin6"
mkdir -p "$REPO6/docs/product" "$KIT6" "$STUBBIN6"
git init -q -b main "$REPO6"
git -C "$REPO6" config user.email "t@example.com"
git -C "$REPO6" config user.name "Test"
printf 'Spec body\n' > "$REPO6/docs/product/spec.md"
git -C "$REPO6" add . && git -C "$REPO6" commit -q -m "init"

cat << 'C6EOF' > "$STUBBIN6/claude"
#!/usr/bin/env bash
case "${R06_CASE:-}" in
  heading_pass) printf '### [BLOCKING] Missing error handling\nVERDICT: pass\n===END===\n' ;;
  table_pass)   printf '| ID | Severity | Issue |\n| 1 | [BLOCKING] | Broken flow |\nVERDICT: pass\n===END===\n' ;;
  table_fail)   printf '| ID | Severity | Issue |\n| 1 | [BLOCKING] | Broken flow |\nVERDICT: fail\n===END===\n' ;;
esac
C6EOF
chmod +x "$STUBBIN6/claude"

out6a="$(cd "$REPO6" && R06_CASE=heading_pass KIT_HOME="$KIT6" PATH="$STUBBIN6:$PATH" "$BIN/critique" docs/product/spec.md --role product --only claude --review-of codex --task R06A 2>&1 || true)"
if printf '%s' "$out6a" | grep -q "contradictory critique"; then
  ok "R06 heading [BLOCKING] with VERDICT: pass rejected as contradictory"
else
  fail "R06 heading [BLOCKING] missed: $out6a"
fi

out6b="$(cd "$REPO6" && R06_CASE=table_pass KIT_HOME="$KIT6" PATH="$STUBBIN6:$PATH" "$BIN/critique" docs/product/spec.md --role product --only claude --review-of codex --task R06B 2>&1 || true)"
if printf '%s' "$out6b" | grep -q "contradictory critique"; then
  ok "R06 table-row [BLOCKING] with VERDICT: pass rejected as contradictory"
else
  fail "R06 table-row [BLOCKING] missed: $out6b"
fi

out6c="$(cd "$REPO6" && R06_CASE=table_fail KIT_HOME="$KIT6" PATH="$STUBBIN6:$PATH" "$BIN/critique" docs/product/spec.md --role product --only claude --review-of codex --task R06C 2>&1 || true)"
if printf '%s' "$out6c" | grep -q "fail (1 blocking)"; then
  ok "R06 table-row [BLOCKING] with VERDICT: fail reports (1 blocking)"
else
  fail "R06 table-row [BLOCKING] count wrong: $out6c"
fi

# --- R10: delegate --star rejects agy-neon ahead of unused eligible Opus ---
printf 'Testing R10 (delegate --star Opus-before-non-Opus chain validation)...\n'
KIT10="$TMP/kit10"
mkdir -p "$KIT10"
out10a="$(cd "$REPO2" && KIT_HOME="$KIT10" DELEGATE_TEST_RUN="$STUB_RUN" "$BIN/delegate" agy-opus "star task" --star --fallback "agy-neon claude-opus" --out out/s10a.md --task R10A 2>&1)" && rc10a=0 || rc10a=$?
if [ "$rc10a" -ne 0 ] && printf '%s' "$out10a" | grep -q "Opus-first required"; then
  ok "R10 rejects agy-opus --star --fallback 'agy-neon claude-opus'"
else
  fail "R10 allowed agy-neon before claude-opus (rc=$rc10a): $out10a"
fi

out10b="$(cd "$REPO2" && KIT_HOME="$KIT10" DELEGATE_TEST_RUN="$STUB_RUN" "$BIN/delegate" agy-opus "star task" --star --fallback "claude-opus agy-neon" --out out/s10b.md --task R10B 2>&1)" && rc10b=0 || rc10b=$?
if [ "$rc10b" -eq 0 ]; then
  ok "R10 allows agy-opus --star --fallback 'claude-opus agy-neon'"
else
  fail "R10 rejected valid Opus-first chain (rc=$rc10b): $out10b"
fi

printf '\nResults: %d passed, %d failed\n' "$PASS" "$FAIL"
[ "$FAIL" -eq 0 ]
