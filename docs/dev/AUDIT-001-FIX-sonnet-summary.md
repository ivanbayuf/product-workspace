### Files changed

- [AGENTS.md](file:///Users/ivanbayu/code/product-workspace-audit-fix/AGENTS.md#L43) — Updated High tier review fallback on line 43 to `agy-sonnet` → `claude`, or `agy-neon` when a Claude model (`agy-sonnet` or `claude`) authored the fix, parking/asking only when none can run.
- [bug-fix-pipeline.md](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/skills/multi-model-pipeline/references/bug-fix-pipeline.md#L48-L50) — Updated Medium (line 48) and High, Dev (line 50) reviewer fallback rules to the same `agy-sonnet` → `claude` / `agy-neon` (when Claude-authored) / park & ask rule.
- [SKILL.md](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/skills/multi-model-pipeline/SKILL.md#L92-L103) — Replaced UX Step 1 web research fallback (line 92) with `claude --web (Sonnet); if claude --web fails: park & ask`, updated line 103 so failed `agy`/`agy-neon` desk research falls back to `delegate` `claude --web`, and updated Dev Major review fallback on [line 300](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/skills/multi-model-pipeline/SKILL.md#L300).

### Verification

- Ran `git diff --stat && git diff -- AGENTS.md global/skills/multi-model-pipeline/references/bug-fix-pipeline.md global/skills/multi-model-pipeline/SKILL.md` (note: the working tree already had prior unstaged edits across 28 files).
- Ran `grep -n "codex when reset" AGENTS.md global/skills/multi-model-pipeline/SKILL.md global/skills/multi-model-pipeline/references/bug-fix-pipeline.md` — no matches on any of the edited review-fallback lines (only unrelated lines 77, 79, 130 in `SKILL.md`).
- Re-read `SKILL.md` lines 90–105 to confirm the UX Step 1 and desk research wording.

### Git diff (edited hunks)

```diff
--- a/AGENTS.md
+++ b/AGENTS.md
@@ -40,7 +40,7 @@ Moved from SKILL.md §8 (PIPE-040).
 - Tier mapping for `product-workspace`:
   - `Minor (glm-flash)`: 1–2 isolated wording/config spots with no behavior change.
   - `Medium (agy-med, fallback agy-sonnet)`: multi-file rule/doc edits, or any change to `global/bots/`, `global/bin/`, or `global/scripts/`.
-  - `High (Dev Step 1→3, review agy-neon)`: new scripts/tools, cross-file behavior changes, or `Medium` still failing.
+  - `High`: brand-new scripts/tools → `Dev Step 1→3` (review `agy-neon`); cross-file behavior changes or `Medium` still failing on existing files → `agy` (fallback `agy-sonnet`, review `agy-sonnet` — if blocked, `claude` reviews; if a Claude model (`agy-sonnet` or `claude`) authored it, `agy-neon` reviews instead; park & ask only when none can run; never `Dev Step 1` / `ds-flash`).
```

```diff
--- a/global/skills/multi-model-pipeline/references/bug-fix-pipeline.md
+++ b/global/skills/multi-model-pipeline/references/bug-fix-pipeline.md
@@ -45,9 +45,9 @@ The author never checks its own work. Compare model families, so `agy-sonnet` an
 | Tier | Reviewer |
 |---|---|
 | Minor | `ds-flash`, read-only, on the diff (`critique <diff> --only ds-flash --role dev`), chained in the same shell call as the fix |
-| Medium | `agy-sonnet`, on the diff only, when the fix touched more than one file or any shared component |
+| Medium | `agy-sonnet`, on the diff only, on every Medium fix (if `agy-sonnet` is blocked, `claude` reviews; if a Claude model (`agy-sonnet` or `claude`) authored the fix, `agy-neon` reviews instead; park & ask only when none can run) |
 | High, UI | `agy`, on the diff, checking against the pilot or approved artifact (a first pass; the user's Design QA is the real review) |
-| High, Dev | Dev Step 3 review by `agy-neon`, security plus acceptance criteria |
+| High, Dev | Brand-new code: Dev Step 3 review by `agy-neon`, security plus acceptance criteria; existing-file fixes by `agy`: `agy-sonnet` on the diff (if `agy-sonnet` is blocked, `claude` reviews; if a Claude model (`agy-sonnet` or `claude`) authored the fix, `agy-neon` reviews instead; park & ask only when none can run) |
```

```diff
--- a/global/skills/multi-model-pipeline/SKILL.md
+++ b/global/skills/multi-model-pipeline/SKILL.md
@@ -89,19 +89,19 @@
 | 1 | Research, public sources, every claim has a URL (only if gaps)  | Small: agy-med / agy (App/Orca) · Big: agy-neon (App/Orca) + claude --web ∥ | claude --web (Sonnet); if claude --web fails: park & ask |
...
+- Desk research (the research step in §3 UX): `agy` / `agy-neon` desk research runs in the Antigravity app or Orca chat (if it fails, fall back to `delegate` `claude --web`, or ask the user to run Claude deep research and wait for the file); the bot delegates `claude --web` via `delegate` on Big tasks.
...
-| **High** | ... | **UI High:** ...<br>**Dev Major:** **Full Dev pipeline** (`Step 1→3`, review `agy-neon`).<br>*(UX choice → UX Step 5; `tokens.json` values → `agy-sonnet` → `claude`.)* |
+| **High** | **UI High:** single item `>3` UI components/files, pilot/visual direction flaw, or still broken after Medium (`agy-med`)<br>**Dev Major:** cross-layer, 3D, audio, auth, user data, API, intermittent, or device-only bug (e.g. iOS Safari) | **UI High:** **`agy`** (`gemini-4-hydrogen-high`; fallback **`agy-sonnet`**, park & ask before **`claude`** Sonnet).<br>**Dev Major:** brand-new scripts/tools → **Full Dev pipeline** (`Step 1→3`, review `agy-neon`); existing files → **`agy`** (fallback **`agy-sonnet`**, park & ask before **`claude`**; review **`agy-sonnet`** — if blocked, `claude` reviews; if a Claude model (`agy-sonnet` or `claude`) authored the fix, `agy-neon` reviews instead; park & ask only when none can run; never `Dev Step 1` / `ds-flash`).<br>*(UX choice → UX Step 5; `tokens.json` values → `agy-sonnet` → `claude`.)* |
```

### Open items

- No commits were made. `docs/logs/AUDIT-001-FIX-SONNET.md` only had its header (`# Task log: AUDIT-001-FIX-SONNET`) and was not modified.
- Skipped running any test suites (wording-only doc edits).
