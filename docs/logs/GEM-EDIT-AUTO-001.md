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
