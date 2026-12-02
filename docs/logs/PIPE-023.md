# Task log: PIPE-023

## 2026-11-30 10:52 · orchestration · antigravity (gemini-4-hydrogen-high) · Enforce per-item auto-split and confirm-first gate across bot/app rules
- Read: AGENTS.md, global/standards/app-AGENTS.md, global/skills/multi-model-pipeline/SKILL.md, global/bots/{dev,ui}.md, ~/.orca/bots/{dev,ui}/SOUL.md, ~/code/{heartbreak-recovery,meeting-transcriber,smoke-test}/AGENTS.md
- Did:
  - Updated `SKILL.md` §8, `AGENTS.md` Rule 10, `global/standards/app-AGENTS.md`, `global/bots/{dev,ui}.md`, `~/.orca/bots/{dev,ui}/SOUL.md`, and `~/code/{heartbreak-recovery,meeting-transcriber,smoke-test}/AGENTS.md` to require per-item triage (never counting a multi-item batch as `>3` UI components or blanket-promoting Minor items), automatic Minor → Medium sequential splitting without asking `"want that split?"`, and stopping after confirming + posting triage when the user says `"confirm first"` (never calling `delegate` in that turn).
  - Clarified that `ds-flash` is never used for fixes on existing files even when an older note or prompt requests `ds-flash`.
- Found: `test-delegate-fallback.sh` (80/80 checks, 21 cases) and `orca-kit-doctor` (`All good.`) passed; `heartbreak-recovery/index.html` inline JS syntax check passed (`node -e "new vm.Script(...)"`).
- Decided (Ivan): Requested fix (`"i want fix"`) after analyzing why `opencode/deepseek-v4.1-flash` skipped confirm-first and blanket-routed all 6 `heartbreak-recovery` items to `agy-med`.
- Next: Ivan reviews `ivanbayuf/pipe-023-auto-split-gate` diff and approves merge to `main` (and pull into `~/code/product-workspace` so symlinked skills reflect `PIPE-023`).
- Status: done
