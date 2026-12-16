#!/usr/bin/env bash
# Audit PR 2 regression tests: A08 (copied Orca launchers) + A09 (refresh restart failure & retry).
set -euo pipefail

REPO_ROOT="$(cd -P "$(dirname "$0")/../../.." && pwd)"
PASS=0
FAIL=0

ok()   { PASS=$((PASS + 1)); printf '  PASS: %s\n' "$1"; }
fail() { FAIL=$((FAIL + 1)); printf '  FAIL: %s\n' "$1" >&2; }

export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
_tmpbase="${TMPDIR:-/tmp}"; _tmpbase="${_tmpbase%/}"
TMP="$(mktemp -d "$_tmpbase/audit-pr2-XXXXXX")"
trap 'rm -rf "$TMP"' EXIT

# --- A08: copied muse-app and war-room-round resolve canonical checkout dependencies ---
printf 'Testing A08 (copied Orca launchers)...\n'
COPIED_BIN="$TMP/copied-orca/bin"
mkdir -p "$COPIED_BIN"
cp "$REPO_ROOT/global/bin/muse-app" "$COPIED_BIN/muse-app"
cp "$REPO_ROOT/global/bin/war-room-round" "$COPIED_BIN/war-room-round"
chmod 755 "$COPIED_BIN/muse-app" "$COPIED_BIN/war-room-round"

# Fake checkout with stub muse-app.mjs and war-room.md
FAKE_GLOBAL="$TMP/fake-checkout/global"
mkdir -p "$FAKE_GLOBAL/ai-connect/muse/bin" "$FAKE_GLOBAL/bots"
cat > "$FAKE_GLOBAL/ai-connect/muse/bin/muse-app.mjs" << 'EOF'
console.log('MUSE_CANONICAL_OK:' + process.argv.slice(2).join(' '));
EOF
cat > "$FAKE_GLOBAL/bots/war-room.md" << 'EOF'
# War Room Spec
EOF

MUSE_OUT="$(KIT_REPO_GLOBAL="$FAKE_GLOBAL" "$COPIED_BIN/muse-app" --help 2>&1 || true)"
if printf '%s' "$MUSE_OUT" | grep -q 'MUSE_CANONICAL_OK:--help'; then
  ok "A08: copied muse-app resolves muse-app.mjs via KIT_REPO_GLOBAL"
else
  fail "A08: copied muse-app failed: $MUSE_OUT"
fi

WR_OUT="$(KIT_REPO_GLOBAL="$FAKE_GLOBAL" "$COPIED_BIN/war-room-round" --help 2>&1 || true)"
if printf '%s' "$WR_OUT" | grep -qi 'usage'; then
  ok "A08: copied war-room-round runs --help from copied location"
else
  fail "A08: copied war-room-round --help failed: $WR_OUT"
fi

# Verify war-room-round's _find_spec actually resolves FAKE_GLOBAL/bots/war-room.md
WR_SPEC="$(KIT_REPO_GLOBAL="$FAKE_GLOBAL" python3 - "$COPIED_BIN/war-room-round" << 'PY'
import importlib.machinery, importlib.util, sys
loader = importlib.machinery.SourceFileLoader('wr_mod', sys.argv[1])
spec = importlib.util.spec_from_loader('wr_mod', loader)
mod = importlib.util.module_from_spec(spec)
loader.exec_module(mod)
print(mod.SPEC)
PY
)"
if [ "$WR_SPEC" = "$FAKE_GLOBAL/bots/war-room.md" ]; then
  ok "A08: copied war-room-round resolves bots/war-room.md via KIT_REPO_GLOBAL"
else
  fail "A08: war-room-round resolved wrong SPEC: $WR_SPEC"
fi

# --- A09 (Mac): orca-after-pull reports restart failure, retains marker, and retries on second run ---
printf 'Testing A09 (orca-after-pull restart failure + retry)...\n'
A09_MAC="$TMP/a09-mac"
mkdir -p "$A09_MAC/repo/global/ai-connect/gem-app-bridge" \
         "$A09_MAC/repo/global/bin" \
         "$A09_MAC/repo/global/scripts" \
         "$A09_MAC/orca/bin" \
         "$A09_MAC/stubs"

printf '// server v1\n' > "$A09_MAC/repo/global/ai-connect/gem-app-bridge/server.mjs"
printf '// fallback v1\n' > "$A09_MAC/repo/global/ai-connect/gem-app-bridge/fallback.mjs"
cat > "$A09_MAC/repo/global/scripts/soulgen.py" << 'EOF'
#!/usr/bin/env python3
import sys
sys.exit(0)
EOF
cat > "$A09_MAC/repo/global/bin/skills-link" << 'EOF'
#!/usr/bin/env bash
exit 0
EOF
chmod 755 "$A09_MAC/repo/global/scripts/soulgen.py" "$A09_MAC/repo/global/bin/skills-link"

LAUNCH_LOG="$A09_MAC/launchctl.log"
LAUNCH_MODE="$A09_MAC/launchctl.mode"
printf 'fail\n' > "$LAUNCH_MODE"
cat > "$A09_MAC/stubs/launchctl" << EOF
#!/usr/bin/env bash
printf '%s\n' "\$*" >> "$LAUNCH_LOG"
mode="\$(cat "$LAUNCH_MODE")"
[ "\$mode" = "ok" ] && exit 0
exit 1
EOF
cat > "$A09_MAC/stubs/osascript" << 'EOF'
#!/usr/bin/env bash
exit 0
EOF
chmod 755 "$A09_MAC/stubs/launchctl" "$A09_MAC/stubs/osascript"

# Run 1: bridge files copied, launchctl fails -> must exit 1 and keep pending markers
set +e
PATH="$A09_MAC/stubs:$PATH" REPO="$A09_MAC/repo" ORCA_HOME="$A09_MAC/orca" \
  SKILLS_LINK_BIN="$A09_MAC/repo/global/bin/skills-link" \
  bash "$REPO_ROOT/global/bin/orca-after-pull" > "$A09_MAC/run1.out" 2>&1
rc1=$?
set -e
if [ "$rc1" -ne 0 ]; then
  ok "A09 (orca-after-pull): exits non-zero when launchctl kickstart fails"
else
  fail "A09 (orca-after-pull): expected non-zero exit on launchctl failure, got 0"
fi
if [ -f "$A09_MAC/orca/gem-app-bridge/.restart-pending-gem" ] && [ -f "$A09_MAC/orca/gem-app-bridge/.restart-pending-muse" ]; then
  ok "A09 (orca-after-pull): retains pending restart markers after failure"
else
  fail "A09 (orca-after-pull): missing pending restart markers"
fi

# Run 2: files are now identical, launchctl succeeds -> must retry kickstart, exit 0, clear markers
calls_before="$(wc -l < "$LAUNCH_LOG" | tr -d ' ')"
printf 'ok\n' > "$LAUNCH_MODE"
set +e
PATH="$A09_MAC/stubs:$PATH" REPO="$A09_MAC/repo" ORCA_HOME="$A09_MAC/orca" \
  SKILLS_LINK_BIN="$A09_MAC/repo/global/bin/skills-link" \
  bash "$REPO_ROOT/global/bin/orca-after-pull" > "$A09_MAC/run2.out" 2>&1
rc2=$?
set -e
calls_after="$(wc -l < "$LAUNCH_LOG" | tr -d ' ')"
if [ "$rc2" -eq 0 ] && [ "$calls_after" -gt "$calls_before" ]; then
  ok "A09 (orca-after-pull): retries restart on second run even with identical files and exits 0"
else
  fail "A09 (orca-after-pull): retry failed (rc2=$rc2, calls $calls_before -> $calls_after)"
fi
if [ ! -f "$A09_MAC/orca/gem-app-bridge/.restart-pending-gem" ] && [ ! -f "$A09_MAC/orca/gem-app-bridge/.restart-pending-muse" ]; then
  ok "A09 (orca-after-pull): clears pending restart markers after successful restart"
else
  fail "A09 (orca-after-pull): pending markers not cleared"
fi

# --- A09 (Hermes): hermes-refresh.sh fails on systemctl restart error, does not advance TIP, retries on next run ---
printf 'Testing A09 (hermes-refresh.sh restart failure + retry)...\n'
A09_H="$TMP/a09-hermes"
mkdir -p "$A09_H/origin.git" "$A09_H/home/.hermes/skills/multi-model-pipeline" \
         "$A09_H/home/.hermes/skills/worker-operations" \
         "$A09_H/home/.hermes/plugins/notion-approval" \
         "$A09_H/home/.hermes/cron" \
         "$A09_H/home/.config/systemd/user" \
         "$A09_H/state" \
         "$A09_H/stubs"

git init --bare -b main "$A09_H/origin.git" >/dev/null 2>&1
git clone "$A09_H/origin.git" "$A09_H/repo" >/dev/null 2>&1
git -C "$A09_H/repo" config user.email test@example.com
git -C "$A09_H/repo" config user.name Test
mkdir -p "$A09_H/repo/global/ai-connect/gem-app-bridge" "$A09_H/repo/global/scripts" "$A09_H/repo/global/bin"
printf '// server v1\n' > "$A09_H/repo/global/ai-connect/gem-app-bridge/server.mjs"
printf '// fallback v1\n' > "$A09_H/repo/global/ai-connect/gem-app-bridge/fallback.mjs"
cat > "$A09_H/repo/global/scripts/soulgen.py" << 'EOF'
#!/usr/bin/env python3
import sys
sys.exit(0)
EOF
cat > "$A09_H/repo/global/bin/skills-link" << 'EOF'
#!/usr/bin/env bash
exit 0
EOF
chmod 755 "$A09_H/repo/global/scripts/soulgen.py" "$A09_H/repo/global/bin/skills-link"
git -C "$A09_H/repo" add -A >/dev/null 2>&1
git -C "$A09_H/repo" commit -m "init" >/dev/null 2>&1
git -C "$A09_H/repo" push -u origin main >/dev/null 2>&1
git clone "$A09_H/origin.git" "$A09_H/clone" >/dev/null 2>&1

# Stub timeout, flock, sha256sum (macOS portability), and systemctl
cat > "$A09_H/stubs/timeout" << 'EOF'
#!/usr/bin/env bash
shift
exec "$@"
EOF
cat > "$A09_H/stubs/flock" << 'EOF'
#!/usr/bin/env bash
exit 0
EOF
cat > "$A09_H/stubs/sha256sum" << 'EOF'
#!/usr/bin/env bash
shasum -a 256 "$@"
EOF
SYSCTL_LOG="$A09_H/systemctl.log"
SYSCTL_MODE="$A09_H/systemctl.mode"
printf 'fail\n' > "$SYSCTL_MODE"
cat > "$A09_H/stubs/systemctl" << EOF
#!/usr/bin/env bash
printf '%s\n' "\$*" >> "$SYSCTL_LOG"
case "\$*" in
  *is-active*) exit 0 ;;
  *restart*)
    mode="\$(cat "$SYSCTL_MODE")"
    [ "\$mode" = "ok" ] && exit 0
    echo "Job for gem-app-bridge.service failed." >&2
    exit 1
    ;;
esac
exit 0
EOF
chmod 755 "$A09_H/stubs/timeout" "$A09_H/stubs/flock" "$A09_H/stubs/sha256sum" "$A09_H/stubs/systemctl"

# Run 1: systemctl restart fails -> exit 1, TIP not written, pending marker exists
set +e
PATH="$A09_H/stubs:$PATH" HOME="$A09_H/home" REPO="$A09_H/repo" CLONE="$A09_H/clone" \
  STATE="$A09_H/state" LOCK="$A09_H/state/lock" FAILS="$A09_H/home/.hermes/cron/pw-refresh.fails" \
  bash "$REPO_ROOT/global/scripts/hermes-refresh.sh" > "$A09_H/run1.out" 2>&1
h_rc1=$?
set -e
if [ "$h_rc1" -ne 0 ]; then
  ok "A09 (hermes-refresh.sh): exits non-zero when systemctl restart fails"
else
  fail "A09 (hermes-refresh.sh): expected non-zero exit on systemctl failure, got 0"
fi
if [ ! -f "$A09_H/state/last-origin-tip" ] && [ -f "$A09_H/state/pending-restart-gem-app-bridge" ]; then
  ok "A09 (hermes-refresh.sh): does not advance last-origin-tip and retains pending marker"
else
  fail "A09 (hermes-refresh.sh): tip/marker state wrong (tip exists=$([ -f "$A09_H/state/last-origin-tip" ] && echo yes || echo no))"
fi

# Even if TIP were already set to current HEAD, unchanged-tip gate must NOT skip while pending marker exists
git -C "$A09_H/repo" rev-parse HEAD > "$A09_H/state/last-origin-tip"
printf 'ok\n' > "$SYSCTL_MODE"
h_calls_before="$(wc -l < "$SYSCTL_LOG" | tr -d ' ')"
set +e
PATH="$A09_H/stubs:$PATH" HOME="$A09_H/home" REPO="$A09_H/repo" CLONE="$A09_H/clone" \
  STATE="$A09_H/state" LOCK="$A09_H/state/lock" FAILS="$A09_H/home/.hermes/cron/pw-refresh.fails" \
  bash "$REPO_ROOT/global/scripts/hermes-refresh.sh" > "$A09_H/run2.out" 2>&1
h_rc2=$?
set -e
h_calls_after="$(wc -l < "$SYSCTL_LOG" | tr -d ' ')"
if [ "$h_rc2" -eq 0 ] && [ "$h_calls_after" -gt "$h_calls_before" ] && [ ! -f "$A09_H/state/pending-restart-gem-app-bridge" ] && [ ! -f "$A09_H/state/pending-restart-muse-app-bridge" ]; then
  ok "A09 (hermes-refresh.sh): bypasses unchanged-tip gate while pending, retries restart, and clears markers"
else
  fail "A09 (hermes-refresh.sh): retry failed (rc2=$h_rc2, calls $h_calls_before -> $h_calls_after)"
fi

printf '\nAudit PR 2 tests: %d passed, %d failed\n' "$PASS" "$FAIL"
[ "$FAIL" -eq 0 ]
