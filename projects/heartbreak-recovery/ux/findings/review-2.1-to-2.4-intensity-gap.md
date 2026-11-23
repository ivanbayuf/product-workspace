# Review — Define 2.1–2.4 against the "intensity → intervention" gap

**Reviewed:** 23 Nov 2026
**Basis:** Notion pages as last edited 11 Nov 2026 (2.1 v3, 2.2 v5.8, 2.3 v6.8, 2.4 v0.3)
**Trigger:** Ivan's finding — *"intervention is different based on emotional intensity; if a user experiences multiple emotions we need to know which emotion is the strongest so we can pick the correct intervention."*
**Status:** draft — review and revision proposal. **Not approved. Not published to Notion.**
**Verdict:** the gap is real, but as stated it has two errors. Half of it is a missing **moderator layer** in 2.1. The other half ("we need to know which emotion is strongest") is **not supported by the literature and should not be built**.

Read this file first. The revised sections follow in `2.1-pattern-prioritization.md`–`2.4-positioning-principles-metrics.md`; the evidence register is in `../../evidence/scopus-intensity-register.md`; the decision rules are in `../research/decision-rules-intensity.md`.

---

## 1. What holds up

These parts of 2.1–2.4 survived review unchanged. They are not in dispute and should not be touched by this revision.

| Element | Why it holds |
| --- | --- |
| Evidence-first model (tier A/B/C, nothing multiplied) | Correct instinct. The refusal to multiply is what makes this page auditable. |
| Reach / lever / psychologist as separate columns | Right. It already separates "is this a problem" from "can an app touch it". |
| The Scopus gate + SCImago quartile, read in the relevant category | Correct and unusually disciplined. See §5 for the one place it misfires. |
| The 8-unprompted threshold, set before coding | Correct. It was not lowered after the number came in (checking the ex). |
| 2.2's one-ladder model + capacity as a constraint | Consistent with the evidence. Do not return to user types. |
| 2.2's "where to start, not a strict order" | This is the right home for intensity. The document already had the instinct. |
| 2.3's problem-vs-solution split and "what this does not establish" notes | Best feature of 2.3. The new material must inherit it. |
| 2.4 positioning C + the three-level claims ladder | Unaffected by this revision. |

---

## 2. The gap, restated precisely

Ivan's sentence contains two claims. They have different evidence and opposite verdicts.

### Claim A — "intervention is different based on emotional intensity"

**Supported, but narrower than stated.** The literature supports this in three specific forms and one important non-form:

| Form of the claim | Evidence | Status |
| --- | --- | --- |
| At **high** intensity, people **prefer** distraction over reappraisal; at low intensity they prefer reappraisal | Sheppes 2011 (3 experiments); Sheppes 2014 (6 experiments); Shafir 2015 choice phase (89% vs 96%) | Replicated across picture, shock, film and ERP paradigms |
| At **high** intensity, distraction reduces negative affect **more** than reappraisal | Shafir 2015, n=27 within-subject ERP, intensity × instruction ηp² = 0.42; difference at high intensity ηp² = 0.22; at low intensity F < 1 | One direct test, large effect |
| Reappraisal **fails or backfires** at high intensity | **No.** Reappraisal still beat the watch control at high intensity (ηp² = 0.61) | **Do not claim this** |

So the defensible rule is: *high intensity makes demanding cognitive work relatively less efficient and less preferred — it does not make it harmful, and it does not fail outright.*

**Two citations that look like support and are not.** Both were flagged as misattributions in verification:

- **Sheppes & Meiran 2007** manipulates **timing** (early vs late initiation), not intensity. Citing it for intensity will be caught by a reviewer. It is still the best support for "reappraisal has a boundary condition", and it is sadness-specific.
- **Troy 2013** gets cited as "reappraisal backfires at high intensity". The moderator is **stressor controllability**, and the design is cross-sectional (with a published corrigendum). It is the best support for "no strategy is adaptive per se" — not for intensity.

**The one real inversion is controllability, not intensity.** That belongs in the rule set as a separate tailoring variable.

### Claim B — "if a user experiences multiple emotions, we need to know which is strongest"

**Not supported. Do not build it.** Five separate findings point the same way:

1. **The active ingredient is naming several emotions, not picking one.** Emotion differentiation research: finer discrimination among negative emotions predicts better regulation — and Barrett 2001 found the link was *strongest at higher intensity*. The benefit is granularity, not collapse to a single label.
2. **Mixed emotions are genuine simultaneity, not indecision.** Larsen & McGraw 2011 (6 experiments) showed people report happiness and sadness *at the same time*, including participants who did not believe it was possible. For a breakup (relief + grief, love + anger) that is the normal case.
3. **Post-breakup emotions are separable *and* co-occurring.** Sbarra & Ferrer 2006 modelled love, anger and sadness as distinct but correlated, explicitly including a **co-occurrence** dynamic.
4. **Low differentiation predicts ineffective use, not wrong selection.** Kalokerinos 2019 (N=200, 34,660 observations; N=101, 6,282): differentiation was **not** reliably related to *which* strategy people chose. It moderated whether the chosen strategy *worked*. This directly undercuts "know the strongest emotion → pick the right intervention".
5. **There is no validated instrument for a dominant emotion, and retrospective intensity ratings are reconstructions.** Robinson & Clore 2002 and Barrett 2004: retrospective self-report draws heavily on beliefs about emotion. Asking "which felt strongest?" after the fact is the least valid way to obtain that number.

**Therefore the design goal changes.** Not "identify the dominant emotion and route on it", but: **let the user hold several emotions at once, each with its own intensity, and let them choose where to start — with the app ordering options by regulatory demand and saying why.**

That still solves Ivan's underlying problem (right option at the right moment). It just does not require a classifier that cannot be built and would be wrong when it worked.

---

## 3. The structural finding: 2.1 ranks problems, not delivery variables

This is the real cause of the gap, and it is bigger than the emotion question.

2.1's model answers one question: **which competing problem deserves the app's attention?** Tiers A/B/C, reach, lever, status. It has exactly two escape hatches, both already written down: **basic functioning (the floor)** and **the safety flag** are handled *outside* the ranking.

Intensity is the same kind of object. It does not compete with harsh self-evaluation or rumination for a place in the queue — it changes **how any of them is delivered**. Under the current Step 3 rules it would score as follows:

- Evidence tier: **B** at best (all evidence is concurrent; none prospective).
- Reach: **not measured** — the 37 interviews never asked how intense it was, or which emotion was strongest.
- Step 3 outcome: "Tier B or C otherwise" → **Not a priority HMW**.

That outcome is wrong, but not because the rule is bad. It is wrong because **a moderator was pushed through a ranking designed for problems.** Adding it as a pattern row would either fail the gate (correctly) or force an override that corrupts the threshold discipline the document spent three versions building.

**Fix:** add a third escape hatch — **cross-cutting moderators** — with its own evidence grading and its own status vocabulary. Detail in `2.1-pattern-prioritization.md` §2.

---

## 4. Ten findings, ranked by consequence

| # | Finding | Consequence | Where fixed |
| --- | --- | --- | --- |
| **G8** | **2.4 principle 5 and 2.4 §1 ban "automated routing", but intensity-based option selection *is* routing.** Direct contradiction between the new requirement and a decided principle. | Must resolve before any build. Unresolved, the team will implement routing while the principles say not to. | `2.4-positioning-principles-metrics.md` §2 |
| **G2** | **"Emotion" is never a first-class object anywhere in 2.1–2.4.** 2.1 codes *patterns*; 2.4 principle 1 promises "check-in with feelings and slider" — a singular slider, no emotion vocabulary, no intensity scale, no mapping from rating to option. The product's primary input is undefined. | The core loop cannot be built from the current docs. | `2.1-pattern-prioritization.md` §3, `2.4-positioning-principles-metrics.md` §1 |
| **G3** | **Severity and intensity are conflated in practice.** 2.1 severity 3 = self-harm / collapse. There is no momentary-intensity construct at all. If severity gated options, only collapse-level users would ever get the stronger ones. | Needs two axes, explicitly never multiplied. | `2.1-pattern-prioritization.md` §1.3 |
| **G1** | Model has no slot for moderators (see §3). | New section + Step 3 branch. | `2.1-pattern-prioritization.md` §2 |
| **G6** | **The evidence rule has a structural bias against experimental psychology.** "Strong" needs n ≥ 300 or longitudinal/experimental with n ≥ 100. Almost every within-subject lab experiment in this literature has n < 100, so it scores **Weak** — including Shafir 2015, the single best test of the claim, with ηp² = 0.42. | The best-replicated finding in the field would be graded below a Q3 cross-sectional survey. Needs a recorded design-class override. | `2.1-pattern-prioritization.md` §5 |
| **G4** | The "dominant emotion" premise is unsupported (see §2B). | Replace with multi-select + per-emotion intensity. | `2.1-pattern-prioritization.md` §4, `2.3-problem-statement-hmw.md` §3 |
| **G10** | **Intensity must not be read as a safety signal.** 2.2/2.4 make safety a flag at any step and ask everyone. A high anger rating is not risk; treating it as risk would pathologise normal anger and produce false positives. | Explicit rule needed. | `2.4-positioning-principles-metrics.md` §4 |
| **G5** | The intensity claim is real but narrower than stated; two commonly-cited papers are misattributions (see §2A). | Wording discipline in 2.3/2.4. | `2.3-problem-statement-hmw.md` §4 |
| **G7** | **There is no prospective evidence for the intensity claim at all** — so it cannot be Tier A and must not become a Candidate HMW. | Status: delivery rule, not pattern. | `2.1-pattern-prioritization.md` §2 |
| **G9** | 2.4's metrics cannot detect whether the right option was offered or accepted. | Add two measures. | `2.4-positioning-principles-metrics.md` §5 |

---

## 5. What the framework produces, applied mechanically

Run honestly, the 2.1 framework gives an uncomfortable but useful result for the new material:

| New item | Best journal evidence | Prospective? | Mechanical tier | Correct handling |
| --- | --- | --- | --- | --- |
| Intensity modulates option choice | Shafir 2015 (SCAN, **Q1**, n=27, within-subject ERP); Sheppes 2011/2014 (**Q1**); Webb 2012 meta (**Q1**, 306 comparisons) | **No** | **B** (and would be Weak/C under the n≥100 rule — see G6) | **Delivery rule, provisional** — moderator, outside the ranking |
| Anger + venting is counterproductive | Bushman 2002 (**Q1**, experimental); Pop 2025 meta (**Q1**, *Scientific Reports*, 81 studies); Rusting & Nolen-Hoeksema 1998 (**Q1**, JPSP, 4 experiments) | No | **B** | **Delivery rule, adopt** — the one place the evidence is decisive |
| Shame ≠ guilt in repair target | Kim 2011 meta (**Q1**, 108 studies, 22,411 participants); Lickel 2014 (**Q1**, *Emotion*) | No | **B** | **Delivery rule, test first** |
| Self-compassion is *feared*, not harmful | Leary 2007 (**Q1**, JPSP, 5 studies incl. induction); Gilbert 2011 (**Q1**, n=275) | No | **B** | **Delivery rule, adopt** (as a gate, not a claim) |
| A specific emotion → a specific strategy (general lookup table) | Gross 2015 (**Q1**) is emotion-**general**; no verified study holds strategy constant across emotions and finds opposite outcomes | No | **C — not supported** | **Do not build as a lookup table** |
| Dominant-emotion identification | No validated instrument; Kalokerinos 2019 null on selection; mixed emotions are simultaneous | No | **C — contradicted** | **Do not build** |

**Read this table as the answer to "did the research support Ivan's idea?"** It supports the intensity half, in a narrower form. It does not support the dominance half. And the framework, applied with its own rules, is what shows you that — which is the framework doing its job.

---

## 6. What is still unverified

Stated plainly, because the revised sections depend on it.

- **Quartiles could not be re-read from SCImago directly.** scimagojr.com returns HTTP 403 to automated access, and JCR is paywalled. Quartiles below come from indexed SCImago pages surfaced in search plus secondary mirrors (LetPub, Resurchify). Same limitation 2.1 already records for its own quartiles. Confirm the load-bearing ones (SCAN, *Scientific Reports*, *Cognition & Emotion*, *Cognitive Therapy and Research*) with the psychologist's Scopus access.
- **`Cognition & Emotion` is Q2, not Q1**, in the relevant category (Experimental & Cognitive Psychology, 2025) — it is Q1 only in Arts & Humanities (miscellaneous). This is exactly the "use the relevant category, not the journal's best one" rule working. Under the old habit it would have been scored Q1.
- **`Cognitive Therapy and Research`** is Q1 in Clinical Psychology (SCImago 2025) but Q2 on LetPub. Recorded as conflicting; conservative choice is Q2, which changes nothing here because Aldao 2015 is theory only.
- **Several Ns are unconfirmed** (paywalls): Sheppes 2011, Sheppes 2014, Sheppes & Meiran 2007, Bushman 2002, Bonanno 2004, Sbarra & Ferrer 2006, Larsen & McGraw 2011, Barrett 2001. None of these change a tier by themselves, because the binding constraint is prospective-vs-concurrent, not n.
- **`Journal of Personality`** quartile from a secondary mirror only (Q1).
- **No study applies an emotion-differentiation measure to a breakup sample.** "Differentiation predicts breakup recovery" is an **open question**, not a finding. Do not let the revised 2.1 imply otherwise.
- **No adaptive-vs-static head-to-head trial** was found in digital mental health. The JITAI meta-analysis (von Lützow 2025, k=23, N=2,563) compares JITAI **vs control**, g = 0.15 — it does not show tailoring beats a fixed programme.
- **Full texts were not read** for most sources (publisher 403s). Findings are abstract-level unless noted.

---

## 7. Bottom line

1. The gap Ivan found is real: **2.1–2.4 have no delivery layer**, and the product's core input (how bad, which feeling) is undefined.
2. **Claim A survives**, narrowed: intensity changes preference and relative efficiency, not whether reappraisal works.
3. **Claim B does not survive.** Do not build dominant-emotion identification. Build multi-select with per-emotion intensity instead.
4. **The fix is architectural, not a new HMW.** It adds a moderator layer and a Step 3 branch. It does **not** change the HMW queue, positioning, or any existing tier.
5. **The one contradiction to resolve before build** is G8: 2.4 bans automated routing; the new requirement needs a form of it. `2.4-positioning-principles-metrics.md` §2 proposes the distinction that keeps both true.
