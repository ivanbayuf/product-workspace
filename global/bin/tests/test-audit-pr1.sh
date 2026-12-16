#!/usr/bin/env bash
# Offline regression tests for Audit PR 1 (A01, A02, A03, A04).
# Zero live model calls, zero network, zero quota consumption.
#
# Run: bash global/bin/tests/test-audit-pr1.sh
set -u

HERE="$(cd "$(dirname "$0")" && pwd)"
WT="$(cd "$HERE/../../.." && pwd)"
LIB="$WT/global/bin/orca-kit-lib.sh"
DELEGATE="$WT/global/bin/delegate"
CRITIQUE="$WT/global/bin/critique"
SB="$WT/.scratch/audit-pr1-tests"

cleanup() { rm -rf "$SB"; }
trap cleanup EXIT; [ -n "${KEEP_SB:-}" ] && trap - EXIT
trap 'exit 130' INT TERM HUP

PASS=0; FAIL=0
say()  { printf '%s\n' "$*"; }
fail() { FAIL=$((FAIL + 1)); say "  FAIL: $*"; }
ck()   { if [ "$2" = "$3" ]; then PASS=$((PASS + 1)); say "  ok   $1"
         else fail "$1 (expected [$2], actual [$3])"; fi; }
ck_has() { case "$3" in *"$2"*) PASS=$((PASS + 1)); say "  ok   $1" ;;
           *) fail "$1 (missing '$2')" ;; esac; }
ck_no()  { case "$3" in *"$2"*) fail "$1 (unexpected '$2')" ;;
           *) PASS=$((PASS + 1)); say "  ok   $1" ;; esac; }

rm -rf "$SB"; mkdir -p "$SB/repo/docs/logs" "$SB/repo/docs/ux" "$SB/repo/out" "$SB/bin"
printf '#!/bin/sh\nexit 0\n' > "$SB/bin/gemini-app"; chmod +x "$SB/bin/gemini-app"
( cd "$SB/repo" && git init -q -b feat/audit-pr1-test && git config user.email t@t.test && git config user.name t && echo init > README.md && git add -A && git commit -qm init )
printf 'sample input\n' > "$SB/repo/docs/ux/in.md"
NOW=1800000000

STUB="$SB/stub.sh"
cat > "$STUB" <<'EOS'
#!/usr/bin/env bash
alias_name="$1"; out="$2"
printf '%s\n' "$alias_name" >> "$STUB_CALLS"
[ -n "${STUB_SKILLS_OUT:-}" ] && printf '%s\n' "${DELEGATE_WORKER_SKILLS:-}" > "$STUB_SKILLS_OUT"
mode="ok"
[ -f "$STUB_PLAN/$alias_name" ] && IFS= read -r mode < "$STUB_PLAN/$alias_name"
case "$mode" in
  ok)              printf '# done\n\nCompleted by %s.\n\n===END===\n' "$alias_name" > "$out" ;;
  pass)            printf '## Issues\nNone.\n## Confidence\nHigh.\nVERDICT: pass\n===END===\n' > "$out" ;;
  blocking-pass)   printf '## Issues\n- [BLOCKING] A real defect\n## Confidence\nHigh.\nVERDICT: pass\n===END===\n' > "$out" ;;
  dup-verdict)     printf '## Issues\n- [NON-BLOCKING] Minor\nVERDICT: fail\nVERDICT: pass\n===END===\n' > "$out" ;;
  *)               printf 'stub: bad mode %s\n' "$mode" >&2; exit 2 ;;
esac
EOS
chmod +x "$STUB"

new_case() { d="$SB/c$1"; rm -rf "$d"; mkdir -p "$d/plan" "$d/kit"; : > "$d/calls"; printf '%s\n' "$d"; }
plan()  { printf '%s\n' "$2" > "$1/plan/$3"; }
note()  { printf '%s=%s|%s\n' "$3" "$2" "$4" >> "$1/kit/model-blocks.env"; }
calls_of() { tr '\n' ' ' < "$1/calls" | sed 's/ *$//'; }
run_d() {
  d="$1"; shift
  ( cd "$SB/repo" &&
    env -u ORCA_KIT_HOME -u MODEL_PROFILE -u HERMES_PROFILE -u REPO_GUARD_PROJECT -u ORCA_AGENT_SESSION_ID \
        ORCA_KIT_PROFILE=subscriptions KIT_HOME="$d/kit" DELEGATE_TEST_RUN="$STUB" \
        DELEGATE_TIMEOUT=30 DELEGATE_NOW_EPOCH="$NOW" STUB_CALLS="$d/calls" STUB_PLAN="$d/plan" \
        STUB_SKILLS_OUT="$d/skills" HERMES_HOME="$SB/isolated-hermes" PATH="$SB/bin:$PATH" \
        "$DELEGATE" "$@" ) > "$d/stdout" 2> "$d/stderr"
}
crit() {
  d="$1"; shift
  ( cd "$SB/repo" &&
    env -u ORCA_KIT_HOME -u MODEL_PROFILE -u ORCA_AGENT_SESSION_ID ORCA_KIT_PROFILE=subscriptions \
        KIT_HOME="$d/kit" DELEGATE_TEST_RUN="$STUB" DELEGATE_NOW_EPOCH="$NOW" DELEGATE_TIMEOUT=30 \
        STUB_CALLS="$d/calls" STUB_PLAN="$d/plan" PATH="$SB/bin:$PATH" GEM_APP_OFF=0 \
        "$CRITIQUE" "$@" ) > "$d/out" 2>&1
}

say "=== Audit PR 1 Regression Tests (A01, A02, A03, A04) ==="

# ---------------------------------------------------------------------------
say ""
say "1. A01: G3 validates primary alias and enforces Opus-first on --star"
# ---------------------------------------------------------------------------
d1a="$(new_case 1a)"
run_d "$d1a" codex "critical test" --star --out out/a01a.md --task A01A --role dev; st=$?
ck "A01: non-G3 primary (codex) with --star and no fallback is refused before any call" "1|" "$st|$(calls_of "$d1a")"
ck_has "A01: refusal names G3 rule" "not G3-eligible" "$(cat "$d1a/stdout" "$d1a/stderr")"

d1b="$(new_case 1b)"
run_d "$d1b" codex "critical test" --star --fallback "claude" --out out/a01b.md --task A01B --role dev; st=$?
ck "A01: all-non-G3 --star chain is refused before any call" "1|" "$st|$(calls_of "$d1b")"

d1c="$(new_case 1c)"
run_d "$d1c" codex "critical test" --star --fallback "agy-opus" --out out/a01c.md --task A01C --role dev; st=$?
ck "A01: non-G3 primary in --star fallback chain is skipped; G3 Opus runs" "0|agy-opus" "$st|$(calls_of "$d1c")"

d1d="$(new_case 1d)"
run_d "$d1d" agy-neon "critical test" --star --out out/a01d.md --task A01D --role dev; st=$?
ck "A01: explicit agy-neon --star is refused while Opus routes are available" "1|" "$st|$(calls_of "$d1d")"
ck_has "A01: refusal names Opus-first rule" "Opus-first required" "$(cat "$d1d/stdout" "$d1d/stderr")"

d1e="$(new_case 1e)"
note "$d1e" "$((NOW + 900))" agy-claude none
note "$d1e" "$((NOW + 900))" claude none
run_d "$d1e" agy-neon "critical test" --star --out out/a01e.md --task A01E --role dev; st=$?
ck "A01: explicit agy-neon --star is allowed when all Opus routes are unavailable" "0|agy-neon" "$st|$(calls_of "$d1e")"

# ---------------------------------------------------------------------------
say ""
say "2. A02: critique rejects blocking+pass and duplicate/contradictory verdicts"
# ---------------------------------------------------------------------------
d2a="$(new_case 2a)"; plan "$d2a" blocking-pass codex
crit "$d2a" docs/ux/in.md --role dev --task A02A --review-of claude --only codex; st=$?
ck "A02: critique rejects VERDICT: pass when [BLOCKING] findings exist" "1|codex" "$st|$(calls_of "$d2a")"
ck_no "A02: rejected critique does not print READ FULL: no" "READ FULL: no" "$(cat "$d2a/out")"

d2b="$(new_case 2b)"; plan "$d2b" dup-verdict codex
crit "$d2b" docs/ux/in.md --role dev --task A02B --review-of claude --only codex; st=$?
ck "A02: critique rejects multiple/contradictory VERDICT lines" "1|codex" "$st|$(calls_of "$d2b")"

d2c="$(new_case 2c)"; plan "$d2c" pass codex
crit "$d2c" docs/ux/in.md --role dev --task A02C --review-of claude --only codex; st=$?
ck "A02: clean single VERDICT: pass with 0 blocking findings still passes" "0|codex" "$st|$(calls_of "$d2c")"
ck_has "A02: clean pass prints READ FULL: no" "READ FULL: no" "$(cat "$d2c/out")"

# ---------------------------------------------------------------------------
say ""
say "3. A03: parallel block_set / block_clear updates preserve all pool records"
# ---------------------------------------------------------------------------
all_five_ok=1
rename_errs=0
for rep in 1 2 3 4 5; do
  k3="$SB/k3_$rep"; mkdir -p "$k3"
  errf="$k3/err.log"
  (
    env -u ORCA_KIT_HOME KIT_HOME="$k3" DELEGATE_NOW_EPOCH="$NOW" bash -c '
      . "$1"
      block_set pool1 1800001000 t1 &
      block_set pool2 1800002000 t2 &
      block_set pool3 1800003000 t3 &
      block_set pool4 1800004000 t4 &
      block_set pool5 1800005000 t5 &
      wait
    ' _ "$LIB"
  ) 2>"$errf"
  cnt="$(grep -c '^pool[1-5]=' "$k3/model-blocks.env" 2>/dev/null || echo 0)"
  [ "$cnt" -eq 5 ] || all_five_ok=0
  [ -s "$errf" ] && rename_errs=$((rename_errs + 1))
done
ck "A03: 5 parallel block_set calls preserve all 5 pool records across 5 runs" "1|0" "$all_five_ok|$rename_errs"

k3c="$SB/k3_clear"; mkdir -p "$k3c"
printf 'pool1=1800001000|t1\npool2=1800002000|t2\npool3=1800003000|t3\npool4=1800004000|t4\npool5=1800005000|t5\n' > "$k3c/model-blocks.env"
env -u ORCA_KIT_HOME KIT_HOME="$k3c" DELEGATE_NOW_EPOCH="$NOW" bash -c '
  . "$1"
  block_clear pool2 &
  block_clear pool4 &
  wait
' _ "$LIB" 2>"$k3c/err.log"
rem="$(awk -F= '{print $1}' "$k3c/model-blocks.env" | sort | tr '\n' ' ' | sed 's/ $//')"
ck "A03: parallel block_clear removes only targeted pools and preserves the rest" "pool1 pool3 pool5|0" "$rem|$([ -s "$k3c/err.log" ] && echo 1 || echo 0)"

# ---------------------------------------------------------------------------
say ""
say "4. A04: --tier ui defaults role to UI (selects WORKER_SKILLS_UI, excludes ponytail)"
# ---------------------------------------------------------------------------
d4a="$(new_case 4a)"
run_d "$d4a" --tier ui "design a screen" --in docs/ux/in.md --out out/ui-summary.md --task A04A; st=$?
skills_ui="$(cat "$d4a/skills" 2>/dev/null || true)"
ck "A04: --tier ui runs without --role and succeeds" "0|gem-app-hydrogen" "$st|$(calls_of "$d4a")"
ck_has "A04: --tier ui exports UI design skills (impeccable)" "impeccable" "$skills_ui"
ck_no "A04: --tier ui excludes ponytail from DELEGATE_WORKER_SKILLS" "ponytail" "$skills_ui"
ck_has "A04: --tier ui logs step under UI role (not Dev)" "· ui (delegated) ·" "$(cat "$SB/repo/docs/logs/A04A.md")"

d4b="$(new_case 4b)"
run_d "$d4b" --tier ui "design a screen" --role dev --in docs/ux/in.md --out out/ui-override.md --task A04B; st=$?
skills_dev="$(cat "$d4b/skills" 2>/dev/null || true)"
ck "A04: explicit --role dev overrides --tier ui default" "0" "$st"
ck_has "A04: explicit --role dev exports ponytail" "ponytail" "$skills_dev"

say ""
say "=== Audit PR 1 results: passed=$PASS, failed=$FAIL ==="
[ "$FAIL" -eq 0 ]
