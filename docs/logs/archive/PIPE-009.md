# Task log: PIPE-009

## 2026-11-26 00:55 · orchestration (owner session) · claude · Review hermes/work @ dd0c860 (portability + hermes-delegate)
- Read: diff main..dd0c860, hermes-delegate, lib changes, SKILL.md +2. No merge; detached worktree ~/review-hermes-wt (removed after the run).
- Did: (1) full suite on this Mac at dd0c860: 60/60 checks, 15/15 cases (incl. Hermes's new cases: real codex line, return-after-faked-clock, DELEGATE_CODEX_EXEC override). (2) Parser checks on this Mac: codex line -> 2026-12-15T15:24:00 local (WIB) MATCH; ISO +02:00 -> 07:30Z MATCH; bare date -> midnight UTC MATCH; HH:MM UTC -> 1795662000, identical to main. (3) global/bin/delegate and global/bin/fallback: 0 diff lines vs main — untouched; delegate's --fallback path covered by the suite and passing.
- Found: lib change = GNU-first date helpers with round-trip validation (invalid-date guard), BSD fallback preserved; new DELEGATE_CODEX_EXEC hook defaults to "codex exec" (identical on this Mac); hermes-delegate is a thin adapter exporting pipeline-codex for the VPS. Note: SKILL.md +2 (Hermes bots paragraph above §4) predates the held 598f660 reword — trivial text reconcile needed when both merge.
- Next: Ivan's safe-to-merge call; awaiting "approved".
- Status: in_review

## 2026-11-26 01:05 · orchestration (owner session) · claude · Merge of dd0c860 (approved) + wrong-merge correction
- Decided (Ivan): approved — merge and push, EXCLUDE the 534-line handoff doc from main.
- Mistake corrected: first `git merge hermes/work` picked up the STALE LOCAL branch (8db07af, Hermes's old held tasklock commit — branch checked out in Hermes's /tmp/pw-hermes worktree), producing empty merge bd3c338 (content-neutral, verified: diff vs 3d622e5 empty; its "rm" of the doc also never landed). No revert possible (would be empty); left as record, explained here. Real merge: `origin/hermes/work` @ dd0c860 → 9a4188c, clean, doc auto-excluded (identical on both hermes lines vs base, main's deletion won).
- Did: pushed 3d622e5..9a4188c. Suite on main: 60/60 checks, 15/15 cases. Parser spot-check: codex line -> 2026-12-15T15:24:00 local. hermes-delegate present; doc absent from main tip.
- Next: nothing open on PIPE-009.
- Status: done
