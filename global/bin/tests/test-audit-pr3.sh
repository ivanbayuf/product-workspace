#!/usr/bin/env bash
# Offline regression tests for audit PR 3 follow-ups (A13, A14, A15).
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
not_contains() {
  case "$3" in *"$2"*) FAIL=$((FAIL+1)); echo "not ok - $1 (unexpected '$2')";;
    *) PASS=$((PASS+1)); echo "ok $PASS - $1";; esac
}

mkdir -p "$SB/bin" "$SB/repo/docs/logs" "$SB/repo/docs/dev" "$SB/kit"
for tool in gemini-app claude codex agy; do
  cat > "$SB/bin/$tool" <<'EOS'
#!/usr/bin/env bash
exit 0
EOS
  chmod +x "$SB/bin/$tool"
done

git -C "$SB/repo" init -q -b feat/pr3-test
git -C "$SB/repo" config user.email "test@example.com"
git -C "$SB/repo" config user.name "Test"
printf 'console.log("ok");\n' > "$SB/repo/app.js"
printf 'EVIDENCE_TOKEN_A15: line 42 proves root cause\n' > "$SB/repo/evidence.md"
printf '## Draft\n\nSome dev draft.\n' > "$SB/repo/docs/dev/draft.md"
printf '# Task log: PR3-001\n- Round: edit codex -> docs/dev/draft.md\n' > "$SB/repo/docs/logs/PR3-001.md"
git -C "$SB/repo" add -A
git -C "$SB/repo" commit -q -m "init"

cat > "$SB/stub-delegate.sh" <<'EOS'
#!/usr/bin/env bash
alias_name="$1"; out="$2"
echo "$alias_name" >> "$STUB_CALLS"
printf 'Looks good.\nVERDICT: pass\n===END===\n' > "$out"
EOS
chmod +x "$SB/stub-delegate.sh"

# ------------------------------------------------------------------------------
echo 'case 1 (A13): critique derives primary and fallback slots from CHECK_ORDER'
# ------------------------------------------------------------------------------
: > "$SB/calls"
out_a13="$(cd "$SB/repo" && PATH="$SB/bin:$WT/global/bin:$PATH" KIT_HOME="$SB/kit" \
  DELEGATE_TEST_RUN="$SB/stub-delegate.sh" STUB_CALLS="$SB/calls" \
  CHECK_ORDER="claude codex agy-sonnet" \
  "$WT/global/bin/critique" docs/dev/draft.md --role dev --task PR3-001 --review-of gem-app 2>&1)"; rc=$?
check 'A13: critique exits 0 with custom CHECK_ORDER' 0 "$rc"
check 'A13: critique uses first CHECK_ORDER member (claude)' 'claude' "$(head -n 1 "$SB/calls")"

: > "$SB/calls"
printf '# Task log: PR3-002\n- Round: edit gem-app -> docs/dev/draft.md\n' > "$SB/repo/docs/logs/PR3-002.md"
out_a13_two="$(cd "$SB/repo" && PATH="$SB/bin:$WT/global/bin:$PATH" KIT_HOME="$SB/kit" \
  DELEGATE_TEST_RUN="$SB/stub-delegate.sh" STUB_CALLS="$SB/calls" \
  CHECK_ORDER="claude codex agy-sonnet" \
  "$WT/global/bin/critique" docs/dev/draft.md --role dev --task PR3-002 --review-of gem-app --count 2 2>&1)"; rc=$?
check 'A13: critique --count 2 exits 0' 0 "$rc"
check 'A13: critique --count 2 selects cross-family slots from CHECK_ORDER' 'claude codex' "$(sort "$SB/calls" | tr '\n' ' ' | sed 's/ $//')"

: > "$SB/calls"
printf '# Task log: PR3-003\n- Round: edit codex -> docs/dev/draft.md\n' > "$SB/repo/docs/logs/PR3-003.md"
out_a13_ovr="$(cd "$SB/repo" && PATH="$SB/bin:$WT/global/bin:$PATH" KIT_HOME="$SB/kit" \
  DELEGATE_TEST_RUN="$SB/stub-delegate.sh" STUB_CALLS="$SB/calls" \
  CHECK_ORDER="claude codex agy-sonnet" CRITICS_DEV="agy-sonnet" \
  "$WT/global/bin/critique" docs/dev/draft.md --role dev --task PR3-003 --review-of gem-app 2>&1)"; rc=$?
check 'A13: explicit CRITICS_DEV override exits 0' 0 "$rc"
check 'A13: explicit CRITICS_DEV override beats CHECK_ORDER' 'agy-sonnet' "$(head -n 1 "$SB/calls")"

# ------------------------------------------------------------------------------
echo 'case 2 (A14): doctor distinguishes configured vs available routes and uses tier route in --preflight --role'
# ------------------------------------------------------------------------------
future_ts=$(( $(date +%s) + 3600 ))
printf 'gem-app=%s|none\n' "$future_ts" > "$SB/kit/model-blocks.env"
out_routes="$(cd "$SB/repo" && PATH="$SB/bin:$WT/global/bin:$PATH" KIT_HOME="$SB/kit" \
  "$WT/global/bin/orca-kit-doctor" --routes 2>&1)"; rc=$?
check 'A14: doctor --routes exits 0' 0 "$rc"
contains 'A14: routes shows configured preference order section' 'Tiers — configured preference order' "$out_routes"
contains 'A14: routes shows currently available order section' 'Tiers — currently available order' "$out_routes"
contains 'A14: routes notes task-scoped Muse/controlled-edit and G4 nuance' 'proof of exact G4 runtime eligibility' "$out_routes"
avail_section="$(printf '%s\n' "$out_routes" | sed -n '/Tiers — currently available order/,/Default worker skills/p')"
not_contains 'A14: blocked gem-app is omitted from currently available order' 'gem-app' "$avail_section"

# --preflight --role dev --edit should resolve tier's first available worker (not legacy ROLE_DEV=claude)
out_pf_role="$(cd "$SB/repo" && PATH="$SB/bin:$WT/global/bin:$PATH" KIT_HOME="$SB/kit" \
  ROLE_DEV=claude ORCA_AGENT_SESSION_ID=test \
  "$WT/global/bin/orca-kit-doctor" --preflight --role dev --edit 2>&1)"; rc=$?
check 'A14: preflight --role dev --edit exits 0 when tier has available edit worker' 0 "$rc"
not_contains 'A14: preflight --role dev does not use legacy ROLE_DEV=claude' 'preflight: dev (claude' "$out_pf_role"

# --preflight --alias muse-app --edit reflects controlled-edit support
rm -f "$SB/kit/model-blocks.env"
out_pf_muse="$(cd "$SB/repo" && PATH="$SB/bin:$WT/global/bin:$PATH" KIT_HOME="$SB/kit" \
  MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1 CONSUMER_EDIT_ENABLED=1 \
  "$WT/global/bin/orca-kit-doctor" --preflight --alias muse-app --edit 2>&1)"; rc=$?
check 'A14: preflight --alias muse-app --edit exits 0 with controlled-edit enabled' 0 "$rc"
contains 'A14: preflight muse-app --edit reports controlled-edit support' 'controlled-edit' "$out_pf_muse"

# ------------------------------------------------------------------------------
echo 'case 3 (A15): review-round single-review policy, --in forwarding, and --fallback'
# ------------------------------------------------------------------------------
mkdir -p "$SB/rr-bin"
cat > "$SB/rr-bin/delegate" <<'EOS'
#!/usr/bin/env bash
printf '%s\n' "$*" >> "$RR_DELEGATE_LOG"
# Save @file instructions if present
for arg in "$@"; do
  case "$arg" in
    @*) cp "${arg#@}" "$RR_LAST_INSTR" ;;
  esac
done
if [ "${RR_FAIL_CONSUMER:-0}" = 1 ] && [ "$1" = "gem-app" ]; then
  echo "simulated consumer controlled-edit failure" >&2
  exit 1
fi
exit 0
EOS
cat > "$SB/rr-bin/critique" <<'EOS'
#!/usr/bin/env bash
printf '%s\n' "$*" >> "$RR_CRITIQUE_LOG"
exit 0
EOS
chmod +x "$SB/rr-bin/delegate" "$SB/rr-bin/critique"
cp "$WT/global/bin/review-round" "$SB/rr-bin/review-round"
cp "$WT/global/bin/orca-kit-lib.sh" "$SB/rr-bin/orca-kit-lib.sh"
cp "$WT/global/config/models.env" "$SB/kit/models.env"
chmod +x "$SB/rr-bin/review-round"

printf '# Critique 1\n[BLOCKING] Fix null check in app.js\nVERDICT: fail\n' > "$SB/repo/docs/dev/crit1.md"

# Case 3a: consumer --edit-auto succeeds -> forwards --in evidence into instructions, skips duplicate critique
: > "$SB/rr-del.log"; : > "$SB/rr-crit.log"; rm -f "$SB/rr-instr.txt"
out_rr_ok="$(cd "$SB/repo" && PATH="$SB/rr-bin:$SB/bin:$PATH" KIT_HOME="$SB/kit" \
  RR_DELEGATE_LOG="$SB/rr-del.log" RR_CRITIQUE_LOG="$SB/rr-crit.log" RR_LAST_INSTR="$SB/rr-instr.txt" \
  "$SB/rr-bin/review-round" app.js --critique docs/dev/crit1.md --task PR3-001 --role dev \
    --fixer gem-app --in evidence.md --fallback codex 2>&1)"; rc=$?
check 'A15: consumer review-round exits 0 on --edit-auto success' 0 "$rc"
check 'A15: consumer review-round skips duplicate critique call' 0 "$(wc -l < "$SB/rr-crit.log" | tr -d ' ')"
contains 'A15: consumer review-round states single-review policy' 'skipping duplicate critique' "$out_rr_ok"
contains 'A15: consumer fixer instructions inline caller --in evidence' 'EVIDENCE_TOKEN_A15' "$(cat "$SB/rr-instr.txt")"
contains 'A15: consumer fixer instructions ask internal reviewer to verify [BLOCKING] items' 'verify every [BLOCKING] item' "$(cat "$SB/rr-instr.txt")"

# Case 3b: consumer --edit-auto fails -> falls back to --fallback codex, forwards --in, runs critique once with --review-of codex
: > "$SB/rr-del.log"; : > "$SB/rr-crit.log"; rm -f "$SB/rr-instr.txt"
out_rr_fb="$(cd "$SB/repo" && PATH="$SB/rr-bin:$SB/bin:$PATH" KIT_HOME="$SB/kit" \
  RR_FAIL_CONSUMER=1 RR_DELEGATE_LOG="$SB/rr-del.log" RR_CRITIQUE_LOG="$SB/rr-crit.log" RR_LAST_INSTR="$SB/rr-instr.txt" \
  "$SB/rr-bin/review-round" app.js --critique docs/dev/crit1.md --task PR3-001 --role dev \
    --fixer gem-app --in evidence.md --fallback codex 2>&1)"; rc=$?
check 'A15: consumer fallback review-round exits 0' 0 "$rc"
check 'A15: fallback path runs critique exactly once' 1 "$(wc -l < "$SB/rr-crit.log" | tr -d ' ')"
contains 'A15: fallback delegate uses codex from --fallback' 'codex ' "$(tail -n 1 "$SB/rr-del.log")"
contains 'A15: fallback delegate forwards --in evidence.md' '--in evidence.md' "$(tail -n 1 "$SB/rr-del.log")"
contains 'A15: fallback critique passes --review-of codex' '--review-of codex' "$(cat "$SB/rr-crit.log")"

echo "checks passed: $PASS, failed: $FAIL"
[ "$FAIL" -eq 0 ] && echo 'ALL CASES PASS' || { echo 'FAILURES PRESENT'; exit 1; }
