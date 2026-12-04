The delegation says repo-guard was verified this session and prior rounds already edited `global/process/prd.md` in this checkout (it shows as modified). Let me read the task log and reproduce the current state.
Reproduced: the rule appears in `documentation.md:20` and `prd.md:290` (inside the `#### Traceability` block at 288–292). Claiming the file lock, then deleting exactly that one bullet.
Now the verification:
The grep shows exactly one occurrence, in `documentation.md:20`. Checking the full diff name list (note: the worktree already had uncommitted changes from prior rounds before this step):
The pre-existing dirty worktree (from prior rounds) explains the long file list — it was identical before my edit (shown in my first `git status`). My step touched only `global/process/prd.md`. Verifying the block now has exactly 3 bullets, then releasing the lock and logging:
Lock released; the log entry wasn't written due to the failed first release call. Appending it now:
## Round 6 summary — TRACE-001, dedupe Source → Decision → Output rule

**Files changed**
- `global/process/prd.md` — deleted the one duplicate bullet at line 290 (`- Every phase doc ends with a short chain: Source → Decision → Output …`); `#### Traceability` heading and the 3 remaining bullets untouched.
- `docs/logs/TRACE-001.md` — appended the round-6 step log entry (required by AGENTS.md rule 4; no other files touched).

**Repro (before edit)**
```
global/standards/documentation.md:20:5. Every phase doc (Product → UX → UI → Dev) ends with a short chain: Source → Decision → Output, … — one line each.
global/process/prd.md:290:- Every phase doc ends with a short chain: Source → Decision → Output, … One line each.
```

**Verification (after edit, real output)**
- `grep -rn 'Source → Decision → Output' global/` → exactly ONE occurrence:
  ```
  global/standards/documentation.md:20:5. Every phase doc (Product → UX → UI → Dev) ends with a short chain: Source → Decision → Output, naming the input doc, the decision made, and the artifact produced — one line each.
  ```
- `git diff -- global/process/prd.md` → the Traceability block now shows exactly 3 bullets (Notion-canonical, existing prd.md flag rule, gated Notion-link update), heading unchanged. (Diff reads +5 vs HEAD because the whole block was added uncommitted in round 3; the round-6 change itself is only the removed bullet.)
- Block content check:
  ```
  #### Traceability
  - Each project's PRD and phase docs … root page is the single entry point …
  - If a project already has a prd.md … flag it and do not delete or modify it …
  - When a phase doc is published to Notion … on the user's "push", after review …
  → 3 bullets counted
  ```
- `git diff --name-only` — cannot list only prd.md: the worktree was already dirty from prior rounds (same file list confirmed in my initial `git status` before the edit, unchanged by this step except the prd.md edit). My edit touched only `global/process/prd.md`; `documentation.md`, `app-AGENTS.md`, `AGENTS.md` untouched. File lock claimed and released via `tasklock.py`. No commit, no push, no Notion.

**Left open:** none for this step — rule now lives once, in `documentation.md:20`. Unknowns: none.

DONE
