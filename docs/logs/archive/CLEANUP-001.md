# CLEANUP-001 · Workspace cleanup after the 2026-12-13 audit

- Status: done (merged on Ivan's "merge it" 2026-12-13, PR 143)
- Asked by Ivan: "fix this and clean up everyhing"; "war room should use luna"

## 2026-12-13 20:34 · Dev · claude-code · cleanup
- Rule files no longer say Muse works on its own branches (Muse has no tools; it answers through delegate).
- PIPELINE-MAP-001 log closed (PR 142 merged).
- Removed the unused Gem orchestrator (folder and 3 scripts), 14 old review diffs in .pipeline/pending (folder kept), 266 old raw test outputs in docs/dev (route-* and critiques/), and the one-off two-at-once-check script. All stay in Git history.
- War Room deep mode now synthesizes with Codex Luna; if it fails, the suggested fallback is Claude Opus, never gem-app or Muse.
- Audit note: pipeline-log.py was reported missing, but it lives in global/skills/multi-model-pipeline/. No change needed.
- Tests: War Room 34 pass; pytest 117 pass; shell tests pass except the old SCP URL case in test-delegate-fallback.sh, which also fails on main.
