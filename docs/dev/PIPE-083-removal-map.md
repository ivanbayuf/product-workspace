# PIPE-083: app-AGENTS.md and souls → framework style

Backup: tag `souls-app-agents-backup-2026-12-08` (5347c5a). Words: app-AGENTS.md 1,826 → about 1,410; all rendered souls 11,022 → about 9,880.

## app-AGENTS.md

| Old | Now |
|---|---|
| "push" flow (one long bullet) | Product/UX: Notion and git, principles 2–4 + Facts |
| Git mirror (one long bullet) | Principles 5–6 + Facts (mirror steps, docs-only PR approval) |
| Precedence (Notion vs git) | Principles 1 and 7 |
| "push": no pre-flight, go or checks | Kept (principle 2). Critique status moves to the draft shown in chat (SKILL G9) |
| Orchestrator scope line | Same rules, shorter; now says reading logs and worker output to report facts is fine (fixes the clash with SKILL Principle 6) |
| Product/UX orchestrator scope ("per Rule #11") | Orchestrator and workers section + principle 4; dangling "Rule #11" gone |
| Step 4 delegate mechanics (timeouts, re-run, one `--in`) | Removed: in SKILL Tools. Kept: `~/.local/bin/delegate`, `--edit` `--out` is a summary |
| Pre-flight scope (Product/UX) | One line: the Task line names the pages in scope |
| Project memory "commit with the next push" | "the next mirror commits it" (push touches no git); mirror now lists `docs/context.md` |
| Bug fixes pointer, `ds-flash` | Removed: SKILL Model menu + Lesson 2 |
| "Stop at gates" | Removed: SKILL G10 |
| Notion structure, Never, Context and tokens | Kept, lightly trimmed |

## Souls (soul-template.md + souls.json)

| Old | Now |
|---|---|
| "Stop at every gate" ×12, "Pre-flight and go" ×12 | Once in the template |
| "Fallbacks after go: take the recommended option…" ×10 | Template: handle fallbacks and pipeline questions yourself, ask only when it's Ivan's call (Principle 8); now also on Product and Dev bots |
| "Task Router" + "Decide the role … (small-task path)" | One Router bullet; "small-task path" (v1) gone |
| "primary alias" in pipeline intros | "even on your own model" |
| "Data rule" bullets (UX, UI) | Removed: SKILL G2 |
| UI delegate details (one `--in`, foreground, `~/.local/bin`) | Removed: SKILL Tools / app-AGENTS |
| "route through Dev triage" | "follow its AGENTS.md, 'Changing product-workspace'" |

## SKILL.md
- G9: critique status is shown with the substantive Product/UX draft in chat ("critique: <file>" or "no critique: <why>"); "push" writes straight away.

## Tests
- `test_soulgen.py`: checks the Notion principles stay in app-AGENTS.md, the G9 wording, and that stale v1 wording is gone.
