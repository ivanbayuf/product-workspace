**Files changed**

- `.ops-work/PWREFRESH-001/product-workspace-refresh.sh` — added a cheap origin/main ls-remote tip gate that skips the whole refresh cycle when the tip is unchanged, and records the tip only after a fully successful cycle.

**What was added (exact lines)**

Header (line 2–3):
```bash
# product-workspace refresh watchdog (Hermes cron, no_agent, every 1m).
# Skips the whole cycle when origin/main tip is unchanged (cheap ls-remote gate).
```

State path (line 21, after `LOCK="$STATE/refresh.lock"`):
```bash
TIP="$STATE/last-origin-tip"
```

Gate (lines 46–52, after the REPO branch check, before `err=$(mktemp)`):
```bash
# cheap gate: skip whole cycle when origin/main tip is unchanged
remote_tip=$(timeout 20 git -C "$REPO" ls-remote origin refs/heads/main 2>/dev/null | awk 'NR==1{print $1}')
if [ -n "$remote_tip" ] && [ -f "$TIP" ] && [ "$(cat "$TIP" 2>/dev/null)" = "$remote_tip" ]; then
  echo 0 > "$SKIP"
  log "no remote change (${remote_tip:0:12}); nothing to do"
  exit 0
fi
```

Tip store (line 117, right before `log "cycle ok"`):
```bash
[ -n "$remote_tip" ] && printf '%s\n' "$remote_tip" > "$TIP"
```

**Verification**

- `bash -n` on the file: clean, exit 0 (no output — syntax OK).
- Re-read the full file after editing: only the 8 lines above were added/changed; all pull commands, soulgen commands, the CLONE branch check, symlink list, flock, error/report messages, and the REPO branch check with bump_skip and the 2x alert are untouched and in their original positions.

**Notes / left open**

- On empty `remote_tip` (ls-remote failure/timeout), the script falls through to the full cycle as specified, so network failures still surface via normal pull-failure reporting; no tip is stored on any failure path.
- Per task constraints, nothing committed/pushed and no other file touched; the task log `docs/logs/PWREFRESH-001.md` is currently empty (no latest entry had further context). Not executed live (would need the real cron/STATE env) — unknown whether the deployed STATE dir has a stale `last-origin-tip` from prior runs.
