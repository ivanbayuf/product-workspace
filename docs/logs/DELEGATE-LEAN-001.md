# DELEGATE-LEAN-001 — Fewer failed delegate calls

## 2026-12-14 — Dev (Claude Code)
- Problem: on UX-006, 6 delegate calls failed on setup: a second word after `--skill` read as "unknown option", and a relative `--in` chat-context note written in another folder.
- Change: `delegate` says "unexpected word ... use --skill a,b" for a bare word; `--skill` takes a comma list; the missing `--in` error names the folder it looked in; `.pipeline/chat-context/<task-id>.md` is attached automatically when it exists (not for controlled edits).
- Test: test-delegate-fallback.sh 430/430; test-war-room-round.sh 42/42; manual error checks.
- Status: in review

## 2026-12-14 — Merge (Claude Code)
- Ivan said "do it" (merge); PR merged. Mac and Hermes pick it up on their next pull.
- Status: done
