# Task log: PIPE-007

## 2026-11-25 23:40 · orchestration (owner session) · claude · Auto-fallback + auto-return for all models (delegate path)
- Asked (Ivan): new pipeline flow — ds-flash writes, different model reviews, plain summary, no merge until approved. Requirement: automatic fallback AND return for ALL models in delegate path, order from SKILL §3 lists only; quota failures save blocked-until notes (parsed reset, else 6h) with automatic return + note clear; temporary errors retry once then next-for-call-only; guards: no free models on raw-research steps, no opus auto-drop on ★, park when nothing allowed; every switch logged + reported, no asking. SKILL.md line 105 update = separate commit Ivan approves. Tests with fake errors/dates. Plus Hermes launcher spec.
- Attempt 1 (ds-flash, 215s): died on external-directory permission auto-reject (tried cd /tmp for date-parse checks); no files written.

## 2026-11-25 23:41 · dev (delegated) · opencode-go/deepseek-v4.1-flash · Implement PIPE-007 exactly per docs/dev/PIPE-007-brief.md     read the brief first, INCLUDING the 'Hard environment rule...
- Read: docs/dev/PIPE-007-brief.md
- Did: failed → docs/dev/PIPE-007-fix.md
- Found: no finish marker: the answer is cut off or is not a real answer. Kept as docs/dev/PIPE-007-fix.md.partial (re-run, or accept it with --no-marker)
- Decided: —
- Next: retry with another alias (see pipelines.md fallbacks)
- Status: failed

## 2026-11-25 23:47 · dev (delegated) · opencode-go/deepseek-v4.1-flash · Resume PIPE-007: verify edits, fix KIT_HOME, tests, docs
- Read: docs/dev/PIPE-007-brief.md (incl. Resume notes), docs/logs/PIPE-007.md, global/bin/delegate, global/bin/orca-kit-lib.sh, global/bin/orca-kit-clean
- Did: kept the surviving delegate + lib edits (bash -n clean, git diff reviewed); made the lib honour a caller-provided KIT_HOME (was hardcoded to ORCA_KIT_HOME/$HOME); guard (b) now retries a temporary opus failure once then parks; wrote global/bin/tests/test-delegate-fallback.sh (10 required cases + KIT_HOME precheck, offline stub, fake clock, BSD date); wrote docs/dev/PIPE-007-summary.md and docs/dev/PIPE-007-hermes-launcher-spec.md; scratch state only under ./.scratch (removed at end), never ~/.config
- Found: suite passes 42/42 checks, 10/10 cases; note store in $KIT_HOME/model-blocks.env as alias=epoch|taker; parse handles ISO/date/bare-time else 6h
- Decided: —
- Next: orchestrator applies the SKILL.md line 105 replacement as its own commit; Ivan reviews/approves; no commit made here
- Status: done

## 2026-11-25 23:47 · dev (delegated) · opencode-go/deepseek-v4.1-flash · Resume PIPE-007 per docs/dev/PIPE-007-brief.md     read the brief, then the 'Resume notes' section at the bottom: your e...
- Read: docs/dev/PIPE-007-brief.md
- Did: edited files; summary → docs/dev/PIPE-007-fix.md (1468 bytes, 326s)
- Found: I'll read the brief and task log first.
- Decided: —
- Next: dev owner reviews docs/dev/PIPE-007-fix.md and continues the pipeline
- Status: done
