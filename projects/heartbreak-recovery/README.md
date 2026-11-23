# Heartbreak Recovery

**Status:** active · **Branch:** `define/intensity-emotion-selection` (proposal) · **Owner:** Ivan

A Bahasa-first self-help app for people whose breakup disrupts daily life. Positioning C: recovery wherever the person is, with the psychologist side as an add-on (see 2.4).

## What is in this branch

This branch carries **one review and its resulting revisions** to Define 2.1–2.4, triggered by Ivan's finding that intervention differs by emotional intensity and that multi-emotion states need disambiguation.

**Start here:**

| File | What it is |
| --- | --- |
| [Review: 2.1–2.4 vs the intensity gap](ux/findings/review-2.1-to-2.4-intensity-gap.md) | What the gap actually is, what holds up, ten findings ranked by consequence, and what is still unverified |
| [How this changes the design process](ux/findings/impact-on-design-process.md) | Phase-by-phase consequences, what does **not** change, two process risks, and six things to do this week |

**The revisions** (drop-in sections, written in each page's own format; unchanged sections are not restated):

| File | Version | Change |
| --- | --- | --- |
| [2.1 Pattern prioritization](ux/findings/2.1-pattern-prioritization.md) | v3 → **v4** | New **cross-cutting moderator** layer, new **Delivery rule** branch in Step 3, severity × intensity as two axes, 5 journals and 33 sources added |
| [2.2 User groups + journey](ux/journeys/2.2-user-groups-journey.md) | v5.8 → **v5.9** | Intensity as an axis, not a step; Disruption sub-state definition fixed; two loop notes |
| [2.3 Problem statement + HMW](product/2.3-problem-statement-hmw.md) | v6.8 → **v6.9** | **No new HMW**; delivery constraint, traceability row, five wording rules that block unsupported claims |
| [2.4 Positioning, principles + metrics](product/2.4-positioning-principles-metrics.md) | v0.3 → **v0.4** | Resolves the routing contradiction, specifies the check-in, adds a safety rule and three metrics |

**Supporting:**

- [Scopus source register](evidence/scopus-intensity-register.md) — 33 sources, each verified at DOI/PubMed/PMC, with quartile, N, design, prospective status and the limits of each
- [Decision rules](ux/research/decision-rules-intensity.md) — tailoring variables V1–V6, demand levels E0–E3, rules R1–R8, each with its evidence, status and reversal condition
- [Decision record](decisions/intensity-delivery-layer.md) — the decision, the alternatives, and what would reverse it

## Headline

The gap was real, but it was in **the model, not the research**. 2.1 ranked problems and had no way to express how a problem should be delivered. Adding a moderator layer fixed that. Applying the framework honestly to 33 sources then showed that the intensity half of the idea **holds, in a narrower form**, while the dominant-emotion half **does not hold at all** — which is a better outcome than a feature built on a premise that would have failed in testing.

## Status and governance

**Everything here is `draft`.** Nothing in this branch has been approved and **nothing has been written to Notion** — by Ivan's instruction.

- **Notion remains canonical** until these revisions are applied there. Do not treat this branch as a parallel source of truth; the risk is described in [impact §6](ux/findings/impact-on-design-process.md).
- Two items are **decided-item changes** and need Ivan's explicit sign-off: the 2.4 principle 5 amendment and the new principle 6.
- The branch does not change the HMW queue, the lead (HMW 1), the fall condition, any tier, any reach count, or positioning C.

## Provenance

Revisions are against the Notion pages as last edited **11 Nov 2026** (2.1 v3, 2.2 v5.8, 2.3 v6.8, 2.4 v0.3). Page URLs are recorded in [`manifest.yaml`](manifest.yaml).

**Known limit carried from the source pages:** quartiles were not re-read directly from SCImago — it blocks automated access (HTTP 403) — and Clarivate JCR is paywalled. Values come from indexed SCImago 2025 pages and secondary mirrors. Confirm the load-bearing four (SCAN, *Scientific Reports*, *Cognition and Emotion*, *Cognitive Therapy and Research*) using Scopus access.
