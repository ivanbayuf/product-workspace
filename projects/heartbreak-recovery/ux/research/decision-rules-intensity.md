# Decision rules — intensity, emotion and option choice

**Status:** v0.1, 23 Nov 2026 — **proposal for 3.1**, not a build spec.
**Depends on:** `../findings/2.1-pattern-prioritization.md` §2 (moderator layer and status vocabulary).
**Purpose:** turn the moderator layer into something a designer and a developer can both act on, and give 3.1 a constraint it currently lacks: **every option must declare its demand level.**

Read the caveat at the bottom before using any of this as a justification.

---

## 1. Tailoring variables

The vocabulary follows the JITAI framework (Nahum-Shani et al. 2018, *Annals of Behavioral Medicine*, Q1): a JITAI is defined by its **tailoring variables** (what it adapts to), its **decision points** (when it decides), its **intervention options**, and its **decision rules** (the mapping). Using this vocabulary stops the team from inventing a bespoke theory of personalisation, and it makes the untested parts explicit.

| ID | Variable | How measured | Status | Evidence |
| --- | --- | --- | --- | --- |
| **V1** | **Peak intensity** (I1/I2/I3) | In-session 0–6 slider per emotion; band = highest answered | Delivery rule — **provisional** | Shafir 2015; Sheppes 2011/2014 |
| **V2** | **Emotions present** (multi-select, each with own slider) | Multi-select, no forced single choice | Delivery rule — **provisional** | Larsen & McGraw 2011; Sbarra & Ferrer 2006; Barrett 2001 |
| **V3** | **Controllability** of the stressor | One question: "is this something you can still change, or is it already decided?" | Delivery rule — **test first** | Troy 2013 (cross-sectional) |
| **V4** | **Self-criticism / fear of warmth** | Existing self-talk signal, or one item | Delivery rule — **adopt** | Gilbert 2011; Leary 2007 |
| **V5** | **Capacity / energy** | Already carried by 2.2's ladder (collapse vs functioning) | Unchanged — from 2.2 | 2.2 |
| **V6** | **Context** (alone / idle / night) | Time + interaction gap | Delivery rule — **provisional** | 2.2 box A; interview-only |

**Not tailoring variables, deliberately:** age, gender, "user type", attachment style, stage on the ladder as a routing key. The first three have no reach support; the last is explicitly banned as routing by 2.4 principle 5 (see `2.4-positioning-principles-metrics.md` §2).

---

## 2. Option demand levels

To apply an intensity rule you need options that differ in demand. They currently do not: "manageable self-help activities, reflection, and access to further support" (2.4 §3) spans everything from a 5-second breath to a 20-minute journalling exercise, and the docs never separate them.

| Level | Demand | What it looks like | Requires |
| --- | --- | --- | --- |
| **E0** | Ambient | A single tap; a prompt that arrives; crisis help shown | Nothing |
| **E1** | Low | Breathe, cold water, walk, one small physical task, a timer, message a friend from a shortlist | No typing, no reading beyond a line |
| **E2** | Medium | A 2–3 question scaffold, a self-closure template, a "what would you need" prompt | Short typing or tapping, ~2 min |
| **E3** | High | Open writing, reappraisal exercise, identity / values work, journalling | Sustained focus, 10 min+, some self-distance |

**Every option built in 3.1 must be labelled E0–E3.** That is a single, cheap constraint that makes the intensity rule implementable, and it doubles as a check on 2.4 principle 1 ("low energy first") — a label of E3 on a screen reachable at collapse is a violation the team can see.

---

## 3. Decision rules

Each rule states its evidence, its status, and **what would reverse it**. Reversal conditions are not optional; they are the mechanism that stops these becoming folklore.

### R1 — Peak intensity sets the ceiling on demand

> If **V1 = I3**, offer **E0–E1** first. Do not lead with E2–E3. If **V1 = I2**, lead with **E1–E2**. If **V1 = I1**, E2–E3 are available and efficient.

- **Evidence:** at high intensity distraction reduced negative affect more than reappraisal (difference ηp² = 0.22) and carried lower effort cost; at low intensity the two did not differ (F < 1). Shafir 2015, n=27, ERP.
- **Status:** Delivery rule — **provisional**.
- **Reversal:** a between-subject trial with n ≥ 100 finding no intensity × demand interaction, or a failed replication of Shafir 2015.
- **What it is not:** a claim that reappraisal fails at high intensity. Reappraisal beat the watch control at high intensity (ηp² = 0.61). The rule orders options; it does not disable any.

### R2 — Anger never routes to venting

> If anger is the selected emotion, **do not** offer catharsis, venting, "let it out", hitting, shouting, or writing an angry letter as a *release*. Offer cooling and distraction first (E1), reappraisal later, and only at lower intensity.

- **Evidence:** the rumination/venting group felt **angrier** and was **most aggressive**; doing nothing beat venting (Bushman 2002, PSPB, Q1). Anger is positively associated with rumination and suppression and **negatively** with acceptance and reappraisal across 81 studies (Pop 2025, *Scientific Reports*, Q1). In angry mood distraction reduced anger where rumination increased it (Rusting & Nolen-Hoeksema 1998, JPSP, Q1).
- **Status:** Delivery rule — **adopt**. The most decisive finding in this set.
- **Reversal:** essentially none plausible; this is one of the better-replicated negative results in the field. Treat as settled.

### R3 — Self-criticism gates self-compassion

> If **V4 = high self-criticism**, open with **normalising / shared humanity** ("many people feel this; it is not proof of a flaw") before any direct self-kindness prompt. Do not open with affirmations.

- **Evidence:** fear of self-compassion tracks self-criticism, self-coldness, insecure attachment and depression; self-criticism was the only significant predictor of depression in regression (Gilbert 2011, Q1, N=275). Self-compassion buffers self-relevant threat, including for low self-esteem (Leary 2007, JPSP, Q1, 5 studies incl. an induction).
- **Status:** Delivery rule — **adopt**.
- **Note on wording:** the verified claim is **feared and resisted**, not **harmful**. No verified source shows self-compassion worsening outcomes. Do not write "self-compassion backfires" — it is a common but unsupported formulation, and it is the kind of overreach that gets flagged in review.
- **Reversal:** validation sessions showing direct self-kindness is accepted by high-self-criticism users in this population.

### R4 — Controllability selects the route (test first)

> If **V3 = uncontrollable** (the breakup is decided; the ex's behaviour), reappraisal and acceptance fit. If **V3 = controllable** (my own contact, my own checking, my own next step), prefer a **behavioural / implementation-intention** option over reappraisal.

- **Evidence:** for uncontrollable stressors higher reappraisal ability → lower depression; for controllable → **greater** depression (Troy 2013, Q1, N=170, corrigendum 2016).
- **Status:** Delivery rule — **test first**. Cross-sectional, single wave, and the sign reversal is one study.
- **Reversal:** validation showing users cannot answer the controllability question, or that the resulting option feels wrong.

### R5 — Shame and guilt point to different repairs (test first)

> If **shame** dominates, the repair target is the **self** (self-compassion, identity, "who am I"). If **guilt / regret** dominates, the repair target is **action** (self-closure, repairing harm, deciding what to do next).

- **Evidence:** shame uniquely predicted wanting to change the self; regret predicted repairing harm and undoing the past (Lickel 2014, *Emotion*, Q1). Shame → depression r = .43 vs guilt r = .28 across 108 studies (Kim 2011, *Psychological Bulletin*, Q1).
- **Status:** Delivery rule — **test first**. Direction supported; no intervention test.
- **Reversal:** a concept test where the split does not change which option people choose.

### R6 — Multiple emotions: keep them, do not collapse them

> Capture **all** selected emotions with **separate** intensities. Do **not** compute or display a single "dominant" emotion. If a single starting point is needed, **ask the user to pick**, or offer a suggestion that **states its reason** and is one tap to override.

- **Evidence:** mixed emotions are genuine simultaneity (Larsen & McGraw 2011, 6 experiments); post-breakup love, anger and sadness are separable and co-occurring (Sbarra & Ferrer 2006); granular naming, not single-labelling, is what relates to regulation (Barrett 2001; Kashdan 2015); no validated dominance instrument exists and retrospective intensity ratings are reconstructed from beliefs (Robinson & Clore 2002; Barrett 2004).
- **Status:** Delivery rule — **adopt**.
- **Reversal:** none expected. This replaces a requirement that could not be built validly.

### R7 — Intensity is never a safety signal

> A high intensity rating (including I3 anger) must **not** trigger the safety path, change risk classification, or be described as a risk indicator. Safety continues to be driven by the existing flag and its questions only.

- **Evidence:** no source links momentary emotional intensity to suicide risk. The safety literature in 2.1/2.2 identifies specific risk factors (depression, poor support, substance use, family history) and specific signals (self-harm, suicidal thoughts, an attempt).
- **Status:** Delivery rule — **adopt**.
- **Why it matters:** intensity-gated safety would turn ordinary anger into a clinical reading, produce false positives, and contradict 2.2's position that safety is its own flag with its own assessment.

### R8 — State the reason, always

> Any adaptation must be visible and explained in one line ("you said this is at a 5, so here is something small"), and overridable in one tap.

- **Evidence:** no direct evidence; this is a product and ethics constraint, not a research finding. It connects to 2.4 principle 5 ("meet them where they are") and principle 3 (user control), and it is the condition under which R1–R6 stop being "automated routing".
- **Status:** Delivery rule — **adopt**, on product grounds. **Say so.** Do not dress it as evidence.

---

## 4. The mapping, as a table

Read across: intensity band → permitted leading demand → emotion-specific overrides.

| Intensity | Lead with | Available after | Never lead with | Overrides |
| --- | --- | --- | --- | --- |
| **I3** (5–6) | **E0–E1** | E2 once intensity drops | E3 (open writing, reappraisal, identity work) | Anger → no venting (R2). Self-criticism → normalise first (R3) |
| **I2** (3–4) | **E1–E2** | E3 | — | Anger → cooling, not catharsis (R2). Controllable stressor → behavioural route (R4) |
| **I1** (0–2) | **E2–E3** | — | — | Shame → self route; guilt → action route (R5). Identity work is legitimate here, not at I3 |

**Multi-emotion cell:** more than one emotion selected → show every emotion with its own slider, order suggestions by the **highest intensity that has an available action**, and let the user switch target without losing the others (R6).

---

## 5. What this does not establish

- **Nothing here is validated for breakups.** Every intensity source is lab-induced emotion in volunteers (5-second pictures, brief films). Effect sizes are seconds-scale, not weeks-scale.
- **No rule tests long-term outcome.** It is unknown whether an option that feels better at I3 is better over a week. R1 in particular may trade short-term relief for delayed processing — the "point of no return" logic in Sheppes & Meiran 2007 hints at this, and nobody has tested the trade-off over days.
- **The demand levels E0–E3 are a design construct, not a measured property.** They are a team judgement that must be tested in 3.1 and 3.4.
- **No rule has been through a micro-randomised trial.** Klasnja et al. 2015 is the design that would justify them; it is out of scope for v1.
- **Effect sizes are small where they exist.** JITAI vs control is g = 0.15 (von Lützow 2025, k=23, N=2,563) — and that is not even the adaptive-vs-static comparison.
- **The one thing that is settled** is R2: venting anger does not help.
