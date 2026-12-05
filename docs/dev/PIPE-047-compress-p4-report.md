Inputs read. Now measuring exact word/byte deltas for each candidate edit (read-only shell, no files written):
# PIPE-047 round 4 conservative compression audit

Verified first: `.p3-review/frozen-candidate-3900w-SKILL.md` = 3900 words / 26244 bytes, sha256 `89eb72f21fee0a0319591836a13d7f4ea00cbc11033b8ae41ff719e07fa09565` (matches spec). Live `global/skills/multi-model-pipeline/SKILL.md` is byte-identical to the checkpoint (same sha256); its line numbers are used below. No file was edited, created, or deleted. No tokenizer is installed; all measurements are word/byte proxies (whole-line old vs new, whitespace-token counts and UTF-8 byte lengths, identical settings on both sides).

## 1. Repeated concepts

Locations are `frozen-candidate-3900w-SKILL.md:<line>` (= SKILL.md:line).

| Concept | Locations | Wording (abridged, exact where quoted) | Same rule twice or related-different |
|---|---|---|---|
| Paid models / Data rule | 22, 41, 167, 193 | 22: "Raw research → paid models (`Data rule`)"; 41: "Every §1 model is paid; never add free models without updating `Data rule`."; 167: "Raw interviews go to paid models only (`Data rule`; all §1 models are paid)."; 193: full canonical "Raw research (interviews, participant details) goes only to paid models: … never add free models without updating this rule." | 22/167 are pointers + #104; 41 tail and 193 tail state the same prohibition twice. Safety repetition kept (see §2). |
| Opus only on ★ | 48, 134, 166, 244 | 48: "Opus runs ONLY on ★ steps."; 134: "★ never drops below Opus"; 166: "Opus … runs only on ★ steps; `agy-opus` `--edits` only on ★"; 244: "never auto-triggered or dropped < Opus" | 48's clause = same rule as 166; 134/244 are related-different (switch guard, critical-tier rule). |
| Ask-only gate | 17, 129, 139, 179 | 17: "ask only §6 #11 exceptions"; 129: "Ask only for §6 #11 exceptions."; 139 (M1, frozen): "ask only per §6 #11"; 179: full list "Critical ★, deleting data, merges, UX choices, or no allowed model left" | 129 sentence = same rule as 17 and 179 (pointer without the list); 139 is the M1 frozen block. |
| Recommended option + 1-line switch report | 17, 129, 179, 241–243, 188 | 17: "recommended option, 1-line switch report"; 129: "pick recommended model … report switch in 1 line"; 179: "take recommended option in 1 line"; table cells "in 1 line" per escalation | Related-different rules (#3, #82 with "not author" clause unique to 129, #115, #88, #158–#160). Keep all. |
| Desk research runs in Antigravity app / Orca chat | 89, 95, 125 | 89: "`agy` / `agy-neon` desk research runs in the Antigravity app or Orca chat (if it fails, fall back to `delegate` `claude --web --redacted`, or ask the user to run Claude deep research and wait for the file)"; 95: UI moodboards helper (different rule); 125: "…so UX Step 1 `agy` / `agy-neon` desk research runs in the Antigravity app / Orca chat." | 125's "so"-clause = same rule as 89; 95 is a different rule (#57). |
| Minor `glm-flash` fails → `agy-med` | 179, 241 | 179: "Minor `glm-flash` fails 2x → `agy-med`"; 241: "2 fails/quota → `agy-med` in 1 line (§6 #11)." | Same rule twice; 241 is the operative tier map and also covers quota. |
| `ds-flash` never fixes existing files | 222, 230, 234 | 222: "`fix` routing: existing UI/code bugs → `Bug triage` (never `ds-flash`)"; 230: "never `Dev Step 1`/`ds-flash`"; 234: "`ds-flash` is ONLY for brand-new features/screens … never delegate existing-file fixes/tweaks to `ds-flash`" | Same rule three times; each copy anchors a different checklist rule ID (#145, #150, #160, #153). Only the 222 parenthetical is proposed for deletion. |
| UI #6 worker count | 52, 100 | 52: "UI #6 defaults 1 worker (optional 2nd `agy` on complex screens)"; 100: "luna-oc (1 base worker default; optional 2nd agy on complex screens)" | Same rule twice (proposed as JUDGMENT). |
| Doc-typo exception | 70, 90, 183 | 70: "Small factual doc typos: fix yourself (§6 #11); decisions → 'Open decisions'"; 90: same + "product questions"; 183: canonical #11i | Related-different: per-phase pointers + canonical. Keep. |
| One writer per file | 236 (+ bug-fix-pipeline.md:26) | 236: "sequentially on same file (never 2 parallel writers)"; ref: "One writer per file (never parallel or same-turn)" | Cross-file; the reference loads only during bug fixes. Keep both. |
| Prompt format | 143–155 canonical; pointers at 159, bug-fix-pipeline.md:22, dry-run-procedure.md:14 | "Resume uses same prompt format"; "relays it in the §4 park format"; "use the section 4 prompt format verbatim … required phrases" | Pointers, not duplicates. Keep. |
| Reviewer family check | 164, 129 (partial), bug-fix-pipeline.md:37 | 164: "author check compares model families (`agy-sonnet`, `claude` = same family; skip both if either wrote it)"; 129: "not author" (selection default, #82) | Related-different. Keep. |
| Verification repro before/after | 248, bug-fix-pipeline.md:17–22, 33 | Cross-file; SKILL.md is canonical via ref pointers ("follow `SKILL.md §8 'Verification'`"). Keep. | Cross-file, not SKILL.md-internal. |
| repo-guard | 172–175, bug-fix-pipeline.md:7 | Ref: "`delegate --edit` enforces `repo-guard check` … non-zero exits stop repo work" | Cross-file pointer summary. Keep. |
| `state.json`/`runs.jsonl` never hand-edited | 202, dry-run-procedure.md:9 | Keep (cross-file). | |
| Observation-only dry runs | 207, 278–280 | 207: §7 pointer + "never log unproduced outputs"; 278: frozen #174 phrase; 279/280: #135/#175 clauses | Related-different clauses. Keep. |

## 2. Genuine duplicates

| ID | Locations | Proposed canonical | Dependency check | Safe |
|---|---|---|---|---|
| D1 | 129 vs 17, 179 | Canonical ask-only gate at 179 (full list) and 17 (When to Use); delete sentence "Ask only for §6 #11 exceptions." at 129 | #82's unique "not failed and not author" clause stays at 129; #83 covered at 179; #3 covered at 17. No rule ID depends on 129's copy. | Y |
| D2 | 125 vs 89 | Canonical app/Orca consequence at 89 (UX rules); delete "so UX Step 1 `agy` / `agy-neon` desk research runs in the Antigravity app / Orca chat." at 125 | Constraints at 125 intact (`claude`/`claude-opus` only, no non-`claude` `--fallback`, ask if fails). Consequence text present at 89. | Y |
| D3 | 48 vs 166, 134 | Canonical "Opus runs only on ★ steps" at 166 (#103) + guard at 134; delete "; Opus runs ONLY on ★ steps." at 48 | #25's substance "ends with `agy-opus`/`claude-opus`" stays at 48; the ONLY-clause remains verbatim at 166. | Y |
| D4 | 179 vs 241 | Canonical Minor→`agy-med` escalation at 241 (§8 Minor row, includes quota case); delete "; Minor `glm-flash` fails 2x → `agy-med`" from 179 | #158 covers it; #115 keeps its other two examples (unrun review, round limit). | Y |
| D5 | 222 vs 234, 230 | Canonical prohibition at 234 (#153) + 230 (#150); delete " (never `ds-flash`)" from 222 | #145's "existing UI/code bugs → `Bug triage`" stays; prohibition verbatim at 234. | Y |
| D6 | 52 vs 100 | Canonical worker count at 52 (#27); delete parenthetical from 100 row | Rule #62's checklist text includes the parenthetical locally — substance remains at 52, two lines above the row. | keep, not a safe duplicate → classified JUDGMENT (P6) |
| D7 | 41 vs 193 | Canonical prohibition at 193 (Data rule) | Checklist #21's text includes the clause locally; §1 is where a model would be added. | keep, not a safe duplicate |
| D8 | 167 vs 193 | Canonical at 193 | #104's checklist text includes "all §1 models are paid" locally. | keep, not a safe duplicate |

## 3. Verbose / transitional wording proposals

| ID | file:line | Old text (exact) | New text (exact) | Δ words | Δ bytes | Class | Risk |
|---|---|---|---|---|---|---|---|
| P1 | SKILL.md:129 | `report switch in 1 line. Ask only for §6 #11 exceptions.` | `report switch in 1 line.` | −6 | −33 | MECHANICAL | LOW |
| P2 | SKILL.md:125 | `only (no non-\`claude\` \`--fallback\`; ask if fails), so UX Step 1 \`agy\` / \`agy-neon\` desk research runs in the Antigravity app / Orca chat.` | `only (no non-\`claude\` \`--fallback\`; ask if fails).` | −17 | −87 | MECHANICAL | LOW |
| P3 | SKILL.md:89 | `Desk research (the research step in §3 UX):` | `Desk research (§3 UX #1):` | −3 | −18 | MECHANICAL | LOW |
| P4 | SKILL.md:179 | `(unrun review → rerun once with next reviewer; Minor \`glm-flash\` fails 2x → \`agy-med\`; round limit → +1 tier)` | `(unrun review → rerun once with next reviewer; round limit → +1 tier)` | −6 | −42 | MECHANICAL | LOW |
| P5 | SKILL.md:48 | `ends with \`agy-opus\`/\`claude-opus\`; Opus runs ONLY on ★ steps.` | `ends with \`agy-opus\`/\`claude-opus\`.` | −6 | −29 | MECHANICAL | LOW |
| P7 | SKILL.md:222 | `→ \`Bug triage\` (never \`ds-flash\`);` | `→ \`Bug triage\`;` | −2 | −19 | MECHANICAL | LOW |
| P6 | SKILL.md:100 | `luna-oc (1 base worker default; optional 2nd agy on complex screens)` | `luna-oc` | −10 | −61 | JUDGMENT | MEDIUM |

None of P1–P7 touches: the frozen restorations (#143 at 218, #174 at 278, #179 at bug-fix-pipeline.md:8, `--task <task-id>` at 123), the M1 block (137–141), M2 (204–207), M3 (250–251), or the `Prompt format (always the same)` block (143–155). M1/M2/M3 in-place trims: none proposed (no purely mechanical wording slack found inside them).

Transitional wording (task 4): no filler found. The document is already telegraphic; the only explanatory prose is P2's "so"-clause (classified above) and P3's verbose label. Everything else is condition-bearing.

## 4. Rules kept unchanged

- Frozen round-3 restorations: #143 "PROPOSE downstream steps that use its output" (218); #174 "record every mismatch as one line in" (278); #179 "only with no current phase classify from bug text alone" (bug-fix-pipeline.md:8); #79 "`--task <task-id>`" on the ★ polish delegate command (123). Untouched.
- Canonical `Prompt format (always the same)` block (143–155) including the three notes (153–155). Untouched.
- M1 (137–141), M2 (204–207), M3 (250–251): not relocated, no proposals inside them.
- Unique one-occurrence rules: all kept (e.g. #4 `--redacted` at 22, #22 at 45, #26 at 52, #86 at 133, #97 at 159, #99 at 159, #136 at 207, #136–#175 dry-run clauses at 278–280).
- Kept duplicates (not safe to delete; each copy anchors a distinct checklist rule ID or a safety entry point): D6, D7, D8 (§2), doc-typo pointers 70/90/183, "in 1 line" escalation repeats in the §8 table, one-writer-per-file (236 + ref), reviewer family (164 + ref), verification (248 + ref), repo-guard (172–175 + ref), state.json hand-edit (202 + dry-run ref), prompt pointers (159 + refs).

## 5. Rule-coverage check (192 rules)

Method: the six MECHANICAL proposals delete only copies whose substance exists verbatim (or near-verbatim with equal or broader scope) elsewhere in the candidate; every other rule line is untouched. Affected checklist rules were re-checked one by one:
- P1 → #83 (full ask-only list remains at 179), #3 (at 17). #82 intact at 129.
- P2 → #81 constraints intact at 125; app/Orca consequence covered by #55 (at 89).
- P3 → #55 intact; "(§3 UX #1)" resolves to the same UX table row 1.
- P4 → #158 covered by 241 (including quota trigger); #115 keeps "unrun review" and "round limit → +1 tier".
- P5 → #103 verbatim at 166; #87 at 134; #25's tier-end substance intact at 48.
- P7 → #153 verbatim at 234; #150 at 230; #145's routing substance intact at 222.

Result: no rule weakened or lost; no BLOCKING findings.

## 6. Totals

- Checkpoint: 3900 words / 26244 bytes
- Mechanical proposals: 6 (P1, P2, P3, P4, P5, P7); total delta −40 words / −228 bytes (−6−17−3−6−6−2 w; −33−87−18−42−29−19 b)
- Projected mechanical-only candidate: 3900 − 40 = **3860 words** / 26244 − 228 = **26016 bytes**
- Diff size: 6 hunks, 6 changed lines (one single-line edit per proposal, all on distinct lines)
- Judgment proposals: 1 (P6, −10w/−61b if accepted; not counted in the projection)

## 7. Behavioral risks

| ID | Risk | Level |
|---|---|---|
| P1 | A §4-only reader could miss the ask gate; mitigated — the line keeps its "(§6 #11)" tag and the gate stays at 17 and 179 (with the full exception list). No pointer breaks. | LOW |
| P2 | Bots line loses the rationale for why desk research runs outside `delegate --web`; constraint itself intact, consequence remains at 89 (#55). | LOW |
| P3 | Label compression could mis-resolve the step if "§3 UX #1" were ambiguous — it is not: UX table row 1 is "Discover + Define research". | LOW |
| P4 | #11c loses one escalation example locally; the operative Minor-tier rule (#158) at 241 still carries it, including the quota case. | LOW |
| P5 | §2 loses emphasis of the ONLY-Opus constraint; it remains verbatim at 166 and as a guard at 134. | LOW |
| P7 | `fix` routing loses a local negative-constraint reminder; prohibition remains verbatim at 234 and at 230. | LOW |
| P6 | Worker-count spec for UI #6 would live only in the §3 header Exception line (52) instead of the row itself; a reader applying the row alone could miss it. Structural move of a condition between header and table. | MEDIUM |

No HIGH-risk proposals, so no proposal was forced out of MECHANICAL by the risk rule.

## 8. Recommendation

Mechanical set safe for a separate candidate: **Y** — apply P1, P2, P3, P4, P5, P7 only (−40w/−228b → 3860w/26016b), then re-run the checklist review and regression on the new candidate; this audit did not run either. Opus must review: P6 (JUDGMENT, MEDIUM), plus the explicit "keep, not a safe duplicate" decisions (D6–D8, doc-typo pointers, §8 table "in 1 line" repeats, and all cross-file duplicates), and confirm the D1–D5 canonical locations match its reading of rule emphasis.

AUDIT_COMPLETE
