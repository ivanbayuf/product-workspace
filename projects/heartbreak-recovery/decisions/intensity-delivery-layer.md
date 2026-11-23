# Decision Record — Intensity and emotion as a delivery layer, not an HMW

**Project:** heartbreak-recovery · **Date:** 23 Nov 2026 · **Type:** direction

## Decision

1. **Intensity and emotion selection are delivery constraints, not a fourth HMW.** They enter Define 2.1 through a new **cross-cutting moderator** layer and a new **Delivery rule** branch in Step 3. The HMW queue, the lead (HMW 1), the fall condition and every existing tier and status are unchanged.
2. **Dominant-emotion identification is not built.** No classifier, no "you are feeling X", no silent ordering. Replaced by multi-select emotions with per-emotion intensity and a user-chosen, reason-stating start point.
3. **Severity and intensity are separate axes and are never multiplied.** Intensity does not raise severity and does not feed the safety path.

## Context

Ivan identified a gap: *"intervention is different based on emotional intensity; if a user experiences multiple emotions we need to know which emotion is the strongest so we can pick the correct intervention."*

Reviewing 2.1–2.4 against 33 Scopus sources produced two different verdicts for the two halves of that sentence:

- **Intensity:** supported, in a narrower form. High intensity shifts preference toward distraction and makes it relatively more efficient (Shafir 2015, within-subject ERP, ηp² = 0.42; Sheppes 2011/2014), but **reappraisal still works** at high intensity (ηp² = 0.61 versus watch control) and no source shows it becoming harmful. Two commonly-cited papers were excluded as misattributions: Sheppes & Meiran 2007 (timing) and Troy 2013 (controllability).
- **Dominant emotion:** not supported. Mixed emotions are simultaneous, not indecision (Larsen & McGraw 2011); post-breakup love, anger and sadness are separable and co-occurring (Sbarra & Ferrer 2006); low differentiation predicts **ineffective use**, not **wrong selection** (Kalokerinos 2019, N=200 + N=101); no validated dominance instrument exists; retrospective single-label intensity reports are reconstructed from beliefs (Robinson & Clore 2002; Barrett 2004).

The structural finding: 2.1's model ranks competing **problems** and has two ad-hoc escape hatches (the floor, the safety flag). A moderator pushed through the ranking fails its gate correctly and produces "Not a priority HMW" — arithmetically right, substantively wrong. Adding a third, *named* escape hatch fixes the model without weakening the threshold discipline.

Full argument: [review](../ux/findings/review-2.1-to-2.4-intensity-gap.md).

## Alternatives considered

| Option | Pros | Cons |
| --- | --- | --- |
| **Chosen:** moderator layer + Delivery rule branch, no new HMW | Keeps every existing tier and status; no re-prioritisation; gives future "it depends" findings a home; adds one field per check-in and one label per option | Adds a branch to Step 3 that could be abused to smuggle patterns past the gate — mitigated by a three-part test in the revision |
| Add "HMW 4 — intensity" | Visible; looks like a direct answer | Intensity is not a stated user need; fails Tier A (no prospective evidence) and the reach gate (never asked); duplicates HMW 1/1B/2; its answer is "deliver the others differently", not a fourth surface |
| Build the dominant-emotion classifier | Matches the original request literally; feels smart | No validated measurement; contradicts mixed-emotion evidence; would silently mislabel; adds an effectiveness claim the evidence cannot support |
| Do nothing (intensity is already handled by "where to start") | No change; no risk | 2.2's "where to start" is a capacity statement, not an intensity one; the product's core input remains unspecified; the gap returns at 3.1 |

## Outcome

- **Approved by:** **pending.** This record is not an approval. Two items in 2.4 (principle 5 amendment, new principle 6) are **decided-item changes** and require Ivan's explicit confirmation.
- **Applies to:** `ux/findings/2.1-pattern-prioritization.md`, `ux/journeys/2.2-user-groups-journey.md`, `product/2.3-problem-statement-hmw.md`, `product/2.4-positioning-principles-metrics.md`.
- **Commit:** see the merge commit of branch `define/intensity-emotion-selection`.
- **Downstream impact:** 2.5 (three new assumptions), 3.1 (every option labelled E0–E3), 3.2 (one safety-review question), 3.4 (two fit questions), 4.5 (offer→accept by intensity band). If this decision is reversed, those five stages repeat — nothing earlier does.

## Revisit conditions

- A between-subject trial with n ≥ 100 finds **no** intensity × demand interaction, or Shafir 2015 fails to replicate.
- Validation sessions show users **cannot rate intensity in one tap**, or override the suggested start point almost always — in which case the ordering adds nothing over a flat list and should be **removed, not tuned**.
- A validated instrument for dominant-emotion identification appears (none currently found; "not found" is not "does not exist").
- The evidence-rule edge case in 2.1's Known gaps is decided (whether a replicated within-subject experiment with n < 100 counts as Medium). If it is decided the other way, re-grade the moderator table — it does not change this decision, only its evidence tier.
