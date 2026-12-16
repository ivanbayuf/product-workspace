#!/usr/bin/env bash
# product-workspace refresh watchdog (Hermes cron, no_agent, every 1m).
# Skips the whole cycle when origin/main tip is unchanged (cheap ls-remote gate).
# 1) ff-pull ${HOME}/product-workspace (skip if not on main or pull blocked)
# 2) regenerate + verify the 9 Hermes SOUL.md files with soulgen.py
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
PENDING_GEM="$STATE/pending-restart-gem-app-bridge"
PENDING_MUSE="$STATE/pending-restart-muse-app-bridge"
FAILS=${FAILS:-$HOME/.hermes/cron/pw-refresh.fails}
ALERT_AFTER=${ALERT_AFTER:-3}

log() {
  printf '[%s] %s\n' "$(date '+%F %T %Z')" "$*" >> "$LOG"
  # Keep refresh.log bounded (~200 KB max) so cron never fills disk.
  if [ -f "$LOG" ] && [ "$(wc -c < "$LOG" 2>/dev/null || echo 0)" -gt 204800 ]; then
    tail -n 500 "$LOG" > "$LOG.tmp.$$" 2>/dev/null && mv -f "$LOG.tmp.$$" "$LOG" 2>/dev/null || rm -f "$LOG.tmp.$$"
  fi
}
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

# cheap gate: skip whole cycle when origin/main tip is unchanged (silent on no-op to avoid 1,440 log lines/day)
old_tip=$(cat "$TIP" 2>/dev/null || true)
remote_tip=$(timeout 20 git -C "$REPO" ls-remote origin refs/heads/main 2>/dev/null | awk 'NR==1{print $1}')
if [ -n "$remote_tip" ] && [ -n "$old_tip" ] && [ "$old_tip" = "$remote_tip" ] && [ ! -f "$PENDING_GEM" ] && [ ! -f "$PENDING_MUSE" ]; then
  clear_skip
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

post_head=$(git -C "$REPO" rev-parse HEAD 2>/dev/null || true)
changed_files=""
if [ -n "$old_tip" ] && [ -n "$post_head" ] && [ "$old_tip" != "$post_head" ]; then
  changed_files=$(git -C "$REPO" diff --name-only "$old_tip..$post_head" 2>/dev/null || true)
fi

# --- 2) SOUL files (skip when no bot/soulgen/app-AGENTS files changed) ---
if [ -z "$changed_files" ] || printf '%s\n' "$changed_files" | grep -qE '^(global/bots/|global/scripts/soulgen\.py$|global/standards/app-AGENTS\.md$)'; then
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
else
  log "souls unchanged; skipped"
fi

# --- 3) second clone of the same repo (fetch locally from $REPO to avoid a second remote network hit) ---
b2=$(git -C "$CLONE" rev-parse --abbrev-ref HEAD 2>/dev/null || echo '?')
if [ "$b2" != 'main' ]; then
  log "FAIL clone branch: $b2"
  emit "clone skipped" "branch $b2" "clone ❌ Failed"
  exit 1
fi
clone_out=$(git -C "$CLONE" fetch "$REPO" main:refs/remotes/origin/main 2>&1 && git -C "$CLONE" merge --ff-only origin/main 2>&1)
rc=$?
if [ "$rc" -ne 0 ]; then
  clone_out=$(git -C "$CLONE" fetch origin main 2>&1 && git -C "$CLONE" merge --ff-only origin/main 2>&1)
  rc=$?
fi
if [ "$rc" -ne 0 ]; then
  pull_fail "clone pull" "$rc" "$clone_out" "clone pull failed" "" "clone"
fi
log "clone ok: $(printf '%s' "$clone_out" | tr '\n' ' ' | cut -c1-200)"

# --- 4) unified skills sync + symlink integrity (skip skills-link when no skill files changed) ---
if [ -x "$REPO/global/bin/skills-link" ] && { [ -z "$changed_files" ] || printf '%s\n' "$changed_files" | grep -qE '^(global/skills|global/bin/skills-link$)'; }; then
  sl_out=$("$REPO/global/bin/skills-link" 2>&1)
  sl_rc=$?
  if [ "$sl_rc" -eq 0 ] || { [ "$sl_rc" -eq 1 ] && printf '%s\n' "$sl_out" | grep -q 'skipped; source'; }; then
    log "skills-link ok: $(printf '%s' "$sl_out" | tail -n 1)"
  else
    fail_alert "skills-link" "$sl_rc" "$sl_out" "skills link failed" "" "skills"
  fi
fi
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

# --- 5) gem-app & muse-app OpenAI tool bridges ---
if [ -f "$REPO/global/ai-connect/gem-app-bridge/server.mjs" ] && [ -d "${HOME}/.hermes" ]; then
  mkdir -p "${HOME}/.hermes/gem-app-bridge"
  gem_bridge_changed=0
  for f in server.mjs fallback.mjs; do
    src="$REPO/global/ai-connect/gem-app-bridge/$f"
    dst="${HOME}/.hermes/gem-app-bridge/$f"
    [ -f "$src" ] || continue
    cmp -s "$src" "$dst" 2>/dev/null && continue
    cp "$src" "$dst.new" && chmod 755 "$dst.new" && mv -f "$dst.new" "$dst" && {
      log "refreshed gem-app-bridge/$f"
      gem_bridge_changed=1
    }
  done
  if [ -f "$REPO/global/ai-connect/gem-app-bridge/cli-version.txt" ]; then
    pinned_cli_ver=$(tr -d '[:space:]' < "$REPO/global/ai-connect/gem-app-bridge/cli-version.txt" 2>/dev/null || true)
    case "$pinned_cli_ver" in
      [0-9]*.[0-9]*.[0-9]*)
        cli_pkg="${GEM_APP_CLI_PKG:-${HOME}/.npm-global/lib/node_modules/gemini-app-cli/package.json}"
        installed_cli_ver=""
        [ -f "$cli_pkg" ] && installed_cli_ver=$(sed -n 's/.*"version"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$cli_pkg" 2>/dev/null | head -n 1)
        if [ "$installed_cli_ver" != "$pinned_cli_ver" ]; then
          npm_bin="${NPM_BIN:-$(command -v npm 2>/dev/null || true)}"
          if [ -z "$npm_bin" ]; then
            for cand in /usr/local/bin/npm /opt/homebrew/bin/npm /usr/bin/npm; do
              [ -x "$cand" ] && { npm_bin="$cand"; break; }
            done
          fi
          if [ -n "$npm_bin" ]; then
            if npm_out=$(timeout 120 "$npm_bin" install -g "gemini-app-cli@${pinned_cli_ver}" 2>&1); then
              log "updated gemini-app-cli ${installed_cli_ver:-none} -> ${pinned_cli_ver}"
              gem_bridge_changed=1
            else
              log "WARN: failed to update gemini-app-cli to ${pinned_cli_ver}: $(printf '%s' "$npm_out" | tr '\n' ' ' | cut -c1-200)"
            fi
          fi
        fi
        ;;
    esac
  fi
  muse_bridge_changed=0
  if [ "$gem_bridge_changed" -eq 1 ] || { [ -n "$changed_files" ] && printf '%s\n' "$changed_files" | grep -qE '^global/ai-connect/muse/'; }; then
    muse_bridge_changed=1
  fi
  [ "$gem_bridge_changed" -eq 1 ] && : > "$PENDING_GEM"
  [ "$muse_bridge_changed" -eq 1 ] && : > "$PENDING_MUSE"
  if [ -f "$PENDING_GEM" ] || [ -f "$PENDING_MUSE" ]; then
    if command -v systemctl >/dev/null 2>&1; then
      if [ -f "$PENDING_GEM" ]; then
        if systemctl --user is-active --quiet gem-app-bridge.service 2>/dev/null || [ -f "${HOME}/.config/systemd/user/gem-app-bridge.service" ]; then
          if restart_out=$(systemctl --user restart gem-app-bridge.service 2>&1); then
            rm -f "$PENDING_GEM"
            log "restarted gem-app-bridge.service"
          else
            fail_alert "restart gem-app-bridge.service" "$?" "$restart_out" "bridge restart failed" "gem-app-bridge" "bridge"
          fi
        else
          rm -f "$PENDING_GEM"
        fi
      fi
      if [ -f "$PENDING_MUSE" ]; then
        if systemctl --user is-active --quiet muse-app-bridge.service 2>/dev/null || [ -f "${HOME}/.config/systemd/user/muse-app-bridge.service" ]; then
          if restart_out=$(systemctl --user restart muse-app-bridge.service 2>&1); then
            rm -f "$PENDING_MUSE"
            log "restarted muse-app-bridge.service"
          else
            fail_alert "restart muse-app-bridge.service" "$?" "$restart_out" "bridge restart failed" "muse-app-bridge" "bridge"
          fi
        else
          rm -f "$PENDING_MUSE"
        fi
      fi
    fi
  fi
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
