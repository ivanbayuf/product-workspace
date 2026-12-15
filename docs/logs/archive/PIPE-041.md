# PIPE-041 — retire the unused monorepo layer

## 2026-12-03 22:50 · contributor (Claude Code) · claude-opus-5-5 · remove projects/ + templates, align standards (branch claude/pipe-040-041-lighter-prompts)
- Read: AGENTS.md, README.md, global/standards/{approvals,documentation,handoffs,commits}.md, global/templates/*, indexes/projects.yaml; grep of product-workspace, ~/.orca/bots, ~/.hermes/profiles, heartbreak-recovery and meeting-transcriber AGENTS.md for links to templates/projects/standards (none outside this repo)
- Did: deleted `projects/` (only .gitkeep), `indexes/projects.yaml` (`projects: []`) and `global/templates/` (6 files, unreferenced). approvals.md: approvals recorded in the app repo's `docs/decisions/log.md` (was projects/<slug>/decisions + manifest). documentation.md: "Where artifacts live" points to `<app>/docs/` per app-AGENTS; dropped the "copy templates / register in projects.yaml" rule; Notion provenance goes in the task log. handoffs.md: "MiMo" → "the orchestrator (Orca or Hermes bot)". commits.md example path → `docs/ux/...`. AGENTS.md / README layout updated.
- Decided: trimmed the dead parts of approvals/documentation/handoffs in place instead of folding them into app-AGENTS.md (bots read app-AGENTS.md every step, so folding would lengthen their reading). Left the `projects/<slug>/<role>` branch in delegate/critique/orca-kit-lib role inference (harmless code path, comment only).
- Found: tests 45 passed; delegate-fallback, newfile-guard ALL PASS; repo-guard 48/0; notion 13 passed; orca-kit-doctor no failures; `todo.py digest` OK; all changed .md fences closed. Not checked: VPS app repos (`~/apps/*`) for links to the removed files.
- Next: Ivan / other IDE reviews PIPE-039 → PIPE-040 → PIPE-041 (stacked); merge in order; then soulgen on Orca + Hermes and one real fix per bot.
- Status: in review

## 2026-12-03 18:35 · contributor (Claude Code) · claude-opus-5-5 · merged to main
- Read: origin/main @ 0b6a662, claude/pipe-039-orchestrator-skim @ f615f1c
- Did: fast-forward merge into main (PIPE-039, 040, 041 together) and push origin/main; Ivan's uncommitted BENCH-001 / PIPE-036 registry entries and 2 locks were set aside and restored, still uncommitted
- Decided: Ivan, 2026-12-03 18:35: "okay merge it tomain"
- Next: Orca: soulgen --platform orca (done by Claude Code right after this entry); Hermes: pull main, soulgen --platform hermes, /new; one real task per bot to confirm behavior
- Status: done
