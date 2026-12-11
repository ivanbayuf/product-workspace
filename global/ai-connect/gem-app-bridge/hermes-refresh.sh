#!/usr/bin/env bash
# product-workspace refresh watchdog (Hermes cron, no_agent, every 1m).
# Skips the whole cycle when origin/main tip is unchanged (cheap ls-remote gate).
# 1) ff-pull ${HOME}/product-workspace (skip if not on main or pull blocked)
# 2) regenerate + verify the 8 Hermes SOUL.md files with soulgen.py
# 3) ff-pull ${HOME}/pipeline-skill-master (separate clone of the same repo)
# 4) confirm the symlinked skills/plugins still resolve into product-workspace
# Pull failure: silent exit 0 until the 3rd straight failure, then ONE alert.
# Reset the counter on a fully successful cycle. Recovered only after an alert.
# Never resets, forces, restarts the gateway, or touches local edits.
set -u
set -o pipefail
export TZ=Asia/Jakarta
export LC_TIME=en_US.utf8

REPO=${REPO:-$HOME/product-workspace}
CLONE=${CLONE:-$HOME/pipeline-skill-master}
STATE=${STATE:-$HOME/ops/pw-refresh}
mkdir -p "$STATE"
LOG="$STATE/refresh.log"
SKIP="$STATE/skip-count"
LOCK=${LOCK:-/tmp/pw-refresh.lock}
TIP="$STATE/last-origin-tip"
FAIL_MARK="$STATE/last-failure"
ALERTED="$STATE/alerted"
FAILS=${FAILS:-$HOME/.hermes/cron/pw-refresh.fails}
ALERT_AFTER=${ALERT_AFTER:-3}

log() { printf '[%s] %s\n' "$(date '+%F %T %Z')" "$*" >> "$LOG"; }
# single shared stdout shape: 🔄 product-workspace · <what> · <detail> · <tail>
emit() { printf '🔄 product-workspace · %s · %s · %s\n' "$1" "$2" "$3"; }
fail_alert() {
  local label="$1" rc="$2" out="$3" what="$4" detail="$5" subject="$6"
  local err_line sig
  err_line=$(printf '%s\n' "$out" | awk 'NF{print; exit}' | cut -c1-300)
  [ -n "$err_line" ] || err_line="(no output)"
  sig=$(printf '%s|%s' "$label" "$rc" | sha256sum | awk '{print $1}')
  if [ -f "$FAIL_MARK" ] && [ "$(cat "$FAIL_MARK" 2>/dev/null || true)" = "$sig" ]; then
    log "FAIL (suppressed repeat) $label (exit $rc): $err_line"
    exit 1
  fi
  printf '%s\n' "$sig" > "$FAIL_MARK"
  printf '1\n' > "$ALERTED"
  log "FAIL $label (exit $rc): $err_line"
  emit "$what" "$detail" "$subject ❌ Failed: $err_line"
  exit 1
}
pull_fail() {
  local label="$1" rc="$2" out="$3" what="$4" detail="$5" subject="$6"
  local err_line n
  err_line=$(printf '%s\n' "$out" | awk 'NF{print; exit}' | cut -c1-300)
  [ -n "$err_line" ] || err_line="(no output)"
  n=$(cat "$FAILS" 2>/dev/null || echo 0)
  case "$n" in ''|*[!0-9]*) n=0 ;; esac
  n=$((n + 1))
  printf '%s\n' "$n" > "$FAILS"
  log "pull fail $n/$ALERT_AFTER $label (exit $rc): $err_line"
  if [ "$n" -eq "$ALERT_AFTER" ]; then
    printf '1\n' > "$ALERTED"
    emit "$what" "after $n tries" "$subject ❌ Failed: $err_line"
  fi
  exit 0
}
bump_skip() {
  local prev n
  prev=$(cat "$SKIP" 2>/dev/null || echo 0)
  case "$prev" in ''|*[!0-9]*) prev=0 ;; esac
  n=$((prev + 1))
  echo "$n" > "$SKIP"
  echo "$n"
}
clear_skip() {
  local prev
  prev=$(cat "$SKIP" 2>/dev/null || echo 0)
  case "$prev" in ''|*[!0-9]*) prev=0 ;; esac
  if [ "$prev" -ge 2 ]; then
    printf '1\n' > "$ALERTED"
  fi
  echo 0 > "$SKIP"
}
report_recovered() {
  printf '0\n' > "$FAILS"
  rm -f "$FAIL_MARK"
  if [ -f "$ALERTED" ]; then
    rm -f "$ALERTED"
    log "recovered"
    emit "recovered" "pull healthy again" "✅ OK"
  fi
}

exec 9>"$LOCK" || exit 0
flock -n 9 || exit 0

# --- 1) main checkout ---
branch=$(git -C "$REPO" rev-parse --abbrev-ref HEAD 2>/dev/null || echo '?')
if [ "$branch" != 'main' ]; then
  n=$(bump_skip)
  log "skip $n: on '$branch', not main"
  [ "$n" -eq 2 ] && emit "skipped" "branch $branch" "⚠️ Skipped"
  exit 0
fi

# cheap gate: skip whole cycle when origin/main tip is unchanged
old_tip=$(cat "$TIP" 2>/dev/null || true)
remote_tip=$(timeout 20 git -C "$REPO" ls-remote origin refs/heads/main 2>/dev/null | awk 'NR==1{print $1}')
if [ -n "$remote_tip" ] && [ -n "$old_tip" ] && [ "$old_tip" = "$remote_tip" ] && cmp -s "${BRIDGE_SOURCE:-$REPO/global/ai-connect/gem-app-bridge}/server.mjs" "${BRIDGE_DEST:-$HOME/.hermes/gem-app-bridge}/server.mjs" && cmp -s "${BRIDGE_SOURCE:-$REPO/global/ai-connect/gem-app-bridge}/fallback.mjs" "${BRIDGE_DEST:-$HOME/.hermes/gem-app-bridge}/fallback.mjs"; then
  clear_skip
  log "no remote change (${remote_tip:0:12}); nothing to do"
  report_recovered
  exit 0
fi

pull_out=$(git -C "$REPO" fetch origin main 2>&1 && git -C "$REPO" merge --ff-only origin/main 2>&1)
rc=$?
if [ "$rc" -ne 0 ]; then
  pull_fail "main repo pull" "$rc" "$pull_out" "pull failed" "main" "pull"
fi
clear_skip
log "pull ok: $(printf '%s' "$pull_out" | tr '\n' ' ' | cut -c1-200)"

# Update the bridge only after both source files pass validation.
BRIDGE_SOURCE=${BRIDGE_SOURCE:-$REPO/global/ai-connect/gem-app-bridge}
BRIDGE_DEST=${BRIDGE_DEST:-$HOME/.hermes/gem-app-bridge}
NODE_BIN=${NODE_BIN:-node}
SYSTEMCTL_BIN=${SYSTEMCTL_BIN:-systemctl}
CURL_BIN=${CURL_BIN:-curl}
BRIDGE_HEALTH_URL=${BRIDGE_HEALTH_URL:-http://127.0.0.1:41937/health}
if ! cmp -s "$BRIDGE_SOURCE/server.mjs" "$BRIDGE_DEST/server.mjs" || ! cmp -s "$BRIDGE_SOURCE/fallback.mjs" "$BRIDGE_DEST/fallback.mjs"; then
  bridge_sig=$(sha256sum "$BRIDGE_SOURCE/server.mjs" "$BRIDGE_SOURCE/fallback.mjs" 2>/dev/null | sha256sum | awk '{print $1}')
  failed_bridge_sig="$STATE/failed-bridge-sha"
  if [ -s "$failed_bridge_sig" ] && [ "$(cat "$failed_bridge_sig")" = "$bridge_sig" ]; then
    log "bridge update skipped: source previously failed"
    exit 1
  fi
  if ! "$NODE_BIN" --check "$BRIDGE_SOURCE/server.mjs" >/dev/null 2>&1 || ! "$NODE_BIN" --check "$BRIDGE_SOURCE/fallback.mjs" >/dev/null 2>&1; then
    fail_alert "bridge validation" 1 "Bridge syntax check failed" "update failed" "bridge" "bridge"
  fi
  if ! mkdir -p "$BRIDGE_DEST"; then
    fail_alert "bridge install" 1 "Bridge directory unavailable" "update failed" "bridge" "bridge"
  fi
  stage=$(mktemp -d "$BRIDGE_DEST/.update.XXXXXXXX") || fail_alert "bridge install" 1 "Cannot stage bridge" "update failed" "bridge" "bridge"
  if ! cp "$BRIDGE_SOURCE/server.mjs" "$BRIDGE_SOURCE/fallback.mjs" "$stage/"; then
    rm -rf "$stage"
    fail_alert "bridge install" 1 "Cannot stage bridge files" "update failed" "bridge" "bridge"
  fi
  # Keep old files for rollback if installation, restart, or health verification fails.
  for file in server.mjs fallback.mjs; do
    if [ -e "$BRIDGE_DEST/$file" ]; then cp -p "$BRIDGE_DEST/$file" "$stage/$file.old" || { rm -rf "$stage"; fail_alert "bridge backup" 1 "Cannot back up bridge" "update failed" "bridge" "bridge"; }; fi
  done
  bridge_ok=1
  for file in server.mjs fallback.mjs; do
    mv -f "$stage/$file" "$BRIDGE_DEST/$file" || bridge_ok=0
  done
  if [ "$bridge_ok" -eq 1 ]; then
    if "$SYSTEMCTL_BIN" --user restart gem-app-bridge.service >/dev/null 2>&1; then
      bridge_ok=0
      for attempt in 1 2 3 4 5; do
        if "$CURL_BIN" --fail --silent --show-error --max-time 2 "$BRIDGE_HEALTH_URL" 2>/dev/null | "$NODE_BIN" -e 'let s=""; process.stdin.on("data", c => s += c); process.stdin.on("end", () => { try { process.exit(JSON.parse(s)?.ok === true ? 0 : 1); } catch { process.exit(1); } });' >/dev/null 2>&1; then
          bridge_ok=1
          break
        fi
        [ "$attempt" -eq 5 ] || sleep 1
      done
    else
      bridge_ok=0
    fi
  fi
  if [ "$bridge_ok" -ne 1 ]; then
    for file in server.mjs fallback.mjs; do
      if [ -e "$stage/$file.old" ]; then mv -f "$stage/$file.old" "$BRIDGE_DEST/$file" || log "bridge rollback failed"; else rm -f "$BRIDGE_DEST/$file"; fi
    done
    "$SYSTEMCTL_BIN" --user restart gem-app-bridge.service >/dev/null 2>&1 || log "bridge rollback restart failed"
    rm -rf "$stage"
    printf '%s\n' "$bridge_sig" > "$failed_bridge_sig"
    fail_alert "bridge update" 1 "Bridge install, restart, or health check failed" "update failed" "bridge" "bridge"
  fi
  rm -rf "$stage"
  rm -f "$failed_bridge_sig"
  log "bridge updated and healthy"
fi

# --- 2) SOUL files ---
gen_out=$(python3 "$REPO/global/scripts/soulgen.py" --platform hermes 2>&1)
rc=$?
if [ "$rc" -ne 0 ]; then
  fail_alert "soulgen" "$rc" "$gen_out" "generate failed" "" "souls"
fi
chk_out=$(python3 "$REPO/global/scripts/soulgen.py" --platform hermes --check 2>&1)
rc=$?
if [ "$rc" -ne 0 ]; then
  fail_alert "soulgen --check" "$rc" "$chk_out" "check failed" "" "souls"
fi
log "souls ok"

# --- 3) second clone of the same repo ---
b2=$(git -C "$CLONE" rev-parse --abbrev-ref HEAD 2>/dev/null || echo '?')
if [ "$b2" != 'main' ]; then
  log "FAIL clone branch: $b2"
  emit "clone skipped" "branch $b2" "clone ❌ Failed"
  exit 1
fi
clone_out=$(git -C "$CLONE" fetch origin main 2>&1 && git -C "$CLONE" merge --ff-only origin/main 2>&1)
rc=$?
if [ "$rc" -ne 0 ]; then
  pull_fail "clone pull" "$rc" "$clone_out" "clone pull failed" "" "clone"
fi
log "clone ok: $(printf '%s' "$clone_out" | tr '\n' ' ' | cut -c1-200)"

# --- 4) symlink integrity (these follow the checkout, nothing to copy) ---
broken=()
for link in \
  ${HOME}/.hermes/skills/multi-model-pipeline \
  ${HOME}/.hermes/skills/worker-operations \
  ${HOME}/.hermes/plugins/notion-approval; do
  [ -e "$link" ] || broken+=("$link")
done
if [ "${#broken[@]}" -gt 0 ]; then
  log "FAIL links: ${broken[*]}"
  emit "broken links" "${#broken[@]} paths" "links ❌ Failed"
  exit 1
fi

post_head=$(git -C "$REPO" rev-parse HEAD 2>/dev/null || true)
[ -n "$post_head" ] && printf '%s\n' "$post_head" > "$TIP"
log "cycle ok"
report_recovered
if [ -n "$old_tip" ] && [ -n "$post_head" ] && [ "$old_tip" != "$post_head" ]; then
  count=$(git -C "$REPO" rev-list --count "$old_tip..$post_head" 2>/dev/null || true)
  if [ -n "$count" ]; then
    emit "$count new commits" "tip ${post_head:0:8}" "souls ✅ OK"
  else
    emit "updated" "tip ${post_head:0:8}" "souls ✅ OK"
  fi
fi
exit 0
