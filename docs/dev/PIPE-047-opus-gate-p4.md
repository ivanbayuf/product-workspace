# PIPE-047 round 4: Opus final quality gate

**Reviewer:** claude-opus (read-only; I edited no files and ran no regression)
**Candidate:** `global/skills/multi-model-pipeline/SKILL.md`, 3860 words / 26016 bytes, sha256 `ac3d4315651fdca289eb9f9c0ee0f7c68ab822429f2547a7c202d23ce36babec` (I measured these myself)

## 1. Apply fidelity: confirmed

- I ran `diff .p3-review/frozen-candidate-3900w-SKILL.md global/skills/multi-model-pipeline/SKILL.md`. It shows exactly 6 single-line hunks, at lines 48, 89, 125, 129, 179 and 222. Nothing else changed and the line count is the same. The checkpoint is still 3900 words / 26244 bytes, sha256 `89eb72f2…a09565`. The difference is −40 words / −228 bytes, which matches the audit projection.
- Where each deleted clause still lives:
  - **P1:** `SKILL.md:17` says "ask only §6 #11 exceptions". `SKILL.md:179` has the full list: "Ask only for Critical ★, deleting data, merges, UX choices, or no allowed model left." Line 129 keeps "(§6 #11)" and #82's "not failed and not author". Nothing is lost.
  - **P2:** `SKILL.md:89` says "`agy` / `agy-neon` desk research runs in the Antigravity app or Orca chat". UX row 1 at `:76` also says "(App/Orca)". The constraints at 125 are intact. Nothing is lost.
  - **P3:** "§3 UX #1" points to `SKILL.md:76`, "| 1 | Discover + Define research: desk/competitors…". This matches how the file already refers to steps ("UX #5", "UI #6", "Dev #3"). The reference resolves.
  - **P4:** `SKILL.md:241` says "2 fails/quota → `agy-med` in 1 line (§6 #11)". This covers more than the deleted example, because it also includes quota. Nothing is lost.
  - **P5:** `SKILL.md:166` has "Opus (`agy-opus`, `claude-opus`) runs only on ★ steps" word for word. `:134` has "★ never drops below Opus". Nothing is lost.
  - **P7:** `SKILL.md:234` says "never delegate existing-file fixes/tweaks to `ds-flash`". `:230` says "never `Dev Step 1`/`ds-flash`". `:222` still says "brand-new feature/screen only → `ds-flash`". Nothing is lost.
- No rule was weakened or lost, and no reference was left pointing at nothing.

## 2. Preserved content: confirmed

- None of the six hunks touches these:
  - `:218` "PROPOSE downstream steps that use its output" (#143)
  - `:278` "record every mismatch as one line in" (#174)
  - `:123` `--task <task-id>`
  - The Prompt format block at `:143-155`
  - M1 (`:137-141`), M2 (`:204-207`), M3 (`:250-251`)
- `references/bug-fix-pipeline.md:8` reads "only with no current phase classify from bug text alone" (#179).
- Every `references/` file was last modified at or before 22:54. That is earlier than the checkpoint freeze (22:56) and the apply report (23:16), so no reference file was edited in round 4.

## 3. P6 decision: reject (keep the parenthetical at line 100)

- Row `SKILL.md:100` is labelled "Swarm ∥". The header at `:52` defines a swarm as "base pair + optional 3rd worker… (default 2)".
- If P6 removed "(1 base worker default; optional 2nd agy on complex screens)", the row on its own would read as a 2-worker swarm. A worker reading only the row would run two workers.
- The only thing that would correct this is the exception sentence at `:52`. Rule #62's checklist text also expects the condition to be in the row itself.
- The saving (10 words) is not worth the risk of using the wrong number of workers and paying for it.
- P6 was not applied, so this does not change the verdict on the candidate.

## 4. Keep-not-duplicate decisions: the report is right on all of them

- **D6:** Keep. The reasoning is the same as for P6 above.
- **D7 (`:41` vs `:193`):** Keep. §1 is where someone adds a model, so the "never add free models" prohibition is needed at that spot.
- **D8 (`:167` vs `:193`):** Keep. It is a short pointer inside a numbered standing rule (#104).
- **Doc-typo pointers (`:70`, `:90`, `:183`):** Keep. They are not true duplicates: `:70` sends "decisions" and `:90` sends "product questions" to Open decisions, while `:183` is the canonical rule.
- **"in 1 line" repeats in the §8 table (`:241-243`):** Keep. Each one belongs to a different escalation step.
- **Cross-file duplicates:** Keep all of them. This covers one-writer-per-file, reviewer family, verification, repo-guard, the state.json hand-edit rule and the prompt pointers. The reference files are loaded separately, so each needs its own copy.

## 5. Canonical locations D1–D5: agreed

- D1 → `:179` (full list), with `:17` as entry point
- D2 → `:89`
- D3 → `:166`, with the `:134` guard
- D4 → `:241`
- D5 → `:234`, with `:230`

These match my own reading of where each rule should be stated.

## 6. Checklist and regression review: verdicts supported, with caveats

- **Checklist:** `PIPE-047-review-p4.md` only gives totals ("192 of 192", missing 0). It has no per-rule evidence. I checked all 14 rules the six edits affect myself (#3, #25, #55, #62, #81, #82, #83, #87, #103, #115, #145, #150, #153, #158), and every one is covered. The rules file does list 192 numbered rules. So I accept the pass.
- **Raw outputs:** All 22 `route-*-p4.md` files exist and have 7/7 fields. Every controlled field in the comparison table matches the raw files. Scenario 10 NEW is 453 bytes. Both runs of scenario 11 (the `-p4-prior` backups and the files used in the report) agree on every controlled field, so picking one over the other changes nothing.
- **Variance history:** I checked the earlier runs the report cites, and they match:
  - S1: OLD p2f has fallback `none`.
  - S9: NEW p2f and p3f are `question`; OLD p3f is `question`.
  - S10: OLD shows n/a or question; NEW flips in p1r, p2n and p3f.
  - S2: OLD p2f and p2n are High/agy.
  - S5: OLD p2f is lookup.
  - S7: OLD p2f is y/y.
- **S9 and S10:** I accept these as sampling variance. Both sides flip between runs, and line `:188` was not touched in round 4.
- **S1:** I accept it as sampling variance, but it is the weakest call. See the follow-up below.

## Findings

- [FOLLOW-UP] `docs/dev/route-9-new-p4.md:2`: "Let me check how prior runs formatted scenario 9 and the scenario spec." `route-5-new-p4.md:2` says the same thing ("Let me check the most recent scenario-5 outputs"). In both runs the test model read earlier route outputs, not only the SKILL.md and template it was given, so those two NEW answers are not independent. `PIPE-047-compare-p4.md` does not mention this. It does not block: S5's controlled fields match, and no round-4 hunk touches the S9 rule (`:188`). Future regressions should block reads of `docs/dev/route-*`.
- [FOLLOW-UP] `docs/dev/route-1-new-p4.md:4` gives `fallback: none`. This is the first `none` on the NEW side in 8 runs; the earlier NEW runs (base through p3f) all gave `agy-med`. It appeared right after P4 removed "Minor `glm-flash` fails 2x → `agy-med`" from `:179`. OLD did give `none` once (p2f) and `:241` still states the rule, so variance is a fair reading but not a certain one. Re-run S1 a few times at the next regression, and restore the P4 example if `none` keeps appearing.
- [FOLLOW-UP] `docs/dev/PIPE-047-review-p4.md:9`: "Rules checked: 192 of 192." There is no per-rule table, so the claim can't be audited from the report itself. Only my spot-check above backs it.
- [FOLLOW-UP] `docs/dev/PIPE-047-review-p4.md` §7 flags "`PIPE-047-restore-p3-report.md` states the candidate is 3900 words" as inconsistent. That is wrong: the round-3 report correctly describes the 3900-word checkpoint. Drop this follow-up.
- [FOLLOW-UP] `docs/dev/PIPE-047-review-p4.md:1` and `docs/dev/PIPE-047-compress-p4-report.md:1` start with worker chatter ("I'll start by reading…", "Inputs read. Now measuring…"). Remove it before committing these as artifacts.
- [FOLLOW-UP] `docs/dev/PIPE-047-compare-p4.md:5` says differences "fall inside … a non-build S11", but S11 has no controlled-field difference. The wording is loose; the verdict is unaffected.
- [FOLLOW-UP] P6: reject. Keep `SKILL.md:100` "luna-oc (1 base worker default; optional 2nd agy on complex screens)" (see section 3).

## 7. Baseline integrity: confirmed

| File | sha256 (start) | Size |
|---|---|---|
| `.p3-review/original-6111w-SKILL.md` | `a10ed0b2…829c` | 6111 words / 41246 bytes |
| `.orig-SKILL.md` | `a10ed0b2…829c` | (identical to the original above) |
| `.p3-review/candidate-3766w-SKILL.md` | `02870ee6…dc07f6` | 3766 words |
| `.p3-review/frozen-candidate-3900w-SKILL.md` | `89eb72f2…a09565` | 3900 words |

All four hashes match the values stated in the reports. All `.p3-review` baselines are dated 22:56:28, before round 4 began. They are untracked files, so git history can't prove they were never touched; the hashes and timestamps are the evidence.

## Decision

There are no [BLOCKING] findings. I approve the frozen 3860-word candidate (sha256 `ac3d4315…babec`) for finalization as it stands, with P6 not applied. Merging to `main` still needs Ivan's explicit approval.

VERDICT: pass
