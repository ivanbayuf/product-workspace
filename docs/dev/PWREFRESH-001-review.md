I'll read the task log and both input files.
# PWREFRESH-001 — Read-only review

## Scope

Reviewed the proposed edit to the ops watchdog:
- Inputs read: `.ops-work/PWREFRESH-001/change.diff`, `.ops-work/PWREFRESH-001/product-workspace-refresh.sh`, and `docs/logs/PWREFRESH-001.md`.
- Cross-checked against `.ops-work/PWREFRESH-001/original.sh` (present in the dir) to confirm the diff is the full change.

I did not edit any file. This is a review only.

## Verification run

```
$ bash -n .ops-work/PWREFRESH-001/product-workspace-refresh.sh
bash -n: OK
```

`diff original.sh product-workspace-refresh.sh` shows exactly four change regions only: header comment (line 2), `TIP=...` declaration (line 21), the gate block (lines 46–53), and the tip write (line 117). Nothing else differs.

## Requirement checks

1. **Branch check before gate, unchanged — PASS.** The `branch != main` block with `bump_skip` and the `[ "$n" -eq 2 ] && report ...` alert sits at lines 38–44, before the gate at 46–52, and is byte-identical to `original.sh` (not in the diff). The gate is only reached when `branch == main`.

2. **Gate exits 0 with no skip-counter bump on tip match — PASS (with note).** Lines 48–52: condition requires `-n "$remote_tip"`, `-f "$TIP"`, and equality, then `exit 0`. `bump_skip` is not called, so no increment and no 2× alert. It does write `echo 0 > "$SKIP"` (a reset, not a bump). This is a per-run file write but does not increment the counter; acceptable, noted as Observation O1 below.

3. **Empty `remote_tip` falls through — PASS.** `remote_tip` is only used in the gate behind `[ -n "$remote_tip" ]`; if `ls-remote` returns empty (failure or 20 s timeout), the condition is false and control continues to the `git pull` at line 55. `remote_tip` is also guarded at line 117 (`[ -n "$remote_tip" ] && ...`), so an empty value never writes the tip file.

4. **Tip written only after symlink check — PASS.** The write is at line 117, after the symlink loop/`broken[]` check (lines 103–115). Every earlier failure path (`pull` blocked line 62, `pull` fail 66, soulgen 76/81, clone branch 90, clone pull 98, broken links 114) `exit`s before line 117, so a failed cycle leaves the old tip intact. The `pull ok` path resets `SKIP` at line 69 as before.

5. **No other logic changed — PASS, one doc nit.** Pulls, soulgen, clone check, symlinks, `flock`/lock, and all `report`/`log` messages are unchanged (confirmed by diff). The only non-logic change is the header comment line 2 `every 10m` → `every 1m`, which is unrequested and unverified — see F1.

6. **`bash -n` clean — PASS.** Author reported clean; I re-ran and got `bash -n: OK` (above).

## Issues

- **[FOLLOW-UP] F1 — Unrequested, unverified cadence comment change.** `product-workspace-refresh.sh:2` changed `every 10m` → `every 1m`. This is outside the stated task and states a schedule I cannot confirm (the actual Hermes cron interval is not in the reviewed inputs). If the cron is still 10 m, the comment is now wrong; if it was intentionally changed, the cron config change itself is not in this diff.
- **[FOLLOW-UP] F2 — Stored tip is the pre-pull remote tip.** `remote_tip` is captured at line 47 before `git pull` (line 55) and written at 117. If `origin/main` advances between `ls-remote` and `pull`, the cycle pulls the newer commit but stores the older hash, forcing one redundant full cycle next run. Self-corrects; not incorrect.
- **[FOLLOW-UP] F3 — Gate can mask local drift.** The gate compares the stored remote tip to the current remote tip, not to local `HEAD`. While `origin/main` is unchanged it skips the entire cycle, so local breakage — uncommitted/blocking local edits, a rewound local `main`, a stale `/home/ubuntu/pipeline-skill-master` clone, deleted SOUL files, or a broken symlink — will not be detected, alerted, or repaired until origin advances. This is inherent to the requested design, but it is a behavior change from the prior every-cycle checks and should be accepted knowingly.
- **[Observation] O1 — Gate resets `SKIP` to 0.** Line 49 writes `0 > "$SKIP"` on a tip match. Not a bump and no alert fires, so requirement (2) holds; noted only because it is a write on every no-change run (every cron tick). If the intent was to leave `SKIP` untouched, this differs — confirm which is wanted.

## Summary

All six requirements are satisfied and `bash -n` is clean. No `[BLOCKING]` issues. The findings above are design/behaviour trade-offs (F1–F3) and one clarification (O1), all suitable as follow-ups rather than blockers.

VERDICT: pass
