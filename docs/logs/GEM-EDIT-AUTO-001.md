# Task log: GEM-EDIT-AUTO-001

## 2026-12-13 · dev · claude · Gem app writes without approval and can create files
- Did: Added `delegate --edit-auto`, which makes a controlled-edit proposal and applies it in the same call. Let controlled edits create new files: an untracked path in `--edit-files` must not exist yet, and the worker creates it with one empty SEARCH block. The default patch reviewer is now Codex on luna instead of Claude.
- Found: The base-commit check, sandboxed Node tests and the independent review still gate every write. Gem app still can't run the app, and Node's test runner is still the only test runner.
- Next: Ivan merges, then tries Gem app on a small fix. The wider code plan (luna writes, Gem app debugs, Sonnet or Opus polishes) waits for his yes.
- Status: done

## 2026-12-13 · dev · claude · Review fixes and same-family backups
- Did: Cleared a stale `<out>.proposal.json` before an `--edit-auto` rerun. Made agy-sonnet the default reviewer with Claude Sonnet as backup, and Gemini neon on Agy the backup editor for gem-app (Ivan: "luna is not good for reviewer", "use the same family"). Dropped the luna reviewer setting.
- Found: A failed review stays final; only a worker that doesn't finish moves to its backup.
- Next: Ivan merges once GitHub tests pass.
- Status: done

## 2026-12-13 · dev · claude · Muse writes in its personal repos
- Did: Muse controlled edits are on by default in the repos listed in MUSE_PERSONAL_REPOS (Ivan: "make sure muse can write too"). The personal opt-in now runs before the controlled-edit checks. Elsewhere Muse still needs the explicit opt-ins.
- Found: The whiteboard practice app is not on the list, so Muse can't write there. Muse's model family is unverified, so a Claude reviewer can't be proven to be from another family.
- Next: Ivan merges once GitHub tests pass.
- Status: done

## 2026-12-13 09:08 UTC: Muse writes first, Gem app backs it up
- Ivan: writing code goes Muse, then Gem app, then luna ("muse is better, i tried it before"; "it's cheaper too").
- delegate: a muse-app controlled edit gets gem-app as its backup editor (CONSUMER_EDIT_BACKUP overrides, empty turns it off; GEM_APP_OFF=1 drops it). The reviewer must differ in family from the backup editor too. run.mjs accepts muse-app -> gem-app.
- When Muse fails or is busy (one Muse call at a time), Gem app proposes; the proposal records author gem-app. Luna is the caller's last step when both fail.
- Tests: muse-phase3 4/4 (new Muse-fails case), Stage 2 188/188.
