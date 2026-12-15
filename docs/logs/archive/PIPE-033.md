# Task log: PIPE-033

## 2026-12-02 13:29 · docs · antigravity · deduplicate md docs before SOUL unifying
- Read: `AGENTS.md`, `README.md`, `global/standards/app-AGENTS.md`, `global/standards/replies.md`, `global/standards/commits.md`, `global/workflows/handoffs.md`, `global/scripts/tasklock.py`, `~/.config/orca-kit/AGENTS.template.md`, `~/.orca/bots/*/SOUL.md`, `~/code/{heartbreak-recovery,meeting-transcriber,smoke-test}/AGENTS.md`
- Did:
  - Removed legacy `global/workflows/{product,ux,ui,developer}.md` and duplicate `global/standards/task-logs.md`; moved `global/workflows/handoffs.md` → `global/standards/handoffs.md` and updated `global/scripts/tasklock.py`.
  - Removed stale mirror copies `global/bots/{dev,product,ui,ux}.md` (kept `global/bots/todo.md`) and updated `global/standards/replies.md` to reference `~/.orca/bots/*/SOUL.md`.
  - Trimmed duplicated Rule #9/#11/triage prose from `AGENTS.md` Rule 10 and `global/standards/app-AGENTS.md`, and updated `AGENTS.md` + `README.md` layouts.
  - Replaced stale `~/.config/orca-kit/AGENTS.template.md` and trimmed duplicated §8 tables in `~/code/{meeting-transcriber,smoke-test}/AGENTS.md` to match `heartbreak-recovery/AGENTS.md`.
  - Aligned `## Never` (`Commit, push...`) and Standing Rule #9 line across `~/.orca/bots/{product,ux,ui,dev}/SOUL.md`.
  - Built `global/bots/soul-template.md`, `global/bots/souls.json`, `global/scripts/soulgen.py` (`--check`, `--platform`, `--out-dir`), and `global/scripts/test_soulgen.py`; generated `~/.orca/bots/{product,ux,ui,dev,to-do}/SOUL.md`.
- Next: add Hermes VPS rows to `global/bots/souls.json["hermes"]` and run `python3 global/scripts/soulgen.py --platform hermes` on the VPS.
- Status: done (Ivan approved, 2026-12-02)

## 2026-12-05 01:21 · docs · hermes (orchestrator) · closeout
- Read: docs/logs/PIPE-033.md, global/bots/souls.json, git log main
- Did: appended closeout entry; verified souls.json["hermes"] holds 8 rows (default, general, portfolio, dadjoke, heartbreak, ielts, meeting-transcriber, todo)
- Found: Ivan approved on 2026-12-02; the Hermes VPS rows are already present, so the earlier Next is superseded
- Decided: task closed, no further work
- Next: none (closed)
- Status: done

## 2026-12-05 15:05 · dev · Claude Code (claude-opus-5-5) · close
- Did: confirmed finished (merged to main earlier; Next step already in place); closing so the digest stops listing it
- Next: none
- Status: done
