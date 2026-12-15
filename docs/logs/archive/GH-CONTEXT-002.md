## 2026-12-14 03:08 · dev · codex · remove GitHub snapshot size cap
- Did: removed host total-size truncation and let Muse inline the full selected GitHub snapshot → `global/bin/github-context`
- Next: read-only code review, then prepare PR
- Status: in progress
- Round: edit codex -> global/bin/github-context
- Round: edit codex -> global/bin/delegate
- Round: edit codex -> global/bin/orca-kit-lib.sh
- Round: edit codex -> docs/dev/GH-CONTEXT-001.md
- Round: edit codex -> global/skills/multi-model-pipeline/references/invoking-workers.md

## 2026-12-14 03:09 · dev critique · gemini app (gemini-hydrogen, same bot account) · critique
- Read: .pipeline/pending/GH-CONTEXT-002.diff
- Did: critique → docs/dev/critiques/2026-12-14-gem-app-hydrogen-7.md (38s)
- Found: verdict: pass
- Decided: —
- Next: dev owner revises using docs/dev/critiques/2026-12-14-*
- Status: done

## 2026-12-14 03:10 · dev · codex · scope Muse inline allowance
- Did: limited the inline exemption to Muse GitHub calls, preserving the normal byte budget for other attached files and warning when a GitHub snapshot exceeds it → `global/bin/delegate`
- Next: read-only re-review, then prepare PR
- Status: in progress
- Round: edit codex -> global/bin/delegate
- Round: edit codex -> global/bin/orca-kit-lib.sh

## 2026-12-14 03:11 · dev critique · gemini app (gemini-hydrogen, same bot account) · critique
- Read: .pipeline/pending/GH-CONTEXT-002.diff
- Did: critique → docs/dev/critiques/2026-12-14-gem-app-hydrogen-8.md (19s)
- Found: verdict: pass
- Decided: —
- Next: dev owner revises using docs/dev/critiques/2026-12-14-*
- Status: done

## 2026-12-14 03:11 · dev · codex · open cap-removal PR
- Did: committed as `ed3172a`; `git diff --check` passed, no test suite run → PR #159
- Next: Ivan reviews PR #159 and says “merge” to land it on main
- Status: in progress

## 2026-12-14 03:18 · dev · codex · close cap-removal change
- Did: removed host total-size truncation; two read-only reviews passed and GitHub Actions passed on PR head `2b6e8fd` → PR #159
- Next: Codex merges PR #159 via GitHub
- Status: done
