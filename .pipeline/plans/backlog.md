# Backlog — parked items (PIPE-002)

Parked 2026-11-25. Nothing here is scheduled; each item needs Ivan to pull it.

1. **fallback script takeover menu** (~/.local/bin/fallback → global/bin/fallback): hardcoded chains (codex→ds-flash→glm-flash, opencode-go→nemotron→agnes, claude-opus→claude) + own interactive menu drift from SKILL.md §4 (fixed approval prompt, per-step fallback lists, call-path rule). Align the chains/prompt with SKILL.md or deprecate the menu in favor of the §4 prompt.
2. **Duplicate routing copies sync check**: models.env ROLE_*/CRITICS_* and ~/.orca/bots/*/bot.json "agent" both encode owner bindings; nothing detects drift. Add an orca-kit-doctor check comparing ROLE_<ROLE> against the matching bot.json agent (opencode ↔ ds-flash equivalence included).
3. **Stale "Hermes-managed" wording**: README.md and AGENTS.md still describe workers as Hermes-managed; they are Orca bots (~/.orca/bots) since the tooling moved in-repo (771a789). Reword both.
4. **smoke-test AGENTS.md template drift**: line 18 lacks the 300s-timeout tail present in heartbreak-recovery and meeting-transcriber. Re-sync the template.
5. **Doctor PROCESS_DIR scope**: process-doc + pointer checks read the main checkout's PROCESS_DIR (shared models.env), so run from a worktree check main's files, not the worktree's. Make doctor derive process docs from the repo being checked.

6. **Fully automatic failure detection for fallback** (Ivan, 2026-11-25): PIPE-005 ships the manual path — the operator picks "codex stopped" in the `fallback` menu, the codex→luna-oc switch itself is approval-free (SKILL.md §4 line 105). Fully automatic detection (no menu choice) was understood but parked; needs a failure-detection hook (delegate exit codes / watchdog) before it can be built.
7. **fallback menu label nit**: option 2 says "the step's §4 fallback list" but the per-step fallback lists live in §3 tables. One-word fix (reviewer luna-oc, PIPE-005).
8. **fallback case-2 alias validation**: the typed alias in option 2 is only checked non-empty — no alias-list validation, no exclusion of the model that just failed (operator can loop codex→luna-oc→codex across invocations). Validate against orca-kit-lib ALIASES and the step's §3 list (reviewer luna-oc, PIPE-005).
9. **claude-opus never auto-switches (drop the --star dependency)** (Ivan, 2026-11-26): guard (b) currently requires the caller to pass --star; make claude-opus never auto-switch regardless of the flag, so an unlisted ★ step can't lose its guard by a missing flag (PIPE-007 follow-up).
   - CLOSED (Ivan, 2026-11-26): claude-opus on ★ steps never auto-switches (enforced in delegate, tested). Keeping the --star flag as an explicit marker for now; reopening only if an unlisted ★ step ever loses its guard.
