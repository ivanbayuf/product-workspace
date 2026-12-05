# PIPE-047 round 3: controlled restoration, pointer repair, MOVE evaluation

Status: candidate prepared and FROZEN for Opus independent review. NOT approved, NOT finalized, NOT committed. No regression run this round.

## Scope (Ivan's 2026-12-05 decisions)

1. Restore #143, #174, #179, #79 verbatim from the immutable 6,111-word baseline.
2. Repair the three dangling prompt-format pointers (#97, #181 relay, dry-run required phrases).
3. Evaluate M1/M2/M3 only; do not relocate.
4. For each MOVE: assess savings, loading frequency, behavioral dependencies, omission risk.
5. No arbitrary word-count reduction; mechanical compression is exhausted.

## Baselines (untouched, byte-identical before and after)

| Item | Path | Words | SHA256 |
|---|---|---|---|
| Historical original | `~/.hermes/cache/scratch/pipe047-phase1/phase2/original-6111w-SKILL.md` | 6111 | `a10ed0b2186bc1be7a119d10fac78f54ba26560d6c3e7215a94dd8fcf468829c` |
| Pre-round-4 candidate | `~/.hermes/cache/scratch/pipe047-phase1/phase2/candidate-3766w-SKILL.md` | 3766 | `02870ee666776eef05037ab0c1b730df05aefb7d19c505fa20a27b8aa3dc07f6` |

Both hashes re-measured after all edits and match the Phase 1 audit values. Neither file was edited.

## Candidate (new)

- Path: `global/skills/multi-model-pipeline/SKILL.md` plus `references/bug-fix-pipeline.md`.
- Word count: 3900 (was 3766). SHA256: `89eb72f21fee0a0319591836a13d7f4ea00cbc11033b8ae41ff719e07fa09565`.
- Delta vs pre-round-4 candidate: +134 words, from four restorations (+~34w) and the canonical prompt-format block (+~100w). No other text changed this round.
- Verified against the 3766 snapshot: exactly five hunks, listed below. Nothing else touched.

## Change 1: four rule restorations (verbatim from original)

| Rule | File / line | Restored text | Before |
|---|---|---|---|
| #143 | SKILL.md:215 | `PROPOSE downstream steps that use its output` | `PROPOSE downstream steps` |
| #174 | SKILL.md:275 | `record every mismatch as one line in` | `log mismatches in` |
| #179 | bug-fix-pipeline.md:8 | `only with no current phase classify from bug text alone` | `else classify from bug text` |
| #79 | SKILL.md:123 | `--task <task-id>` added to the ★ polish delegate command | flag absent |

Each restored phrase occurs exactly once in the target file (grep -Fc check). Source of each phrase is the corresponding line of the immutable original (SKILL.md lines 270, 364, 140; bug-fix-pipeline.md Stage 0 item 2).

## Change 2: pointer repair (single canonical block restores all three pointers)

The trimmed candidate dropped the canonical `Prompt format (always the same)` block from §4. Three live references dangled on it:

- SKILL.md:145 (#97): "Resume uses same prompt format".
- `references/bug-fix-pipeline.md`:22 (#181 relay): "relays it in the §4 park format: (1)...(2)...(3)".
- `references/dry-run-procedure.md`:14: "use the section 4 prompt format verbatim" and "contains the required phrases".

Repair: restored the original block verbatim (header, five-line prompt template, and the three notes on inputs-changed, option-3 timing/wait, skip semantics) into §4 between the Claude-limit bullet and "## 5. Parking and resume". No pointer text was deleted or reworded, so all three constraints keep their exact wording and now resolve to a real canonical format. This is the only reason the word count rises by ~100w; it is a restoration, not new content.

## Change 3: MOVE evaluation (evaluated only, nothing relocated)

Measurement basis: no offline tokenizer is installed (`tiktoken`, `tokenizers`, `transformers` all absent). Savings are word counts via `wc -w` with identical settings for all files; these are proxies, not Claude token counts. Per the loader audit, normal operation injects SKILL.md full text and only path strings for `references/*.md`, so a MOVE saves its words on every normal load but pays them back whenever a worker opens that reference with `skill_view(file_path=...)`.

### M1: §4 "Group, critic, Claude limits" (#91–#94), SKILL.md:137–141
- Measured block: 86 words including heading (82 for the four bullets).
- Runtime savings: ~86 words per normal load, the largest of the three. Loading frequency: the block sits in §4, which orchestrators read on every build/fix after "go"; the reference would load only if explicitly opened.
- Behavioral dependencies: #91 sequential phases / never collect decisions; #92 fewer swarm workers; #93 never silently continue with one critic; #94 ★ Claude limit → `agy-opus` or wait. All four fire mid-run under failure pressure, exactly when the orchestrator is least likely to pause and open a reference.
- Omission risk: HIGH (Phase 1 ranking #1 of the MOVE set). Recommendation: do not move.

### M2: §7 worker-diff/ship/no-auto-apply (#131–#134), now SKILL.md:204–207
- Measured block: 72 words. Net SKILL.md saving is lower, ~35–50 words, because `run-log.md` already carries #131/#132 equivalents; #133 ship sequence and #134 "never auto-apply VERDICT: fail" would have to be added there.
- Runtime savings: ~35–50 words per normal load; the reference loads only on explicit `skill_view`.
- Behavioral dependencies: #133 deploy/commit/update on "ship" with no `git apply`/re-verify/re-read; #134 review findings never auto-applied, fix is a NEW worker run. #134 is a data-safety gate that pairs with §6 #12.
- Omission risk: MEDIUM-HIGH. Low net gain against a safety rule. Recommendation: do not move.

### M3: §8 verification commands (#165 tail / #166), now SKILL.md:250–251
- Measured block: 34 words (two lines: doc/rule-only proof via `git diff --stat` + grep; `global/bin/`, `global/scripts/`, `global/bots/` checks including `soulgen.py --out-dir /tmp/soulgen-check` and "never overwrite live `~/.orca/bots` or `~/.hermes` from a worktree").
- Runtime savings: ~34 words per normal load. Loading frequency: §8 verification is read on every product-workspace fix; the target reference (`bug-fix-pipeline.md` or a verification reference) would load only when opened.
- Behavioral dependencies: the doc-edit proof guards against duplicate rule copies; the `soulgen.py` scratch-dir clause is what prevents a fix run from overwriting live bot and Hermes state.
- Omission risk: MEDIUM (data-safety clause). Recommendation: do not move.

Ranking by omission risk if relocated: M1 (HIGH) > M2 (MEDIUM-HIGH) > M3 (MEDIUM). All three stay in place this round.

## Regression / evaluation reuse

- No regression run this round, per instruction.
- Cached eval reuse is restricted to the exact matching version: `docs/dev/PIPE-047-compare-p2f.md` (ds-flash, 3766-word final, 11 scenarios x 2 versions = 22 runs, TOTAL_FAIL=0). It was produced on the PRE-restoration 3766 candidate, so it does not cover this new candidate and must not be cited as a pass for it.
- The other cached eval docs are from earlier versions/configs and are not reusable for this candidate.

## Governing principle

Reduce token consumption without sacrificing behavioral accuracy or mandatory constraints. This round added words only to restore lost behavior and make dangling constraints resolvable; it removed nothing and relocated nothing.

## Gate

Frozen for Opus independent review of the four restorations, the pointer repair, and the MOVE decisions. No approval or finalization until that review is complete.
