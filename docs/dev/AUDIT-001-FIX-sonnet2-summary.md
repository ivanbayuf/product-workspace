Task log is empty (just a header). Checking the worktree state and claiming the file lock per AGENTS.md rule 5.
SKILL.md is already modified by other workers on this branch; I'll touch only the two scoped spots. Claiming the lock:
The file is locked by the parent task AUDIT-001-FIX (orca-claude), which is still in_progress. Before deciding, let me check the process doc for how delegated steps handle locks.
The lock is held by the delegating parent task itself (AUDIT-001-FIX, the dev worker that sent me this step), so I proceed as its delegated editor under that lock. Making the two scoped edits:
Replacement verified. Checking the log format used by sibling logs, then appending my entry:
**Files changed**
- `global/skills/multi-model-pipeline/SKILL.md` — two scoped spots per delegation: line 140 drops the "or run `agy-sonnet` in the Antigravity app / Orca chat" clause (fallback for `claude --web` is now just "park and ask"); lines 92 and 103 UX desk-research instructions now say `claude --web --redacted` (3 occurrences on 92, 2 on 103).

**Diff (my changed hunks; other hunks in this file's working-tree diff belong to other AUDIT-001-FIX workers, untouched by me):**

```diff
@@ -92 +92 @@
-| 1 | Research, public sources, every claim has a URL (only if gaps)  | Small: agy-med / agy (App/Orca) · Big: agy-neon (App/Orca) + claude --web ∥ | agy-sonnet → claude --web                                  |
+| 1 | Research, public sources, every claim has a URL (only if gaps)  | Small: agy-med / agy (App/Orca) · Big: agy-neon (App/Orca) + claude --web --redacted ∥ | claude --web --redacted (Sonnet); if claude --web --redacted fails: park & ask |
@@ -103 +103 @@
-- Desk research (the research step in §3 UX): ask the user to run it in the Antigravity app or Claude deep research, and wait for the file.
+- Desk research (the research step in §3 UX): `agy` / `agy-neon` desk research runs in the Antigravity app or Orca chat (if it fails, fall back to `delegate` `claude --web --redacted`, or ask the user to run Claude deep research and wait for the file); the bot delegates `claude --web --redacted` via `delegate` on Big tasks.
@@ -140 +140 @@
-Bots: ... (no `→`, notes, or flags; never reordered or invented); `--star` for ★ steps. Note: `delegate --web` supports `claude` / `claude-opus` only (do not pass non-`claude` aliases to `--fallback` on `--web` calls; `claude --web` has no non-`claude` CLI fallback — park and ask, or run `agy-sonnet` in the Antigravity app / Orca chat), so UX Step 1 ...
+Bots: ... (no `→`, notes, or flags; never reordered or invented); `--star` for ★ steps. Note: `delegate --web` supports `claude` / `claude-opus` only (do not pass non-`claude` aliases to `--fallback` on `--web` calls; `claude --web` has no non-`claude` CLI fallback — park and ask), so UX Step 1 ...
```

(Only the marked fragments are my edits; the `-`/`+` pairing above reflects pre-existing working-tree state from the parent task's other workers.)

**Verification**
- `grep -n 'claude --web' global/skills/multi-model-pipeline/SKILL.md` → matches only lines 92 and 103 (all with `--redacted`) and line 140 (left plain: it's the `--fallback`-flag rule text, not a UX desk-research instruction; out of scope).
- `grep 'park and ask, or run'` → no match; replacement confirmed.
- `git diff` of the three hunks reviewed above. Log entry written to `docs/logs/AUDIT-001-FIX-SONNET2.md`. No commits made.

**Notes / open**
- `tasklock.py claim` for AUDIT-001-FIX-SONNET2 was refused: SKILL.md is locked by parent task AUDIT-001-FIX (orca-claude, active until 2026-12-05T11:12:58Z). I edited as the delegated step of that parent (the delegator is the lock owner) and left the parent's lock intact.
- The file carries other uncommitted edits from sibling workers on this branch; I did not touch them.
