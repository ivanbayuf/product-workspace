#!/usr/bin/env bash
# Offline tests for delegate's ds-flash new-file policy guard (NFG-001).
# No model calls, no network. The stub that DELEGATE_TEST_RUN points at either
# edits a tracked file or creates a new one, in a throwaway git repo in a temp
# dir, so the guard's git snapshots see only the test repo.
#
# Run: bash global/bin/tests/test-delegate-newfile-guard.sh
set -u

HERE="$(cd "$(dirname "$0")" && pwd)"
WT="$(cd "$HERE/../../.." && pwd)"
DELEGATE="$WT/global/bin/delegate"
SB="$(mktemp -d "${TMPDIR:-/tmp}/nfg001-tests.XXXXXX")"
cleanup() { rm -rf "$SB"; }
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

begin_case() { CASE_N="$1"; CASE_DESC="$2"; CASE_FAIL=0; say ""; say "case $CASE_N: $CASE_DESC"; }
end_case() {
  if [ "$CASE_FAIL" -eq 0 ]; then printf '| %s | %s | pass |\n' "$CASE_N" "$CASE_DESC" >> "$ROWS"
  else printf '| %s | %s | FAIL (%s checks) |\n' "$CASE_N" "$CASE_DESC" "$CASE_FAIL" >> "$ROWS"; fi
}

: > "$ROWS"

REPO="$SB/repo"
mkdir -p "$REPO"
( cd "$REPO" && git init -q && git config user.email t@t.test && git config user.name t ) \
  || { say "cannot init the scratch git repo"; exit 2; }
printf 'original line\n' > "$REPO/tracked.txt"
( cd "$REPO" && git add tracked.txt && git commit -qm init )

# --- stub model runner: edits a tracked file or creates a new one, then writes
# --- a summary with the finish marker, like a real clean run would.
STUB="$SB/stub.sh"
cat > "$STUB" <<'EOS'
#!/usr/bin/env bash
alias_name="$1"; out="$2"
printf '%s\n' "$alias_name" >> "$STUB_CALLS"
IFS= read -r mode < "$STUB_PLAN/$alias_name" || mode=ok
case "$mode" in
  edit:*) printf 'stub edit by %s\n' "$alias_name" >> "${mode#edit:}" ;;
  new:*)  printf 'stub new file by %s\n' "$alias_name" > "${mode#new:}" ;;
esac
printf '# done\n\nThe step was completed.\n\n===END===\n' > "$out"
EOS
chmod +x "$STUB"

new_case() { # <n> -> prints the case dir
  d="$SB/c$1"; rm -rf "$d"; mkdir -p "$d/plan"; : > "$d/calls"; printf '%s\n' "$d"
}
plan() { printf '%s\n' "$2" > "$1/plan/$3"; }        # <dir> <mode> <alias>
calls_of() { tr '\n' ' ' < "$1/calls" | sed 's/ *$//'; }

run_d() { # <dir> <delegate args...>
  d="$1"; shift
  ( cd "$REPO" &&
    env -u ORCA_KIT_HOME -u HERMES_PROFILE -u HERMES_PROFILE_NAME -u HERMES_SESSION_PROFILE -u REPO_GUARD_PROJECT -u ORCA_AGENT_SESSION_ID \
        KIT_HOME="$d/kit" DELEGATE_TEST_RUN="$STUB" DELEGATE_TIMEOUT=10 \
        STUB_CALLS="$d/calls" STUB_PLAN="$d/plan" \
        "$DELEGATE" "$@" ) > "$d/stdout" 2> "$d/stderr"
}

say "=== NFG-001 ds-flash new-file guard tests (offline) ==="

# A: the stub modifies a tracked file; the guard must revert it and fail the step.
d="$(new_case A)"; plan "$d" "edit:$REPO/tracked.txt" ds-flash
run_d "$d" ds-flash "fix a bug" --out out/a.md --task NFG-A --edit --no-guard
st=$?
begin_case A "ds-flash edits a tracked file -> revert, non-zero exit, policy line"
ck "exit non-zero" "nonzero" "$( [ "$st" -ne 0 ] && echo nonzero || echo zero )"
ck "content restored to pre-run state" "original line" "$(cat "$REPO/tracked.txt")"
ck_has "output names the policy" "policy:" "$(cat "$d/stdout")"
ck_has "output names the modified file" "tracked.txt" "$(cat "$d/stdout")"
end_case

# B: the stub only creates a new file; that is exactly what ds-flash may do.
d="$(new_case B)"; plan "$d" "new:$REPO/newfile.txt" ds-flash
run_d "$d" ds-flash "build a new screen" --out out/b.md --task NFG-B --edit --no-guard
st=$?
begin_case B "ds-flash creates a new file -> exit 0, file survives"
ck "exit 0" 0 "$st"
ck "new file kept" "stub new file by ds-flash" "$(cat "$REPO/newfile.txt" 2>/dev/null)"
ck "answer kept" "ok" "$( [ -s "$REPO/out/b.md" ] && echo ok || echo missing )"
end_case

# C: same edit as A, but --allow-existing opts out of the guard.
d="$(new_case C)"; plan "$d" "edit:$REPO/tracked.txt" ds-flash
run_d "$d" ds-flash "fix a bug" --out out/c.md --task NFG-C --edit --no-guard --allow-existing
st=$?
begin_case C "ds-flash edits a tracked file with --allow-existing -> edit stands"
ck "exit 0" 0 "$st"
ck_has "edit kept" "stub edit by ds-flash" "$(cat "$REPO/tracked.txt")"
end_case

say ""
say "=== results ==="
cat "$ROWS"
say ""
say "checks passed: $PASS, failed: $FAIL"
if [ "$FAIL" -eq 0 ]; then say "ALL CASES PASS"; exit 0; else say "FAILURES PRESENT"; exit 1; fi
