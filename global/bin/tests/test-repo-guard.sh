#!/usr/bin/env bash
set -u

HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../../.." && pwd)"
GUARD="$ROOT/global/bin/repo-guard"

BASE="$(mktemp -d)"
# TMPDIR may sit inside a git repo (e.g. ~/.hermes); keep git from discovering it above the fixtures.
export GIT_CEILING_DIRECTORIES="$BASE"
cleanup() { rm -rf "$BASE"; }
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

unset ORCA_AGENT_SESSION_ID
export HOME="$BASE/home"
export HERMES_HOME="$BASE/hermes"
export GIT_AUTHOR_NAME="repo-guard test"
export GIT_AUTHOR_EMAIL="test@example.invalid"
export GIT_COMMITTER_NAME="repo-guard test"
export GIT_COMMITTER_EMAIL="test@example.invalid"
export GIT_CONFIG_NOSYSTEM=1
export LC_ALL=C
mkdir -p "$HOME" "$HERMES_HOME/profiles" "$BASE/bin" "$BASE/outdir"

STUB_GH="$BASE/bin/gh"
cat > "$STUB_GH" <<'EOS'
#!/usr/bin/env bash
# argv: gh repo view <slug> --json ... ; slug is $3 so identity is testable
mode="${GH_MODE:-ok}"
if [ "$mode" = "fail" ]; then
  printf 'Could not resolve to a Repository\n' >&2
  exit 1
fi
if [ "$mode" = "mismatch" ]; then
  printf '{"nameWithOwner":"acme/other","defaultBranchRef":{"name":"main"}}\n'
  exit 0
fi
if [ "$mode" = "badjson" ]; then
  printf 'not json at all\n'
  exit 0
fi
if [ "$mode" = "network" ]; then
  printf 'gh: request failed: dial tcp: lookup api.github.com: no such host\n' >&2
  exit 1
fi
if [ "$mode" = "hostnotfound" ]; then
  printf 'gh: dial tcp: host not found\n' >&2
  exit 1
fi
printf '{"nameWithOwner":"%s","defaultBranchRef":{"name":"main"}}\n' "$3"
EOS
chmod +x "$STUB_GH"
export PATH="$BASE/bin:$PATH"

CASE=0
FAILED=0
CASE_FAILS=""
RC=0
OUT=""
ERR=""
COMBINED=""

begin_case() {
  CASE=$((CASE + 1))
  CASE_FAILS=""
}

end_case() {
  if [ -z "$CASE_FAILS" ]; then
    printf 'ok %d - %s\n' "$CASE" "$1"
  else
    FAILED=$((FAILED + 1))
    printf 'not ok %d - %s\n' "$CASE" "$1"
    printf '%s' "$CASE_FAILS"
  fi
}

note_fail() {
  CASE_FAILS="${CASE_FAILS}    $1
"
}

assert_rc() {
  if [ "$RC" -eq "$1" ]; then
    return 0
  fi
  note_fail "expected exit $1, got $RC"
}

assert_has() {
  case "$OUT" in
    *"$1"*) return 0 ;;
    *) note_fail "missing '$1' in stdout: $OUT" ;;
  esac
}

assert_not_has() {
  case "$OUT" in
    *"$1"*) note_fail "unexpected '$1' in stdout: $OUT" ;;
    *) return 0 ;;
  esac
}

assert_err() {
  case "$ERR" in
    *"$1"*) return 0 ;;
    *) note_fail "missing '$1' in stderr: $ERR" ;;
  esac
}

run() {
  local dir="$1"
  shift
  ( cd "$dir" && "$GUARD" "$@" ) >"$BASE/out" 2>"$BASE/err"
  RC=$?
  OUT="$(<"$BASE/out")"
  ERR="$(<"$BASE/err")"
  COMBINED="$OUT
$ERR"
}

run_env() {
  local dir="$1"
  local assignment="$2"
  shift 2
  ( cd "$dir" && env "$assignment" "$GUARD" "$@" ) >"$BASE/out" 2>"$BASE/err"
  RC=$?
  OUT="$(<"$BASE/out")"
  ERR="$(<"$BASE/err")"
  COMBINED="$OUT
$ERR"
}

run_env_u() {
  local dir="$1"
  local assignment="$2"
  shift 2
  ( cd "$dir" && env -u HERMES_PROFILE -u HERMES_PROFILE_NAME -u HERMES_SESSION_PROFILE "$assignment" "$GUARD" "$@" ) \
    >"$BASE/out" 2>"$BASE/err"
  RC=$?
  OUT="$(<"$BASE/out")"
  ERR="$(<"$BASE/err")"
  COMBINED="$OUT
$ERR"
}

profile_root() {
  printf '%s/profiles/%s' "$HERMES_HOME" "$1"
}

binding_file() {
  if [ "$1" = "default" ]; then
    printf '%s/project.yaml' "$HERMES_HOME"
  else
    printf '%s/project.yaml' "$(profile_root "$1")"
  fi
}

make_profile() {
  mkdir -p "$(profile_root "$1")"
}

make_repo() {
  local path="$1"
  local origin="$2"
  local branch="${3:-main}"
  mkdir -p "$path"
  git -C "$path" init -q -b "$branch"
  git -C "$path" remote add origin "$origin"
  git -C "$path" commit -q --allow-empty -m init
}

make_unborn_repo() {
  local path="$1"
  local origin="$2"
  local branch="${3:-main}"
  mkdir -p "$path"
  git -C "$path" init -q -b "$branch"
  git -C "$path" remote add origin "$origin"
}

write_projects() {
  local profile="$1"
  local active="${2:-}"
  local file
  file="$(binding_file "$profile")"
  mkdir -p "$(dirname "$file")"
  printf 'schema_version: 2\n' > "$file"
  if [ -n "$active" ]; then
    printf 'active: %s\n' "$active" >> "$file"
  fi
  printf 'projects:\n' >> "$file"
  local slug repo workdir status
  while IFS='|' read -r slug repo workdir status; do
    [ -z "$slug" ] && continue
    printf '  %s:\n' "$slug" >> "$file"
    printf '    github_repo: %s\n' "$repo" >> "$file"
    printf '    default_branch: main\n' >> "$file"
    printf '    workdir: %s\n' "$workdir" >> "$file"
    printf '    status: %s\n' "$status" >> "$file"
    printf '    verified_at: 2026-11-30T09:15:00+07:00\n' >> "$file"
    printf '    verified_by: gh repo view\n' >> "$file"
  done
}

file_hash() {
  sha256sum "$1" | awk '{print $1}'
}

tree_hash() {
  ( cd "$1" && find . -type f -print0 | sort -z | xargs -0 sha256sum )
}

extract_block() {
  local file="$1"
  local slug="$2"
  awk -v s="$slug" '
    $0 ~ "^  " s ":$" { inside = 1; print; next }
    inside && /^  [a-zA-Z0-9._-]+:$/ { exit }
    inside { print }
  ' "$file"
}

begin_case
make_profile c1
run "$BASE" check --profile c1 --scan-root "$BASE/none"
assert_rc 2
assert_has "c1"
assert_has "repo-guard bind --profile c1"
end_case "unbound profile exits 2 and names the bind command"

begin_case
repo="$BASE/c2/app"
make_repo "$repo" "https://github.com/acme/app.git"
make_profile c2
printf 'app|https://github.com/acme/app.git|%s|verified\n' "$repo" | write_projects c2 app
run "$BASE" check --profile c2 --scan-root "$BASE/none"
assert_rc 0
assert_has "bound: app https://github.com/acme/app.git -> $repo"
end_case "bound clean checkout with https origin exits 0"

begin_case
repo="$BASE/c3/app"
make_repo "$repo" "git@github.com:acme/app.git"
make_profile c3
printf 'app|https://github.com/acme/app.git|%s|verified\n' "$repo" | write_projects c3 app
run "$BASE" check --profile c3 --scan-root "$BASE/none"
assert_rc 0
end_case "git@ origin matches https binding after normalization"

begin_case
repo="$BASE/c4/app"
make_repo "$repo" "https://github.com/evil/other.git"
make_profile c4
printf 'app|https://github.com/acme/app.git|%s|verified\n' "$repo" | write_projects c4 app
run "$BASE" check --profile c4 --scan-root "$BASE/none"
assert_rc 3
assert_has "https://github.com/acme/app.git"
assert_has "https://github.com/evil/other.git"
end_case "wrong origin exits 3 and shows expected and actual"

begin_case
repo="$BASE/c5/app"
make_repo "$repo" "https://github.com/acme/app.git"
mkdir -p "$repo/sub"
make_profile c5
printf 'app|https://github.com/acme/app.git|%s|verified\n' "$repo/sub" | write_projects c5 app
run "$BASE" check --profile c5 --scan-root "$BASE/none"
assert_rc 5

parent="$BASE/c5/parent"
make_repo "$parent/app" "https://github.com/acme/app.git"
make_profile c5b
printf 'app|https://github.com/acme/app.git|%s|verified\n' "$parent" | write_projects c5b app
run "$BASE" check --profile c5b --scan-root "$BASE/none"
assert_rc 5
end_case "subdirectory or enclosing repo workdir exits 5"

begin_case
root="$BASE/c6/root"
repo="$root/app"
make_repo "$repo" "https://github.com/acme/app.git"
make_repo "$root/app-copy" "https://github.com/acme/app.git"
make_profile c6
printf 'app|https://github.com/acme/app.git|%s|verified\n' "$repo" | write_projects c6 app
run "$BASE" check --profile c6 --scan-root "$root"
assert_rc 4
assert_has "$root/app-copy"
end_case "duplicate clone of the same origin exits 4 and lists the sibling"

begin_case
root="$BASE/c6w/root"
repo="$root/app"
make_repo "$repo" "https://github.com/acme/app.git"
git -C "$repo" commit -q --allow-empty -m wt
git -C "$repo" worktree add -q "$root/app-wt" -b wt
make_profile c6w
printf 'app|https://github.com/acme/app.git|%s|verified\n' "$repo" | write_projects c6w app
run "$BASE" check --profile c6w --scan-root "$root"
assert_rc 0
printf 'app|https://github.com/acme/app.git|%s|verified\n' "$root/app-wt" | write_projects c6w app
run "$BASE" check --profile c6w --scan-root "$root"
assert_rc 0
end_case "a worktree sharing the git common dir is not a duplicate clone"

begin_case
root="$BASE/c7/root"
repo="$root/app"
make_repo "$repo" "https://github.com/acme/app.git"
make_repo "$root/app-copy" "https://github.com/acme/app.git"
mkdir -p "$root/notagitfolder"
make_profile c7
printf 'app|https://github.com/acme/app.git|%s|verified\n' "$repo" | write_projects c7 app
run "$BASE" check --profile c7 --scan-root "$root"
assert_rc 4
assert_has "$root/app-copy"
assert_not_has "notagitfolder"
assert_not_has "at $repo (branch"
run "$BASE" check --profile c7 --scan-root "$BASE/c7/empty"
assert_rc 0
assert_not_has "$root/app-copy"
end_case "duplicate scan ignores bound workdir and non-git dirs and honors --scan-root"

begin_case
workdir="$BASE/c8/plain"
mkdir -p "$workdir"
make_profile c8
printf 'app|https://github.com/acme/app.git|%s|verified\n' "$workdir" | write_projects c8 app
run "$BASE" check --profile c8 --scan-root "$BASE/none"
assert_rc 3
assert_has "not a git checkout"
end_case "workdir that is not a git checkout exits 3"

begin_case
repo="$BASE/c9/repo"
make_repo "$repo" "https://github.com/acme/missing.git"
make_profile c9
file="$(binding_file c9)"
GH_MODE=fail run "$BASE" bind --profile c9 --project app --repo "https://github.com/acme/missing.git" --workdir "$repo"
assert_rc 7
if [ -e "$file" ]; then
  note_fail "binding file was written on gh failure"
fi
end_case "bind refuses when gh cannot see the repo and writes nothing"

begin_case
repo="$BASE/c10/repo"
make_repo "$repo" "https://github.com/acme/other.git"
make_profile c10
file="$(binding_file c10)"
run "$BASE" bind --profile c10 --project app --repo "https://github.com/acme/app.git" --workdir "$repo"
assert_rc 3
if [ -e "$file" ]; then
  note_fail "binding file was written when workdir origin differed"
fi
end_case "bind refuses a workdir whose origin differs from the requested repo"

begin_case
repo="$BASE/c11/repo"
make_repo "$repo" "https://github.com/acme/app.git"
make_profile c11
file="$(binding_file c11)"
run "$BASE" bind --profile c11 --project app --repo "https://github.com/acme/app.git" --workdir "$repo" --default-branch main
assert_rc 0
before="$(file_hash "$file")"
run "$BASE" bind --profile c11 --project app --repo "https://github.com/acme/app.git" --workdir "$repo" --default-branch dev
assert_rc 8
after="$(file_hash "$file")"
if [ "$before" != "$after" ]; then
  note_fail "binding changed when a second bind was refused"
fi
run "$BASE" bind --profile c11 --project app --repo "https://github.com/acme/app.git" --workdir "$repo" --default-branch dev --force
assert_rc 0
if ! grep -q 'default_branch: dev' "$file"; then
  note_fail "forced bind did not overwrite default_branch"
fi
end_case "bind twice refuses without --force and overwrites with --force"

begin_case
make_profile c12
run "$BASE" bind --profile c12 --project newapp --pending
assert_rc 0
run "$BASE" check --profile c12 --scan-root "$BASE/none"
assert_rc 2
assert_has "Product framing only"
end_case "bind --pending then check exits 2 with Product framing only"

begin_case
repo="$BASE/c13/repo"
make_repo "$repo" "https://github.com/acme/app.git"
make_profile c13
file="$(binding_file c13)"
run "$BASE" bind --profile c13 --project app --repo "https://github.com/acme/app.git" --workdir "$repo" --default-branch main
assert_rc 0
if python3 -c 'import yaml' >/dev/null 2>&1; then
  if ! python3 - "$file" <<'PY'
import sys
import yaml

with open(sys.argv[1], "r", encoding="utf-8") as handle:
    data = yaml.safe_load(handle)
assert data["schema_version"] == 2
entry = data["projects"]["app"]
for key in ("github_repo", "default_branch", "workdir", "status", "verified_at", "verified_by"):
    assert key in entry, key
PY
  then
    note_fail "written binding did not parse as schema_version 2 YAML"
  fi
else
  grep -q 'schema_version: 2' "$file" || note_fail "missing schema_version 2"
  grep -q '^projects:' "$file" || note_fail "missing projects map"
  grep -q '^  app:' "$file" || note_fail "missing project slug"
  for key in github_repo default_branch workdir status verified_at verified_by; do
    grep -q "^    $key:" "$file" || note_fail "missing $key"
  done
fi
if grep -qiE 'token|password|secret' "$file"; then
  note_fail "written binding contains a forbidden word"
fi
end_case "written binding is schema_version 2 with per-slug keys and no secrets"

begin_case
root="$BASE/c14/root"
repo="$root/app"
make_repo "$repo" "https://github.com/acme/app.git"
make_profile c14
printf 'app|https://github.com/acme/app.git|%s|verified\n' "$repo" | write_projects c14 app
before="$(tree_hash "$root")"
binding_before="$(file_hash "$(binding_file c14)")"
run "$BASE" check --profile c14 --scan-root "$BASE/none"
assert_rc 0
after="$(tree_hash "$root")"
binding_after="$(file_hash "$(binding_file c14)")"
if [ "$before" != "$after" ]; then
  note_fail "check changed the fixture tree"
fi
if [ "$binding_before" != "$binding_after" ]; then
  note_fail "check changed the binding file"
fi
end_case "check writes nothing; fixture tree hash is identical before and after"

begin_case
root="$BASE/c15/root"
hb="$root/heartbreak-recovery"
vt="$root/voice-transcriber"
make_repo "$hb" "https://github.com/acme/heartbreak-recovery.git" "heartbreak-recovery"
make_repo "$vt" "https://github.com/acme/voice-transcriber.git" "heartbreak-recovery"
make_repo "$root/hb-copy" "https://github.com/acme/heartbreak-recovery.git" "heartbreak-recovery"
make_repo "$root/vt-copy" "https://github.com/acme/voice-transcriber.git" "heartbreak-recovery"
make_profile c15
printf '%s\n%s\n' \
  "heartbreak-recovery|https://github.com/acme/heartbreak-recovery.git|$hb|verified" \
  "voice-transcriber|https://github.com/acme/voice-transcriber.git|$vt|verified" | write_projects c15 heartbreak-recovery
run "$BASE" check --profile c15 --project heartbreak-recovery --scan-root "$root"
assert_rc 4
assert_has "$root/hb-copy"
run "$BASE" check --profile c15 --project voice-transcriber --scan-root "$root"
assert_rc 4
assert_has "$root/vt-copy"
end_case "same branch name with different origins and second clones exits 4"

begin_case
root="$BASE/c16/root"
repo="$root/app"
make_repo "$repo" "https://github.com/acme/app.git"
make_repo "$root/app-copy" "https://github.com/acme/app.git"
make_profile c16
printf 'app|https://github.com/acme/app.git|%s|verified\n' "$repo" | write_projects c16 app
run "$BASE" check --profile c16 --project app --scan-root "$root" --json
assert_rc 4
if ! python3 -m json.tool "$BASE/out" >/dev/null 2>&1; then
  note_fail "--json output is not valid JSON"
fi
if ! python3 - "$BASE/out" <<'PY'
import json
import sys

with open(sys.argv[1], "r", encoding="utf-8") as handle:
    data = json.load(handle)
assert data["code"] == 4
assert isinstance(data["duplicates"], list) and data["duplicates"]
PY
then
  note_fail "--json output lacks code 4 or duplicates"
fi
end_case "--json output parses and carries code and duplicates"

begin_case
root="$BASE/c17/repos"
ra="$root/alpha"
rb="$root/beta"
rc="$root/gamma"
make_repo "$ra" "https://github.com/acme/alpha.git"
make_repo "$rb" "https://github.com/acme/beta.git"
make_repo "$rc" "https://github.com/acme/gamma.git"
make_profile c17
printf '%s\n%s\n%s\n' \
  "alpha|https://github.com/acme/alpha.git|$ra|verified" \
  "beta|https://github.com/acme/beta.git|$rb|verified" \
  "gamma|https://github.com/acme/gamma.git|$rc|verified" | write_projects c17 alpha
run "$BASE" check --profile c17 --project alpha --scan-root "$BASE/c17/empty"
assert_rc 0
run "$BASE" check --profile c17 --project beta --scan-root "$BASE/c17/empty"
assert_rc 0
run "$BASE" check --profile c17 --project gamma --scan-root "$BASE/c17/empty"
assert_rc 0
printf '%s\n%s\n%s\n' \
  "alpha|https://github.com/acme/alpha.git|$ra|verified" \
  "beta|https://github.com/acme/beta.git|$rb|verified" \
  "gamma|https://github.com/acme/wrong.git|$rc|verified" | write_projects c17 alpha
run "$BASE" check --profile c17 --project gamma --scan-root "$BASE/c17/empty"
assert_rc 3
end_case "three slugs check each correct checkout and a crossed origin exits 3"

begin_case
root="$BASE/c18/repos"
ra="$root/alpha"
rb="$root/beta"
rc="$root/gamma"
make_repo "$ra" "https://github.com/acme/alpha.git"
make_repo "$rb" "https://github.com/acme/beta.git"
make_repo "$rc" "https://github.com/acme/gamma.git"
make_profile c18
printf '%s\n%s\n%s\n' \
  "alpha|https://github.com/acme/alpha.git|$ra|verified" \
  "beta|https://github.com/acme/beta.git|$rb|verified" \
  "gamma|https://github.com/acme/gamma.git|$rc|verified" | write_projects c18 ""
run "$BASE" check --profile c18 --scan-root "$BASE/c18/empty"
assert_rc 2
assert_has "ambiguous project"
assert_has "available: alpha"
assert_has "available: beta"
assert_has "available: gamma"
assert_has "$ra"
assert_has "$rb"
assert_has "$rc"
end_case "three slugs with no active or cwd match exits 2 and lists all three"

begin_case
root="$BASE/c19/repos"
ra="$root/alpha"
rb="$root/beta"
rc="$root/gamma"
make_repo "$ra" "https://github.com/acme/alpha.git"
make_repo "$rb" "https://github.com/acme/beta.git"
make_repo "$rc" "https://github.com/acme/gamma.git"
make_profile c19
printf '%s\n%s\n%s\n' \
  "alpha|https://github.com/acme/alpha.git|$ra|verified" \
  "beta|https://github.com/acme/beta.git|$rb|verified" \
  "gamma|https://github.com/acme/gamma.git|$rc|verified" | write_projects c19 ""
run "$rb" check --profile c19 --scan-root "$BASE/c19/empty"
assert_rc 0
assert_has "bound: beta"
run_env "$BASE" "REPO_GUARD_PROJECT=beta" check --profile c19 --scan-root "$BASE/c19/empty"
assert_rc 0
assert_has "bound: beta"
end_case "cwd inside a workdir or REPO_GUARD_PROJECT resolves the slug"

begin_case
root="$BASE/c20/repos"
ra="$root/alpha"
rb="$root/beta"
rc="$root/gamma"
make_repo "$ra" "https://github.com/acme/alpha.git"
make_repo "$rb" "https://github.com/acme/beta.git"
make_repo "$rc" "https://github.com/acme/gamma.git"
make_profile c20
file="$(binding_file c20)"
run "$BASE" bind --profile c20 --project alpha --repo "https://github.com/acme/alpha.git" --workdir "$ra"
assert_rc 0
alpha_before="$(extract_block "$file" alpha)"
run "$BASE" bind --profile c20 --project beta --repo "https://github.com/acme/beta.git" --workdir "$rb"
assert_rc 0
alpha_after="$(extract_block "$file" alpha)"
if [ "$alpha_before" != "$alpha_after" ]; then
  note_fail "first slug changed when a second slug was bound"
fi
if ! grep -q '^active: alpha$' "$file"; then
  note_fail "active changed without --set-active"
fi
run "$BASE" bind --profile c20 --project gamma --repo "https://github.com/acme/gamma.git" --workdir "$rc" --set-active
assert_rc 0
if ! grep -q '^active: gamma$' "$file"; then
  note_fail "--set-active did not change active"
fi
if ! grep -q '^  alpha:$' "$file" || ! grep -q '^  beta:$' "$file"; then
  note_fail "binding a third slug lost an earlier slug"
fi
end_case "bind adds one slug, preserves others and active unless --set-active"

begin_case
root="$BASE/c21/root"
repo="$root/app"
make_repo "$repo" "https://github.com/acme/legacy.git"
make_profile c21
file="$(binding_file c21)"
cat > "$file" <<EOF
schema_version: 1
project: legacyapp
github_repo: https://github.com/acme/legacy.git
default_branch: main
workdir: $repo
status: verified
verified_at: 2026-11-30T09:15:00+07:00
verified_by: gh repo view
EOF
before="$(file_hash "$file")"
run "$BASE" check --profile c21 --project legacyapp --scan-root "$BASE/c21/empty"
assert_rc 0
after="$(file_hash "$file")"
if [ "$before" != "$after" ]; then
  note_fail "legacy schema_version 1 file was rewritten by check"
fi
end_case "legacy schema_version 1 file checks and stays byte-identical"

begin_case
root="$BASE/c22"
make_profile c22
printf '%s\n%s\n%s\n' \
  "alpha|https://github.com/acme/alpha.git|$root/alpha|verified" \
  "beta|https://github.com/acme/beta.git|$root/beta|verified" \
  "gamma|https://github.com/acme/gamma.git|$root/gamma|verified" | write_projects c22 alpha
file="$(binding_file c22)"
run "$BASE" unbind --profile c22 --project beta
assert_rc 0
if grep -q '^  beta:$' "$file"; then
  note_fail "unbind did not remove beta"
fi
if ! grep -q '^  alpha:$' "$file" || ! grep -q '^  gamma:$' "$file"; then
  note_fail "unbind removed a slug other than beta"
fi
make_profile c22b
printf '%s\n' "solo|https://github.com/acme/solo.git|$root/solo|verified" | write_projects c22b solo
solo_file="$(binding_file c22b)"
solo_before="$(file_hash "$solo_file")"
run "$BASE" unbind --profile c22b --project solo
assert_rc 6
solo_after="$(file_hash "$solo_file")"
if [ "$solo_before" != "$solo_after" ]; then
  note_fail "refused unbind changed the binding file"
fi
end_case "unbind removes one slug and refuses the last without --force"

begin_case
repo="$BASE/c23/repo"
make_repo "$repo" "https://github.com/acme/app.git"
git -C "$repo" remote set-url --push origin "https://github.com/acme/EVIL-OTHER-REPO.git"
make_profile c23
printf 'app|https://github.com/acme/app.git|%s|verified\n' "$repo" | write_projects c23 app
run "$BASE" check --profile c23 --scan-root "$BASE/none"
assert_rc 3
assert_has "push URL"
assert_has "EVIL-OTHER-REPO"
end_case "mismatched remote.origin.pushurl exits 3 and names the push URL"

begin_case
repo="$BASE/c24/repo"
make_repo "$repo" "https://github.com/acme/app.git"
git -C "$repo" config 'url.https://github.com/EVIL/.pushInsteadOf' 'https://github.com/acme/'
make_profile c24
printf 'app|https://github.com/acme/app.git|%s|verified\n' "$repo" | write_projects c24 app
run "$BASE" check --profile c24 --scan-root "$BASE/none"
assert_rc 3
assert_has "push URL"
assert_has "EVIL"
end_case "pushInsteadOf rewriting the push URL to another repo exits 3"

begin_case
repo="$BASE/c25/repo"
make_repo "$repo" "https://github.com/acme/app.git"
make_profile c25
file="$(binding_file c25)"
run "$BASE" bind --profile c25 --project app --repo "https://user:ghp_SECRETTOKEN@github.com/acme/app.git" --workdir "$repo"
assert_rc 0
assert_not_has "SECRETTOKEN"
assert_not_has "user@"
if grep -q 'SECRETTOKEN' "$file"; then
  note_fail "token persisted into project.yaml"
fi
if grep -Eq 'https://[^ ]*@github' "$file"; then
  note_fail "userinfo persisted into project.yaml"
fi
if ! grep -q 'github_repo: https://github.com/acme/app.git$' "$file"; then
  note_fail "binding does not store the stripped repo URL"
fi
run "$BASE" check --profile c25 --scan-root "$BASE/none"
assert_rc 0
assert_not_has "SECRETTOKEN"
end_case "bind with a token in --repo stores no userinfo and check still exits 0"

begin_case
repo="$BASE/c26/repo"
make_repo "$repo" "https://github.com/acme/app.git"
make_profile c26
file="$(binding_file c26)"
GH_MODE=mismatch run "$BASE" bind --profile c26 --project app --repo "https://github.com/acme/app.git" --workdir "$repo"
assert_rc 7
if [ -e "$file" ]; then
  note_fail "binding file written despite nameWithOwner mismatch"
fi
end_case "gh stub returning a mismatched nameWithOwner makes bind exit 7 and write nothing"

begin_case
repo="$BASE/c27/repo"
make_repo "$repo" "https://github.com/acme/app.git"
make_profile c27
file="$(binding_file c27)"
GH_MODE=network run "$BASE" bind --profile c27 --project app --repo "https://github.com/acme/app.git" --workdir "$repo"
assert_rc 6
if [ "$RC" -eq 7 ]; then
  note_fail "network failure was misclassified as repo-does-not-exist"
fi
if [ -e "$file" ]; then
  note_fail "binding file written despite gh network failure"
fi
end_case "gh network failure exits 6, not 7"

begin_case
repo="$BASE/c28/repo"
make_repo "$repo" "https://github.com/acme/app.git"
make_profile c28
file="$(binding_file c28)"
GH_MODE=badjson run "$BASE" bind --profile c28 --project app --repo "https://github.com/acme/app.git" --workdir "$repo"
assert_rc 6
if [ -e "$file" ]; then
  note_fail "binding file written despite invalid gh JSON"
fi
end_case "gh printing garbage JSON on exit 0 makes bind exit 6"

begin_case
make_profile c29
bind_as() {
  local origin="$1"
  local dir="$BASE/c29/$2"
  make_repo "$dir" "$origin"
  printf 'app|https://github.com/acme/app.git|%s|verified\n' "$dir" | write_projects "c29-$2" app
  run "$BASE" check --profile "c29-$2" --scan-root "$BASE/none"
}
bind_as "https://github.com/acme/app" "httpsnogit"
assert_rc 0
bind_as "git@github.com:acme/app.git" "scpwithgit"
assert_rc 0
bind_as "git@github.com:acme/app" "scpnogit"
assert_rc 0
bind_as "ssh://git@github.com/acme/app.git" "sshplain"
assert_rc 0
bind_as "ssh://git@github.com:22/acme/app.git" "sshport"
assert_rc 0
bind_as "https://github.com/acme/app/" "trailingslash"
assert_rc 0
bind_as "https://GitHub.com/acme/app.git" "upperhost"
assert_rc 0
bind_as "https://github.com/Acme/App.git" "mixedcase"
assert_rc 0
dir="$BASE/c29/wsws"
make_repo "$dir" "https://github.com/acme/app.git"
sed -i 's|\turl = .*|\turl = "https://github.com/acme/app.git "|' "$dir/.git/config"
printf 'app|https://github.com/acme/app.git|%s|verified\n' "$dir" | write_projects c29w app
run "$BASE" check --profile c29w --scan-root "$BASE/none"
assert_rc 0
end_case "URL normalization matrix all match a https binding"

begin_case
dir="$BASE/c30/extra"
make_repo "$dir" "https://github.com/acme/app-extra.git"
make_profile c30
printf 'app|https://github.com/acme/app.git|%s|verified\n' "$dir" | write_projects c30 app
run "$BASE" check --profile c30 --scan-root "$BASE/none"
assert_rc 3
dir="$BASE/c30/gitlab"
make_repo "$dir" "https://gitlab.com/acme/app.git"
make_profile c30b
printf 'app|https://github.com/acme/app.git|%s|verified\n' "$dir" | write_projects c30b app
run "$BASE" check --profile c30b --scan-root "$BASE/none"
assert_rc 3
end_case "similar repo name and foreign host must not match a https binding"

begin_case
repo="$BASE/c31/repo"
make_repo "$repo" "https://github.com/acme/app.git"
make_profile c31
file="$(binding_file c31)"
mkdir -p "$(dirname "$file")"
cat > "$file" <<EOF
schema_version: 2
active: app   # default for this bot
projects:
  app:
    github_repo: https://github.com/acme/app.git   # main repo
    default_branch: main
    workdir: $repo
    status: verified   # ok
    verified_at: 2026-11-30T09:15:00+07:00
    verified_by: gh repo view
EOF
run "$BASE" check --profile c31 --scan-root "$BASE/none"
assert_rc 0
end_case "inline comments on unquoted scalars parse and check exits 0"

begin_case
root="$BASE/c32/repos"
ra="$root/alpha"
rb="$root/beta"
make_repo "$ra" "https://github.com/acme/alpha.git"
make_repo "$rb" "https://github.com/acme/beta.git"
make_profile c32
file="$(binding_file c32)"
mkdir -p "$(dirname "$file")"
cat > "$file" <<EOF
schema_version: 2
projects:
    alpha:
        github_repo: https://github.com/acme/alpha.git
        default_branch: main
        workdir: $ra
        status: verified
        verified_at: 2026-11-30T09:15:00+07:00
        verified_by: gh repo view
EOF
run "$BASE" check --profile c32 --project alpha --scan-root "$BASE/none"
assert_rc 0
run "$BASE" bind --profile c32 --project beta --repo "https://github.com/acme/beta.git" --workdir "$rb"
assert_rc 0
run "$BASE" check --profile c32 --project alpha --scan-root "$BASE/none"
assert_rc 0
run "$BASE" check --profile c32 --project beta --scan-root "$BASE/none"
assert_rc 0
if grep -qE '^    (alpha|beta):$' "$file"; then
  note_fail "4-space slug indentation survived the rewrite"
fi
if ! grep -q '^  alpha:$' "$file" || ! grep -q '^  beta:$' "$file"; then
  note_fail "second bind into a 4-space file lost a slug"
fi
end_case "binding a second slug into a 4-space file normalizes it and both check clean"

begin_case
repo="$BASE/c33/repo"
make_repo "$repo" "https://github.com/acme/app.git"
make_profile c33
file="$(binding_file c33)"
run "$BASE" bind --profile c33 --project app --repo "https://github.com/acme/app.git" --workdir "$repo"
assert_rc 0
before="$(file_hash "$file")"
run "$BASE" bind --profile c33 --project app --pending
assert_rc 8
assert_err "use --force"
after="$(file_hash "$file")"
if [ "$before" != "$after" ]; then
  note_fail "--pending overwrote a verified slug without --force"
fi
end_case "--pending over an existing verified slug refuses without --force"

begin_case
root="$BASE/c34/root"
repo="$root/app"
make_repo "$repo" "https://github.com/acme/app.git" "main"
make_unborn_repo "$root/app-copy" "https://github.com/acme/app.git" "heartbreak-recovery"
make_profile c34
printf 'app|https://github.com/acme/app.git|%s|verified\n' "$repo" | write_projects c34 app
run "$BASE" check --profile c34 --scan-root "$root"
assert_rc 4
assert_has "heartbreak-recovery"
assert_not_has "branch unknown"
end_case "unborn duplicate repo reports its real branch name"

begin_case
base="$BASE/c35"
repo="$base/wd/level/app"
make_repo "$repo" "https://github.com/acme/app.git"
make_profile c35
printf 'app|https://github.com/acme/app.git|%s|verified\n' "$base/wd" | write_projects c35 app
run "$BASE" check --profile c35 --scan-root "$BASE/none"
assert_rc 5
assert_has "encloses git checkout"
assert_has "$repo"
end_case "workdir two levels above the repo exits 5 as enclosing"

begin_case
repo="$BASE/c36/repo"
other="$BASE/c36/other"
make_repo "$repo" "https://github.com/acme/app.git"
make_repo "$other" "https://github.com/acme/beta.git"
make_profile c36
printf '%s\n%s\n' \
  "123|https://github.com/acme/app.git|$repo|verified" \
  "other|https://github.com/acme/beta.git|$other|verified" | write_projects c36 123
run "$BASE" check --profile c36 --scan-root "$BASE/none"
assert_rc 0
assert_has "bound: 123 https://github.com/acme/app.git -> $repo"
end_case "all-numeric slug with numeric active resolves and checks clean"

begin_case
repo="$BASE/c37/repo"
make_repo "$repo" "https://github.com/acme/app.git"
make_profile c37
file="$(binding_file c37)"
GH_MODE=hostnotfound run "$BASE" bind --profile c37 --project app --repo "https://github.com/acme/app.git" --workdir "$repo"
assert_rc 6
if [ "$RC" -eq 7 ]; then
  note_fail "dns 'host not found' was misclassified as repo-does-not-exist"
fi
if [ -e "$file" ]; then
  note_fail "binding file written despite gh host-not-found failure"
fi
end_case "gh 'dial tcp: host not found' exits 6, not 7"

begin_case
repo="$BASE/c38/repo"
make_repo "$repo" "https://github.com/acme/app.git"
make_profile c38
file="$(binding_file c38)"
run "$BASE" bind --profile c38 --project app --repo "https://user:p@ssTOKEN@github.com/acme/app.git" --workdir "$repo"
assert_rc 0
assert_not_has "ssTOKEN"
case "$ERR" in
  *"ssTOKEN"*) note_fail "token with @ leaked to stderr" ;;
esac
if grep -q 'ssTOKEN' "$file"; then
  note_fail "token with @ persisted into project.yaml"
fi
if ! grep -q 'github_repo: https://github.com/acme/app.git$' "$file"; then
  note_fail "binding does not store the stripped repo URL"
fi
run "$BASE" check --profile c38 --scan-root "$BASE/none"
assert_rc 0
assert_not_has "ssTOKEN"
end_case "bind with an @ inside the password stores no token and check exits 0"

begin_case
repo="$BASE/c39/repo"
make_repo "$repo" "git@github.com:acme/app.git"
make_profile c39
file="$(binding_file c39)"
run "$BASE" bind --profile c39 --project app --repo "git@github.com:acme/app.git" --workdir "$repo"
assert_rc 0
if ! grep -q 'github_repo: git@github.com:acme/app.git$' "$file"; then
  note_fail "git@ was stripped from the stored SCP repo URL"
fi
run "$BASE" check --profile c39 --scan-root "$BASE/none"
assert_rc 0
end_case "bind keeps git@ on an SCP repo URL and check still exits 0"

begin_case
repo="$BASE/c40/repo"
make_repo "$repo" "https://github.com/acme/app.git"
make_profile c40
file="$(binding_file c40)"
mkdir -p "$(dirname "$file")"
cat > "$file" <<EOF
schema_version: 2
active: app
projects:
  app:
    github_repo: https://user:ghp_TOK@github.com/acme/app.git
    default_branch: main
    workdir: $repo
    status: verified
    verified_at: 2026-11-30T09:15:00+07:00
    verified_by: hand-written
EOF
run "$BASE" check --profile c40 --scan-root "$BASE/none"
assert_rc 0
assert_has "bound: app https://github.com/acme/app.git -> $repo"
assert_not_has "ghp_TOK"
case "$ERR" in
  *"ghp_TOK"*) note_fail "token leaked to stderr" ;;
esac
run "$BASE" check --profile c40 --scan-root "$BASE/none" --json
assert_rc 0
assert_not_has "ghp_TOK"
case "$ERR" in
  *"ghp_TOK"*) note_fail "token leaked to stderr in --json run" ;;
esac
end_case "pre-existing credentialed github_repo never leaks into check stdout or JSON"

begin_case
root="$BASE/c41/repos"
ra="$root/alpha"
rb="$root/beta"
make_repo "$ra" "https://github.com/acme/alpha.git"
make_repo "$rb" "https://github.com/acme/beta.git"
make_profile c41
file="$(binding_file c41)"
mkdir -p "$(dirname "$file")"
cat > "$file" <<EOF
schema_version: 2
active: alpha
projects:
    alpha:
        github_repo: https://github.com/acme/alpha.git
        default_branch: main
        workdir: $ra
        status: verified
        verified_at: 2026-11-30T09:15:00+07:00
        verified_by: gh repo view
        notes: keep-me
EOF
run "$BASE" bind --profile c41 --project beta --repo "https://github.com/acme/beta.git" --workdir "$rb"
assert_rc 0
if ! grep -q 'notes: keep-me' "$file"; then
  note_fail "extra per-slug key notes was dropped on re-render"
fi
run "$BASE" check --profile c41 --project alpha --scan-root "$BASE/none"
assert_rc 0
end_case "4-space re-render keeps an unknown extra per-slug key"

begin_case
repo_a="$BASE/c42/sessa-app"
repo_b="$BASE/c42/sessb-app"
make_repo "$repo_a" "https://github.com/acme/sessa.git"
make_repo "$repo_b" "https://github.com/acme/sessb.git"
make_profile sessa
make_profile sessb
printf 'app|https://github.com/acme/sessa.git|%s|verified\n' "$repo_a" | write_projects sessa app
printf 'app|https://github.com/acme/sessb.git|%s|verified\n' "$repo_b" | write_projects sessb app
run_env_u "$BASE" "HERMES_SESSION_PROFILE=sessa" check --scan-root "$BASE/none"
assert_rc 0
assert_has "bound: app https://github.com/acme/sessa.git -> $repo_a"
assert_not_has "sessb"
end_case "only HERMES_SESSION_PROFILE set resolves the session profile binding"

begin_case
repo="$BASE/c43/repo"
make_repo "$repo" "https://github.com/acme/app.git"
make_profile c43
file="$(binding_file c43)"
mkdir -p "$(dirname "$file")"
cat > "$file" <<EOF
schema_version: 2
active: app
projects:
  app:
    github_repo: https://github.com/acme/app.git
    default_branch: main
    workdir: $repo
    status: verified
    verified_at: 2026-11-30T09:15:00+07:00
    verified_by: gh repo view
    notes: keep-me
EOF
run "$BASE" bind --profile c43 --project app --repo "https://github.com/acme/app.git" --workdir "$repo" --force
assert_rc 0
if ! grep -q 'notes: keep-me' "$file"; then
  note_fail "same-slug --force rebind dropped notes in a 2-space file"
fi
run "$BASE" check --profile c43 --scan-root "$BASE/none"
assert_rc 0
end_case "same-slug --force rebind keeps an unknown key at 2-space indent"

begin_case
repo="$BASE/c44/repo"
make_repo "$repo" "https://github.com/acme/alpha.git"
make_profile c44
file="$(binding_file c44)"
mkdir -p "$(dirname "$file")"
cat > "$file" <<EOF
schema_version: 2
active: alpha
projects:
    alpha:
        github_repo: https://github.com/acme/alpha.git
        default_branch: main
        workdir: $repo
        status: verified
        verified_at: 2026-11-30T09:15:00+07:00
        verified_by: gh repo view
        notes: keep-me
EOF
run "$BASE" bind --profile c44 --project alpha --repo "https://github.com/acme/alpha.git" --workdir "$repo" --force
assert_rc 0
if ! grep -q 'notes: keep-me' "$file"; then
  note_fail "same-slug --force rebind dropped notes in a 4-space file"
fi
if grep -qE '^        [a-z_]+:' "$file"; then
  note_fail "4-space field indentation survived the rewrite"
fi
run "$BASE" check --profile c44 --project alpha --scan-root "$BASE/none"
assert_rc 0
end_case "same-slug --force rebind keeps an unknown key at 4-space indent"

begin_case
repo="$BASE/c45/repo"
make_repo "$repo" "https://github.com/acme/app.git"
hh="$BASE/c45/hermes/profiles/alpha"
run_env_u "$BASE" "HERMES_HOME=$hh" bind --profile alpha --project app --repo "https://github.com/acme/app.git" --workdir "$repo"
assert_rc 0
if [ ! -f "$hh/project.yaml" ]; then
  note_fail "binding was not written to $hh/project.yaml"
fi
if [ -e "$hh/profiles" ]; then
  note_fail "bind double-nested profiles under a named-profile HERMES_HOME"
fi
run_env_u "$BASE" "HERMES_HOME=$hh" check --profile alpha --scan-root "$BASE/none"
assert_rc 0
end_case "named-profile HERMES_HOME binds and checks without double nesting"

begin_case
repo="$BASE/c46/repo"
make_repo "$repo" "https://github.com/acme/app.git"
hh="$BASE/c46/hermes/profiles/alpha"
mkdir -p "$hh"
printf 'schema_version: 2\nactive: app\nprojects:\n  app:\n    github_repo: https://github.com/acme/app.git\n    default_branch: main\n    workdir: %s\n    status: verified\n' "$repo" > "$hh/project.yaml"
run_env_u "$BASE" "HERMES_HOME=$hh" check --scan-root "$BASE/none" --json
assert_rc 0
assert_has '"profile": "alpha"'
assert_not_has '"profile": "default"'
end_case "HERMES_HOME basename resolves the profile without --profile"

begin_case
repo="$BASE/c47/repo"
make_repo "$repo" "https://github.com/acme/app.git"
make_profile c47
file="$(binding_file c47)"
run "$BASE" bind --profile c47 --project app --repo "http://ghp_HTTPTOK@github.com/acme/app.git" --workdir "$repo"
assert_rc 0
assert_not_has "ghp_HTTPTOK"
if grep -q 'ghp_HTTPTOK' "$file"; then
  note_fail "http token persisted into project.yaml"
fi
if grep -Eq 'http://[^ /]*@github' "$file"; then
  note_fail "http userinfo persisted into project.yaml"
fi
if ! grep -q 'github_repo: http://github.com/acme/app.git$' "$file"; then
  note_fail "binding does not store the stripped http repo URL"
fi
run "$BASE" check --profile c47 --scan-root "$BASE/none"
assert_rc 0
assert_not_has "ghp_HTTPTOK"
end_case "bind with a token in an http:// repo stores no userinfo and check exits 0"

begin_case
repo="$BASE/c48/repo"
other="$BASE/c48/other"
make_repo "$repo" "https://github.com/acme/app.git"
make_repo "$other" "https://github.com/acme/app.git"
make_profile c48
printf 'app|https://github.com/acme/app.git|%s|verified\n' "$repo" | write_projects c48 app
run "$BASE" check --profile c48 --project app --workdir "$other" --scan-root "$BASE/none"
assert_rc 5
assert_has "bind the checkout you are editing"
assert_has "$other"
assert_has "$repo"
end_case "workdir override on a different clean checkout exits 5 and names both paths"

begin_case
make_profile c49
run_env "$BASE" "ORCA_AGENT_SESSION_ID=test-orca" check --profile c49 --scan-root "$BASE/none"
assert_rc 0
assert_has "note: repo guard skipped (ORCA_AGENT_SESSION_ID set; the Orca project and worktree are the binding)"
run "$BASE" check --profile c49 --scan-root "$BASE/none"
assert_rc 2
end_case "Orca session skips check with the delegate note"

begin_case
root="$BASE/c49b/root"
make_repo "$root/app" "https://github.com/evil/other.git"
make_profile c49b
printf 'app|https://github.com/acme/app.git|%s|verified\n' "$root/app" | write_projects c49b app
run_env "$BASE" "ORCA_AGENT_SESSION_ID=test-orca" check --profile c49b --scan-root "$BASE/none"
assert_rc 0
assert_has "note: repo guard skipped (ORCA_AGENT_SESSION_ID set; the Orca project and worktree are the binding)"
make_repo "$root/good" "https://github.com/acme/app.git"
make_repo "$root/good-copy" "https://github.com/acme/app.git"
printf 'app|https://github.com/acme/app.git|%s|verified\n' "$root/good" | write_projects c49b app
run_env "$BASE" "ORCA_AGENT_SESSION_ID=test-orca" check --profile c49b --scan-root "$root"
assert_rc 0
assert_has "note: repo guard skipped"
mkdir -p "$root/good/sub"
printf 'app|https://github.com/acme/app.git|%s|verified\n' "$root/good/sub" | write_projects c49b app
run_env "$BASE" "ORCA_AGENT_SESSION_ID=test-orca" check --profile c49b --scan-root "$BASE/none"
assert_rc 0
assert_has "note: repo guard skipped"
end_case "Orca session skips check even when Hermes project.yaml mismatches (exits 3, 4, 5)"

begin_case
make_profile c49c
printf 'app|https://github.com/acme/app.git|%s|verified\n' "$BASE/c49c/gone" | write_projects c49c app
run "$BASE" check --profile c49c --scan-root "$BASE/none"
assert_rc 3
assert_has "bound workdir not found: $BASE/c49c/gone"
OUT="$(python3 - "$GUARD" "$BASE/c49c/gone" 2>&1 <<'PY'
import importlib.machinery, importlib.util, sys
loader = importlib.machinery.SourceFileLoader("repo_guard", sys.argv[1])
spec = importlib.util.spec_from_loader("repo_guard", loader)
rg = importlib.util.module_from_spec(spec)
loader.exec_module(rg)
try:
    rg.scan_duplicates([], "github.com/acme/app", sys.argv[2])
except rg.GuardError as exc:
    print(exc.code, exc.message)
PY
)"
assert_has "3 bound workdir not found: "
assert_has "/c49c/gone"
assert_not_has "git is not installed"
end_case "missing bound workdir says 'bound workdir not found', not 'git is not installed'"

begin_case
repo="$BASE/c50/app"
wt="$BASE/c50/app-wt"
make_repo "$repo" "https://github.com/acme/app.git"
git -C "$repo" worktree add -q "$wt" -b wt
make_profile c50
printf 'app|https://github.com/acme/app.git|%s|verified\n' "$repo" | write_projects c50 app
run "$BASE" check --profile c50 --workdir "$wt" --scan-root "$BASE/c50"
assert_rc 0
end_case "workdir override on a linked worktree of the bound checkout exits 0"

printf '\n%d cases, %d failed\n' "$CASE" "$FAILED"
if [ "$FAILED" -ne 0 ]; then
  exit 1
fi
exit 0
