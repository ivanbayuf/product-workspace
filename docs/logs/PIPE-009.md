# Task log: PIPE-009

## 2026-11-26 00:55 · orchestration (owner session) · claude · Review hermes/work @ dd0c860 (portability + hermes-delegate)
- Read: diff main..dd0c860, hermes-delegate, lib changes, SKILL.md +2. No merge; detached worktree ~/review-hermes-wt (removed after the run).
- Did: (1) full suite on this Mac at dd0c860: 60/60 checks, 15/15 cases (incl. Hermes's new cases: real codex line, return-after-faked-clock, DELEGATE_CODEX_EXEC override). (2) Parser checks on this Mac: codex line -> 2026-12-15T15:24:00 local (WIB) MATCH; ISO +02:00 -> 07:30Z MATCH; bare date -> midnight UTC MATCH; HH:MM UTC -> 1795662000, identical to main. (3) global/bin/delegate and global/bin/fallback: 0 diff lines vs main — untouched; delegate's --fallback path covered by the suite and passing.
- Found: lib change = GNU-first date helpers with round-trip validation (invalid-date guard), BSD fallback preserved; new DELEGATE_CODEX_EXEC hook defaults to "codex exec" (identical on this Mac); hermes-delegate is a thin adapter exporting pipeline-codex for the VPS. Note: SKILL.md +2 (Hermes bots paragraph above §4) predates the held 598f660 reword — trivial text reconcile needed when both merge.
- Next: Ivan's safe-to-merge call; awaiting "approved".
- Status: in_review
