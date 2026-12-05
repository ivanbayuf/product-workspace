# PIPE-047 round 4 apply report — six mechanical edits (P1/P2/P3/P4/P5/P7)

Spec: `.p4-apply-spec.md`. Target: `global/skills/multi-model-pipeline/SKILL.md`.
Pre-edit check: live SKILL.md sha256 was `89eb72f21fee0a0319591836a13d7f4ea00cbc11033b8ae41ff719e07fa09565` — byte-identical to `.p3-review/frozen-candidate-3900w-SKILL.md`. Each of the six old strings occurred exactly once (verified before editing). Applied via a Python script with `assert s.count(old)==1` per edit.

## Edits applied

- P1 (line 129): `report switch in 1 line. Ask only for §6 #11 exceptions.` → `report switch in 1 line.`
- P2 (line 125): `only (no non-\`claude\` \`--fallback\`; ask if fails), so UX Step 1 \`agy\` / \`agy-neon\` desk research runs in the Antigravity app / Orca chat.` → `only (no non-\`claude\` \`--fallback\`; ask if fails).`
- P3 (line 89): `Desk research (the research step in §3 UX):` → `Desk research (§3 UX #1):`
- P4 (line 179): `(unrun review → rerun once with next reviewer; Minor \`glm-flash\` fails 2x → \`agy-med\`; round limit → +1 tier)` → `(unrun review → rerun once with next reviewer; round limit → +1 tier)`
- P5 (line 48): `ends with \`agy-opus\`/\`claude-opus\`; Opus runs ONLY on ★ steps.` → `ends with \`agy-opus\`/\`claude-opus\`.`
- P7 (line 222): `→ \`Bug triage\` (never \`ds-flash\`);` → `→ \`Bug triage\`;`

P6 not applied (excluded by spec). M1/M2/M3 not relocated. No baseline/reference/log file touched. No commit, no push, no regression, no Opus call.

## Verification outputs (worktree root)

1. `wc -w -c global/skills/multi-model-pipeline/SKILL.md`
```
 3860 26016 global/skills/multi-model-pipeline/SKILL.md
```
(matches spec expectation: 3860 words / 26016 bytes)

2. `sha256sum .p3-review/frozen-candidate-3900w-SKILL.md`
```
89eb72f21fee0a0319591836a13d7f4ea00cbc11033b8ae41ff719e07fa09565  .p3-review/frozen-candidate-3900w-SKILL.md
```
(matches spec; checkpoint untouched. Also verified untouched: candidate-3766w `02870ee6…`, original-6111w and `.orig-SKILL.md` `a10ed0b2…`)

3. `git diff --numstat -- global/skills/multi-model-pipeline/SKILL.md`
```
126	137	global/skills/multi-model-pipeline/SKILL.md
```
NOT 6/6: this diff is against the last commit, and the round-3 restoration (3900w candidate) is uncommitted in the working tree (round-3 log entry says "no commit"), so the HEAD-relative diff also shows the pre-existing round-3 changes. The correct baseline is the frozen checkpoint, and the diff against it is:
```
6	6	.p3-review/frozen-candidate-3900w-SKILL.md => global/skills/multi-model-pipeline/SKILL.md
```
(exactly 6 added / 6 deleted, as the spec expected.)

4. Full diff — vs HEAD it contains the pre-existing uncommitted round-3 restoration plus these six edits (too large to isolate them); the meaningful check is the diff against the frozen checkpoint, which is exactly this and nothing else:
```
@@ -48 +48 @@
-- Critical (★): ends with `agy-opus`/`claude-opus`; Opus runs ONLY on ★ steps.
+- Critical (★): ends with `agy-opus`/`claude-opus`.
@@ -89 +89 @@
-- Desk research (the research step in §3 UX): `agy` / `agy-neon` desk research runs …
+- Desk research (§3 UX #1): `agy` / `agy-neon` desk research runs …
@@ -125 +125 @@
-… (no non-`claude` `--fallback`; ask if fails), so UX Step 1 `agy` / `agy-neon` desk research runs in the Antigravity app / Orca chat.
+… (no non-`claude` `--fallback`; ask if fails).
@@ -129 +129 @@
-… report switch in 1 line. Ask only for §6 #11 exceptions.
+… report switch in 1 line.
@@ -179 +179 @@
-… (unrun review → rerun once with next reviewer; Minor `glm-flash` fails 2x → `agy-med`; round limit → +1 tier)…
+… (unrun review → rerun once with next reviewer; round limit → +1 tier)…
@@ -222 +222 @@
-- `fix` routing: existing UI/code bugs → `Bug triage` (never `ds-flash`); …
+- `fix` routing: existing UI/code bugs → `Bug triage`; …
```
Only the six edits; the frozen round-3 restorations (#143, #174, #179 partial, #79 `--task <task-id>`) and the `Prompt format (always the same)` block are untouched by this diff.

5. Old strings gone / new strings occur exactly once (`grep -cF` counts on the target file):
```
0 : report switch in 1 line. Ask only for
0 : Antigravity app / Orca chat.
0 : the research step in §3 UX
0 : Minor `glm-flash` fails 2x
0 : Opus runs ONLY on ★ steps.
0 : (never `ds-flash`)
1 : report switch in 1 line.
1 : only (no non-`claude` `--fallback`; ask if fails).
1 : Desk research (§3 UX #1):
1 : (unrun review → rerun once with next reviewer; round limit → +1 tier)
1 : ends with `agy-opus`/`claude-opus`.
1 : → `Bug triage`;
```

## Final counts

- 3860 words / 26016 bytes (checkpoint 3900w / 26244b; delta −40w / −228b, matching the audit projection).

## Open items (not done here)

- Checklist review, regression, and Opus gate on the new 3860w candidate: not run (out of scope for this step).
- P6 and the keep-not-duplicate decisions (D6–D8 etc.): untouched, still pending Opus review per the round-4 audit.
- Opus availability: still blocked until 2026-12-07T04:31:01Z per the round-3 log entry.
- Caveat on `git status`: `docs/logs/PIPE-047.md` and the four `references/` files show as modified vs HEAD — pre-existing uncommitted round-3 state; not touched by this step.
