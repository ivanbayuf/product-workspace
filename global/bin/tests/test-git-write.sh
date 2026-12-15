#!/usr/bin/env bash
# Offline tests for Gem/Muse Git write capabilities:
#   1) Controlled edits without --edit-test (docs/Markdown/configs/non-Node) + gem-app-hydrogen
#   2) --edit-commit and --edit-push to a local bare remote
#   3) github-write helper & delegate --github-write (--github-dry-run, main/secret/muse guards)
#   4) --tier <step> --edit routing to gem-app / muse-app in clean linked worktrees + fallback to codex
set -u

REPO_ROOT="$(cd -P "$(dirname "$0")/../../.." && pwd)"
DELEGATE="$REPO_ROOT/global/bin/delegate"
GH_WRITE="$REPO_ROOT/global/bin/github-write"

PASS=0; FAIL=0
ok()   { PASS=$((PASS + 1)); echo "  ok   $1"; }
fail() { FAIL=$((FAIL + 1)); echo "  FAIL $1: $2"; }
chk()  { if [ "$2" = "$3" ]; then ok "$1"; else fail "$1" "expected [$3] got [$2]"; fi; }
has()  { if printf '%s' "$2" | grep -qE "$3"; then ok "$1"; else fail "$1" "missing /$3/ in output"; fi; }

TMP="$(mktemp -d "${TMPDIR:-/tmp}/test-git-write.XXXXXX")"
trap 'rm -rf "$TMP"' EXIT

# Fake PATH bin with a stub gemini-app binary so alias_available passes offline
FAKE_BIN="$TMP/bin"
mkdir -p "$FAKE_BIN"
cat > "$FAKE_BIN/gemini-app" <<'EOF'
#!/usr/bin/env bash
echo "stub gemini-app"
EOF
chmod +x "$FAKE_BIN/gemini-app"
export PATH="/usr/local/bin:/opt/homebrew/bin:$FAKE_BIN:$PATH"

# Fake worker script for DELEGATE_TEST_RUN
WORKER="$TMP/fake-worker.sh"
cat > "$WORKER" <<'EOF'
#!/usr/bin/env bash
alias_name="$1"
out_file="$2"
mode="${TEST_WORKER_MODE:-patch}"
if [ "$alias_name" = "claude" ] || [ "$alias_name" = "agy-sonnet" ]; then
  cat > "$out_file" <<'EOREV'
Looks good and matches acceptance criteria.
VERDICT: pass
===END===
EOREV
  exit 0
fi
if [ "$mode" = "fail-consumer" ] && { [ "$alias_name" = "gem-app" ] || [ "$alias_name" = "muse-app" ] || [ "$alias_name" = "gem-app-hydrogen" ]; }; then
  echo "simulated consumer failure" >&2
  exit 1
fi
if [ "$alias_name" = "agy-neon" ] || [ "$alias_name" = "codex" ]; then
  cat > "$out_file" <<EOCX
Edited by ${alias_name} fallback.
===SUMMARY===
STATUS: done
GIST: ${alias_name} fallback handled the edit.
NEEDS IVAN: no
OPEN: none
===END===
EOCX
  exit 0
fi
if [ "$mode" = "gh-write" ]; then
  cat > "$out_file" <<'EOGW'
Prepared GitHub write actions.
<<<GITHUB_WRITE>>>
{
  "actions": [
    {
      "action": "file",
      "repo": "ivanbayuf/product-workspace",
      "branch": "feat/doc-note",
      "path": "docs/note.md",
      "message": "Update note",
      "content": "# Updated Note\n"
    },
    {
      "action": "pr",
      "repo": "ivanbayuf/product-workspace",
      "head": "feat/doc-note",
      "base": "main",
      "title": "Update note",
      "body": "Automated note update."
    }
  ]
}
<<<END_GITHUB_WRITE>>>
===SUMMARY===
STATUS: done
GIST: Prepared file update and PR actions.
NEEDS IVAN: no
OPEN: none
===END===
EOGW
  exit 0
fi
# Default: return a valid <<<EDIT_PATCH>>> replacing "v1" with "v2" in docs/note.md
cat > "$out_file" <<'EOPAT'
<<<EDIT_PATCH>>>
FILE: docs/note.md
<<<SEARCH>>>
hello v1
===REPLACE===
hello v2
<<<END_BLOCK>>>
<<<END_PATCH>>>
===END===
EOPAT
EOF
chmod +x "$WORKER"

# Helper: create a bare remote + main repo + linked worktree
setup_wt() {
  local name="$1"
  local dir="$TMP/$name"
  mkdir -p "$dir/remote.git" "$dir/main" "$dir/out" "$dir/kit"
  git init --bare -q "$dir/remote.git"
  git -C "$dir/main" init -q -b main
  git -C "$dir/main" config user.email "test@example.com"
  git -C "$dir/main" config user.name "Test User"
  git -C "$dir/main" remote add origin "$dir/remote.git"
  mkdir -p "$dir/main/docs"
  printf 'hello v1\n' > "$dir/main/docs/note.md"
  git -C "$dir/main" add docs/note.md
  git -C "$dir/main" commit -q -m "initial"
  git -C "$dir/main" push -q -u origin main
  git -C "$dir/main" worktree add -q -b "feat/$name" "$dir/wt" main
  printf '%s\n' "$dir"
}

echo "=== Git Write Capabilities Tests (offline) ==="

echo ""
echo "1. Controlled edit without --edit-test (gem-app, gem-app-hydrogen, muse-app)"
D1="$(setup_wt doc-edit)"
OUT1="$(cd "$D1/wt" && \
  KIT_HOME="$D1/kit" ORCA_AGENT_SESSION_ID=test DELEGATE_TEST_RUN="$WORKER" \
  CONSUMER_EDIT_REVIEWER=claude CONSUMER_EDIT_BACKUP="" \
  "$DELEGATE" gem-app "Update note to v2" --edit --edit-files docs/note.md --edit-auto \
  --task GW-1 --out "$D1/out/r1.txt" 2>&1)"; RC1=$?
chk "gem-app no-test doc edit exits 0" "$RC1" "0"
chk "docs/note.md updated to v2" "$(cat "$D1/wt/docs/note.md")" "hello v2"
has "output notes no Node test" "$(cat "$D1/out/r1.txt")" "no Node test"

D1H="$(setup_wt doc-edit-hydrogen)"
OUT1H="$(cd "$D1H/wt" && \
  KIT_HOME="$D1H/kit" ORCA_AGENT_SESSION_ID=test DELEGATE_TEST_RUN="$WORKER" \
  CONSUMER_EDIT_REVIEWER=claude CONSUMER_EDIT_BACKUP="" \
  "$DELEGATE" gem-app-hydrogen "Update note to v2" --edit --edit-files docs/note.md --edit-auto \
  --task GW-1H --out "$D1H/out/r1h.txt" 2>&1)"; RC1H=$?
chk "gem-app-hydrogen no-test doc edit exits 0" "$RC1H" "0"
chk "gem-app-hydrogen updated docs/note.md" "$(cat "$D1H/wt/docs/note.md")" "hello v2"

echo ""
echo "2. Auto-commit and push (--edit-commit, --edit-push)"
D2="$(setup_wt commit-push)"
OUT2="$(cd "$D2/wt" && \
  KIT_HOME="$D2/kit" ORCA_AGENT_SESSION_ID=test DELEGATE_TEST_RUN="$WORKER" \
  CONSUMER_EDIT_REVIEWER=claude CONSUMER_EDIT_BACKUP="" \
  "$DELEGATE" gem-app "Update note and push" --edit --edit-files docs/note.md --edit-auto \
  --edit-push --edit-commit-msg "GW-2: update note to v2" \
  --task GW-2 --out "$D2/out/r2.txt" 2>&1)"; RC2=$?
chk "--edit-push exits 0" "$RC2" "0"
chk "worktree is clean after commit" "$(git -C "$D2/wt" status --porcelain)" ""
chk "commit message matches --edit-commit-msg" "$(git -C "$D2/wt" log -1 --pretty=%s)" "GW-2: update note to v2"
REMOTE_HEAD="$(git --git-dir="$D2/remote.git" rev-parse --verify refs/heads/feat/commit-push 2>/dev/null || true)"
WT_HEAD="$(git -C "$D2/wt" rev-parse HEAD)"
chk "branch pushed to bare remote" "$REMOTE_HEAD" "$WT_HEAD"
MAIN_CONTENT="$(git --git-dir="$D2/remote.git" show main:docs/note.md)"
chk "main branch remains untouched (G1/G7)" "$MAIN_CONTENT" "hello v1"

echo ""
echo "3. github-write helper & delegate --github-write guards"
# 3a. Refuse main branch
cat > "$TMP/bad-main.txt" <<'EOF'
<<<GITHUB_WRITE>>>
{"action":"file","repo":"ivanbayuf/product-workspace","branch":"main","path":"docs/x.md","message":"m","content":"hi"}
<<<END_GITHUB_WRITE>>>
EOF
OUT3A="$("$GH_WRITE" --model gem-app --dry-run --from-file "$TMP/bad-main.txt" 2>&1)"; RC3A=$?
chk "github-write refuses main branch" "$RC3A" "1"
has "main branch error explains refusal" "$OUT3A" "protected/default branch"

# 3b. Refuse sensitive file path
cat > "$TMP/bad-env.txt" <<'EOF'
<<<GITHUB_WRITE>>>
{"action":"file","repo":"ivanbayuf/product-workspace","branch":"feat/x","path":".env.local","message":"m","content":"A=1"}
<<<END_GITHUB_WRITE>>>
EOF
OUT3B="$("$GH_WRITE" --model gem-app --dry-run --from-file "$TMP/bad-env.txt" 2>&1)"; RC3B=$?
chk "github-write refuses .env file" "$RC3B" "1"
has "sensitive path error explains refusal" "$OUT3B" "sensitive file path"

# 3c. Refuse raw secret in content
cat > "$TMP/bad-secret.txt" <<'EOF'
<<<GITHUB_WRITE>>>
{"action":"file","repo":"ivanbayuf/product-workspace","branch":"feat/x","path":"docs/x.md","message":"m","content":"token=ghp_1234567890abcdefghij123456"}
<<<END_GITHUB_WRITE>>>
EOF
OUT3C="$("$GH_WRITE" --model gem-app --dry-run --from-file "$TMP/bad-secret.txt" 2>&1)"; RC3C=$?
chk "github-write blocks raw GitHub PAT" "$RC3C" "1"
has "secret error names pattern" "$OUT3C" "github_pat"

# 3d. Muse requires --muse-safe and rejects MUSE_SENSITIVE_DATA=1
cat > "$TMP/good-gh.txt" <<'EOF'
<<<GITHUB_WRITE>>>
{"action":"comment","repo":"ivanbayuf/product-workspace","number":1,"body":"LGTM"}
<<<END_GITHUB_WRITE>>>
EOF
OUT3D="$("$GH_WRITE" --model muse-app --dry-run --from-file "$TMP/good-gh.txt" 2>&1)"; RC3D=$?
chk "muse-app without --muse-safe rejected" "$RC3D" "1"
OUT3E="$(MUSE_SENSITIVE_DATA=1 "$GH_WRITE" --model muse-app --muse-safe --dry-run --from-file "$TMP/good-gh.txt" 2>&1)"; RC3E=$?
chk "muse-app with MUSE_SENSITIVE_DATA=1 rejected" "$RC3E" "1"
OUT3F="$("$GH_WRITE" --model muse-app --muse-safe --dry-run --from-file "$TMP/good-gh.txt" 2>&1)"; RC3F=$?
chk "muse-app with --muse-safe dry-run passes" "$RC3F" "0"
has "dry-run output contains ok: true" "$OUT3F" '"ok": true'

# 3e. End-to-end delegate gem-app --github-write --github-dry-run
D3="$(setup_wt gh-write-e2e)"
OUT3G="$(cd "$D3/wt" && \
  KIT_HOME="$D3/kit" DELEGATE_TEST_RUN="$WORKER" TEST_WORKER_MODE=gh-write \
  "$DELEGATE" gem-app "Update note and open PR" --github-write --github-dry-run \
  --task GW-3 --out "$D3/out/r3.txt" 2>&1)"; RC3G=$?
chk "delegate --github-write --github-dry-run exits 0" "$RC3G" "0"
has "delegate prints github-write applied" "$OUT3G" "github-write applied"

# 3f. M12: Repo ownership guard applies to all models (not just muse-app) when not dry-run
MOCK_GH_BIN="$TMP/mock-gh-bin"
mkdir -p "$MOCK_GH_BIN"
cat > "$MOCK_GH_BIN/gh" <<'EOF'
#!/usr/bin/env bash
path="${4:-}"
case "$path" in
  user)
    printf '{"login":"ivanbayuf"}\n'
    ;;
  repos/otheruser/their-repo)
    printf '{"full_name":"otheruser/their-repo","default_branch":"main","fork":false,"owner":{"type":"User","login":"otheruser"}}\n'
    ;;
  repos/myorg/org-repo)
    printf '{"full_name":"myorg/org-repo","default_branch":"main","fork":false,"owner":{"type":"Organization","login":"myorg"}}\n'
    ;;
  repos/ivanbayuf/forked-repo)
    printf '{"full_name":"ivanbayuf/forked-repo","default_branch":"main","fork":true,"owner":{"type":"User","login":"ivanbayuf"}}\n'
    ;;
  repos/ivanbayuf/own-repo)
    printf '{"full_name":"ivanbayuf/own-repo","default_branch":"main","fork":false,"owner":{"type":"User","login":"ivanbayuf"}}\n'
    ;;
  repos/ivanbayuf/own-repo/issues/1/comments)
    printf '{"id":99,"html_url":"mock-comment-url"}\n'
    ;;
  *)
    echo "unexpected gh api path: $path" >&2
    exit 1
    ;;
esac
EOF
chmod +x "$MOCK_GH_BIN/gh"

for bad_repo in otheruser/their-repo myorg/org-repo ivanbayuf/forked-repo; do
  cat > "$TMP/m12-bad.txt" <<EOF
<<<GITHUB_WRITE>>>
{"action":"comment","repo":"$bad_repo","number":1,"body":"hi"}
<<<END_GITHUB_WRITE>>>
EOF
  OUT_M12="$(PATH="$MOCK_GH_BIN:$PATH" "$GH_WRITE" --model gem-app --from-file "$TMP/m12-bad.txt" 2>&1)"; RC_M12=$?
  chk "M12: gem-app rejects non-owned/org/fork repo ($bad_repo)" "$RC_M12" "1"
  has "M12: error cites own non-fork user repositories" "$OUT_M12" "own non-fork user repositories"
done

cat > "$TMP/m12-good.txt" <<'EOF'
<<<GITHUB_WRITE>>>
{"action":"comment","repo":"ivanbayuf/own-repo","number":1,"body":"LGTM"}
<<<END_GITHUB_WRITE>>>
EOF
OUT_M12_OK="$(PATH="$MOCK_GH_BIN:$PATH" "$GH_WRITE" --model gem-app --from-file "$TMP/m12-good.txt" 2>&1)"; RC_M12_OK=$?
chk "M12: gem-app allows own non-fork user repo" "$RC_M12_OK" "0"
has "M12: own repo write returns ok: true" "$OUT_M12_OK" '"ok": true'

echo ""
echo "4. --tier <step> --edit routing to gem-app / muse-app + fallback to codex"
D4="$(setup_wt tier-edit)"
OUT4A="$(cd "$D4/wt" && \
  KIT_HOME="$D4/kit" ORCA_AGENT_SESSION_ID=test DELEGATE_TEST_RUN="$WORKER" \
  DELEGATE_GEM_TOOLS=0 CONSUMER_EDIT_REVIEWER=claude CONSUMER_EDIT_BACKUP="" \
  "$DELEGATE" --tier product "Update note via tier edit" --edit --in docs/note.md \
  --edit-commit --edit-commit-msg "GW-4: tier product edit" \
  --task GW-4 --out "$D4/out/r4.txt" 2>&1)"; RC4A=$?
chk "--tier product --edit routes to gem-app controlled edit" "$RC4A" "0"
chk "tier edit updated docs/note.md to v2" "$(cat "$D4/wt/docs/note.md")" "hello v2"
chk "tier edit committed with --edit-commit" "$(git -C "$D4/wt" log -1 --pretty=%s)" "GW-4: tier product edit"

D4F="$(setup_wt tier-fallback)"
OUT4B="$(cd "$D4F/wt" && \
  KIT_HOME="$D4F/kit" ORCA_AGENT_SESSION_ID=test DELEGATE_TEST_RUN="$WORKER" TEST_WORKER_MODE=fail-consumer \
  DELEGATE_GEM_TOOLS=0 CONSUMER_EDIT_REVIEWER=claude CONSUMER_EDIT_BACKUP="" \
  "$DELEGATE" --tier product "Fallback to codex when gem-app fails" --edit --in docs/note.md \
  --task GW-4F --out "$D4F/out/r4f.txt" 2>&1)"; RC4B=$?
chk "--tier product --edit falls back to agy-neon when gem-app fails" "$RC4B" "0"
has "fallback message logged" "$OUT4B" "fallback: gem-app -> agy-neon"
has "agy-neon produced the output" "$(cat "$D4F/out/r4f.txt")" "Edited by agy-neon fallback"

echo ""
echo "5. F03: --edit is universally blocked on default branches (even in Orca sessions)"
F03_MARKER="$TMP/f03-worker-ran"
F03_WORKER="$TMP/f03-worker.sh"
cat > "$F03_WORKER" <<EOF
#!/usr/bin/env bash
touch "$F03_MARKER"
printf 'Edited on feature branch.\n===SUMMARY===\nSTATUS: done\nGIST: stub edit.\nNEEDS IVAN: no\nOPEN: none\n===END===\n' > "\$2"
EOF
chmod +x "$F03_WORKER"

# 5a. Any repo on main is blocked even with ORCA_AGENT_SESSION_ID and --no-guard
D5="$(setup_wt f03-main)"
rm -f "$F03_MARKER"
OUT5A="$(cd "$D5/main" && \
  KIT_HOME="$D5/kit" ORCA_AGENT_SESSION_ID=test DELEGATE_TEST_RUN="$F03_WORKER" \
  "$DELEGATE" codex "Edit on main" --edit --no-guard \
  --task GW-5A --out "$D5/out/r5a.txt" 2>&1)"; RC5A=$?
chk "delegate codex --edit refused on main in Orca session" "$RC5A" "1"
has "F03 error mentions protected/default branch" "$OUT5A" "protected/default branch"
chk "worker was NOT invoked on main" "$([ -e "$F03_MARKER" ] && echo ran || echo blocked)" "blocked"

# 5b. Custom default branch via origin/HEAD (develop) is also blocked
D5B="$TMP/f03-develop"
mkdir -p "$D5B/remote.git" "$D5B/repo" "$D5B/out" "$D5B/kit"
git init --bare -q "$D5B/remote.git"
git -C "$D5B/repo" init -q -b develop
git -C "$D5B/repo" config user.email "test@example.com"
git -C "$D5B/repo" config user.name "Test User"
git -C "$D5B/repo" remote add origin "$D5B/remote.git"
printf 'hello\n' > "$D5B/repo/README.md"
git -C "$D5B/repo" add README.md
git -C "$D5B/repo" commit -q -m "initial"
git -C "$D5B/repo" push -q -u origin develop
git -C "$D5B/repo" symbolic-ref refs/remotes/origin/HEAD refs/remotes/origin/develop
rm -f "$F03_MARKER"
OUT5B="$(cd "$D5B/repo" && \
  KIT_HOME="$D5B/kit" ORCA_AGENT_SESSION_ID=test DELEGATE_TEST_RUN="$F03_WORKER" \
  "$DELEGATE" codex "Edit on develop" --edit \
  --task GW-5B --out "$D5B/out/r5b.txt" 2>&1)"; RC5B=$?
chk "delegate codex --edit refused on custom origin/HEAD (develop)" "$RC5B" "1"
has "F03 develop error names develop" "$OUT5B" "develop"
chk "worker was NOT invoked on develop" "$([ -e "$F03_MARKER" ] && echo ran || echo blocked)" "blocked"

# 5c. Non-default branch in the same repo is allowed
git -C "$D5B/repo" checkout -q -b feat/allowed
rm -f "$F03_MARKER"
OUT5C="$(cd "$D5B/repo" && \
  KIT_HOME="$D5B/kit" ORCA_AGENT_SESSION_ID=test DELEGATE_TEST_RUN="$F03_WORKER" \
  "$DELEGATE" codex "Edit on feature branch" --edit \
  --task GW-5C --out "$D5B/out/r5c.txt" 2>&1)"; RC5C=$?
chk "delegate codex --edit allowed on feat/allowed" "$RC5C" "0"
chk "worker ran on feature branch" "$([ -e "$F03_MARKER" ] && echo ran || echo blocked)" "ran"

echo ""
echo "=== Git Write tests: passed=$PASS, failed=$FAIL ==="
[ "$FAIL" -eq 0 ]
