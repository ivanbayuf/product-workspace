#!/usr/bin/env bash
# Offline tests for delegate's ds-flash new-file policy guard (NFG-001).
# No model calls, no network. The stub that DELEGATE_TEST_RUN points at either
# edits a tracked file or creates a new one, in a throwaway git repo in a temp
# dir, so the guard's git snapshots see only the test repo.
#
# Run: bash global/bin/tests/test-delegate-newfile-guard.sh
set -u
export ORCA_KIT_PROFILE=legacy  # existing new-file guard fixtures use ds-flash

HERE="$(cd "$(dirname "$0")" && pwd)"
WT="$(cd "$HERE/../../.." && pwd)"
DELEGATE="$WT/global/bin/delegate"
SB="$(mktemp -d "${TMPDIR:-/tmp}/nfg001-tests.XXXXXX")"
# TMPDIR may sit inside a git repo (e.g. ~/.hermes); keep git from discovering it above the fixtures.
export GIT_CEILING_DIRECTORIES="$SB"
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
  staged_fail:*)
    f="${mode#staged_fail:}"
    printf 'stub staged fail by %s\n' "$alias_name" >> "$f"
    git add "$f"
    printf '# done\n\n===END===\n' > "$out"
    exit 1
    ;;
  staged_ok:*)
    f="${mode#staged_ok:}"
    printf 'stub staged ok by %s\n' "$alias_name" >> "$f"
    git add "$f"
    ;;
  rename:*)
    src="${mode#rename:}"
    dst="${src%/*}/renamed.txt"
    git mv "$src" "$dst"
    ;;
  dir_replace:*)
    f="${mode#dir_replace:}"
    rm -f "$f" && mkdir -p "$f" && printf 'keep\n' > "$f/sub"
    ;;
  lock_edit:*)
    f="${mode#lock_edit:}"
    printf 'stub edit by %s\n' "$alias_name" >> "$f"
    touch "${f%/*}/.git/index.lock"
    ;;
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

# D: non-zero exit after staged edit -> guard still reverts from HEAD and removes --out.
( cd "$REPO" && git checkout -q -- tracked.txt )
d="$(new_case D)"; plan "$d" "staged_fail:$REPO/tracked.txt" ds-flash
run_d "$d" ds-flash "fix a bug" --out out/d.md --task NFG-D --edit --no-guard
st=$?
begin_case D "ds-flash exits non-zero after staged edit -> reverted from HEAD, --out removed"
ck "exit non-zero" "nonzero" "$( [ "$st" -ne 0 ] && echo nonzero || echo zero )"
ck "content restored to HEAD" "original line" "$(cat "$REPO/tracked.txt")"
ck "index clean" "" "$(git -C "$REPO" status --porcelain tracked.txt)"
ck "--out removed" "missing" "$( [ -e "$REPO/out/d.md" ] && echo exists || echo missing )"
end_case

# E: exit 0 after staged edit -> guard restores from HEAD and removes --out on policy failure.
d="$(new_case E)"; plan "$d" "staged_ok:$REPO/tracked.txt" ds-flash
run_d "$d" ds-flash "fix a bug" --out out/e.md --task NFG-E --edit --no-guard
st=$?
begin_case E "ds-flash exits 0 after staged edit -> restored from HEAD, --out removed"
ck "exit non-zero" "nonzero" "$( [ "$st" -ne 0 ] && echo nonzero || echo zero )"
ck "content restored to HEAD" "original line" "$(cat "$REPO/tracked.txt")"
ck "index clean" "" "$(git -C "$REPO" status --porcelain tracked.txt)"
ck "--out removed" "missing" "$( [ -e "$REPO/out/e.md" ] && echo exists || echo missing )"
end_case

# F: staged rename -> step fails with policy error, files untouched, --out removed.
d="$(new_case F)"; plan "$d" "rename:$REPO/tracked.txt" ds-flash
run_d "$d" ds-flash "fix a bug" --out out/f.md --task NFG-F --edit --no-guard
st=$?
begin_case F "ds-flash stages rename -> fails with policy error, files untouched"
ck "exit non-zero" "nonzero" "$( [ "$st" -ne 0 ] && echo nonzero || echo zero )"
ck_has "policy error shown" "ds-flash renamed or copied tracked files; nothing reverted, check git status" "$(cat "$d/stdout")"
ck "renamed target untouched" "exists" "$( [ -e "$REPO/renamed.txt" ] && echo exists || echo missing )"
ck "old file still absent" "missing" "$( [ -e "$REPO/tracked.txt" ] && echo exists || echo missing )"
ck "--out removed" "missing" "$( [ -e "$REPO/out/f.md" ] && echo exists || echo missing )"
end_case
( cd "$REPO" && git reset -q HEAD -- tracked.txt renamed.txt && rm -f renamed.txt && git checkout -q -- tracked.txt )

# G: --fallback path with policy violation and no remaining fallback -> dispose_failed removes --out.
d="$(new_case G)"; plan "$d" "staged_ok:$REPO/tracked.txt" ds-flash
run_d "$d" ds-flash "fix a bug" --out out/g.md --task NFG-G --edit --no-guard --fallback ds-flash
st=$?
begin_case G "ds-flash --fallback policy failure with no fallback left -> parked, --out removed"
ck "exit non-zero" "nonzero" "$( [ "$st" -ne 0 ] && echo nonzero || echo zero )"
ck "content restored to HEAD" "original line" "$(cat "$REPO/tracked.txt")"
ck "--out removed" "missing" "$( [ -e "$REPO/out/g.md" ] && echo exists || echo missing )"
end_case

# H: nf_revert fails (.git/index.lock blocks git restore/checkout) -> step fails and reports revert failure.
d="$(new_case H)"; plan "$d" "lock_edit:$REPO/tracked.txt" ds-flash
run_d "$d" ds-flash "fix a bug" --out out/h.md --task NFG-H --edit --no-guard
st=$?
rm -f "$REPO/.git/index.lock"
begin_case H "nf_revert fails -> step fails and reports revert failure"
ck "exit non-zero" "nonzero" "$( [ "$st" -ne 0 ] && echo nonzero || echo zero )"
ck_has "reports revert failure" "Revert failed (check git status)" "$(cat "$d/stdout")"
ck "--out removed" "missing" "$( [ -e "$REPO/out/h.md" ] && echo exists || echo missing )"
end_case
( cd "$REPO" && git checkout -q -- tracked.txt )

say ""
say "=== results ==="
cat "$ROWS"
say ""
say "checks passed: $PASS, failed: $FAIL"
if [ "$FAIL" -eq 0 ]; then say "ALL CASES PASS"; exit 0; else say "FAILURES PRESENT"; exit 1; fi
