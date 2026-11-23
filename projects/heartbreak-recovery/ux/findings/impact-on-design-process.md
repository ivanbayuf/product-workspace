# How this changes the design process

**Written:** 23 Nov 2026
**Answers:** *"tell me how it impacts my overall design process"*
**Status:** draft — review and revision proposal. **Not approved. Not published to Notion.**
**Reads with:** `review-2.1-to-2.4-intensity-gap.md` (what was found) and `2.1-pattern-prioritization.md`–`2.4-positioning-principles-metrics.md` (what changes).

---

## 1. Short answer

1. **The HMW queue does not move.** No re-prioritisation, no Define restart. That is the important reassurance — the cost is contained.
2. **2.1 gains a third escape hatch.** It already had two — the floor and the safety flag. It now has a permanent slot for **cross-cutting moderators**: things that change how every problem is delivered rather than competing with them.
3. **The product gains a layer it was missing entirely**: a defined input (which emotions, how strong) and a rule for what to offer first. That layer did not exist anywhere in 2.1–2.4.
4. **One decided principle had to be amended.** 2.4 banned routing; the requirement needs a narrow, bounded form of it. Needs your confirmation.
5. **Half of the original idea does not survive**, and the surviving half is more useful than the original framing.

---

## 2. The structural change, and why it is permanent

Before this review, 2.1 answered exactly one question: *which problem deserves attention?* Two things sat outside it — the floor and the safety flag — because neither is a competing problem. That escape hatch was used twice, ad hoc, and never named.

**It is now named and generalised.** Any future finding that changes *how* a problem is delivered, rather than *whether* it matters, has a home:

> **Problem** → goes through the A/B/C ranking, needs reach, competes for a slot in the HMW queue.
> **Moderator** → graded with the same journal rules, needs a stated tailoring variable and a stated option choice, does **not** need reach, never enters the queue.

**Why this matters beyond intensity.** You will hit this shape again. Anything that reads as "it depends on the person / the moment" — time of day, contact with the ex, whether they are alone, whether they have told anyone — has the same property: real, plausible, and impossible to rank against patterns without either failing the gate or breaking it. Each one currently forces the same bad choice between *ignore it* or *override the threshold*. The moderator slot removes that choice.

**The process lesson, stated once so it transfers:** when a finding does not fit the model, the first question is not "how do I score it?" but **"is this a problem or a constraint?"** Adding a score is almost always the wrong answer; adding a category usually is not.

---

## 3. Phase-by-phase consequences

| Phase | What changes | Effort |
| --- | --- | --- |
| **2.5 Assumptions + risks** | Three new assumptions (intensity is ratable in one tap; a low-demand option is accepted at I3; stating the reason does not feel like being managed). One new risk: *the delivery layer is theatre* — rules that look smart on no evidence | Small. 2.5 has not started, so this is free |
| **3.1 Ideation** | One new **constraint on every option**: label its demand E0–E3. That single label makes the intensity rule implementable and doubles as a check on principle 1 — an E3 screen reachable at collapse is a violation you can see on a whiteboard | Medium. It changes how ideas are judged, not how many you generate |
| **3.2 Safety review** | One new checklist question: *does any intensity rating feed, gate or colour the crisis path?* Correct answer is no | Trivial, and it is the cheapest place to prevent a costly mistake |
| **3.4 Concept testing** | Two new questions: "was that what you needed just then?" and "can you say why you were shown that?" — the second tests principle 5's protection, not satisfaction | Small. Fits the existing 5 validation sessions |
| **3.11 Low-energy usability** | The check-in now has a concrete pass criterion: **two taps, no typing**, usable at peak intensity | Small |
| **4.5 Pilot** | Instrument offer→accept and override rate **by intensity band**. Descriptive only — it is a funnel diagnostic, not evidence the rule works | Small, but requires the field to exist from day one |
| **5+ / post-launch** | The real test of any decision rule is a **micro-randomised trial** (Klasnja 2015) — randomise the option at the decision point and estimate the proximal effect. Out of scope for v1, but it is the only design that can settle these rules | Deferred, deliberately |

**Interview instrument change — the one irreversible gap.** You cannot answer "does intensity matter to our users?" from the existing 37 interviews. They were never asked. That is not a coding gap; it is a missing question, and no amount of re-reading recovers it. It has to come from the 5 validation sessions plus pilot instrumentation. Worth saying plainly to anyone who assumes the qualitative work is finished: **on this question, it is not.**

---

## 4. What does not change — say this out loud

- HMW 1 stays the lead. The fall condition is untouched.
- HMW 1B, HMW 2, HMW 3 and the checking-the-ex hypothesis are unchanged, including the recorded override.
- Every tier, reach count and status in 2.1 is unchanged. The revision is additive.
- Positioning C stands. The claims ladder stands, with one added prohibition.
- Scope, safety gate and the 7-week build budget are unchanged. The build cost of the whole layer is **one extra field per check-in and one label per option**.

This matters because the natural reaction to "we found a real gap" is to assume a schedule hit. There isn't one — **unless** you decide to build the decision tree deeply, which the evidence does not support and §6 warns against.

---

## 5. The strategic point that came out of the review, almost by accident

2.3 §2 and 2.4 §3 both say the same uncomfortable thing: the space is **crowded** (affirmations, AI companions, check-in apps), and defensibility is **weak** — *"check-ins, journals and a directory are easy to copy."* The differentiator is described only as "how", with no content.

The intensity→option mapping is the first candidate for that "how" that is genuinely yours:

- It is **research-grounded** (a real effect, replicated across four paradigms, with a large interaction effect size), not a brand voice.
- It is **not copyable by a content app**. A competitor can copy an affirmation feed in a week. Copying a mapping requires the same evidence work, the same decision to *not* build a dominance classifier, and the same discipline about which claims are allowed.
- It sits **behind the check-in you already planned**, so it needs no new surface.

**But** the honest caveat is severe: the effect is seconds-scale, in lab-induced emotion, in volunteers with no stake. It licenses a micro-interaction decision, not a treatment claim. So the strategic play is *not* "we personalise to your emotions" — it is **"we don't guess what you feel; we ask, and we start where you actually are."** That is a positioning claim the evidence supports, and the competitors' AI-companion framing cannot make it.

That is a decision for after the validation sessions, not now. Worth writing down so it is not lost.

---

## 6. The two process risks to watch

**Risk 1 — personalisation theatre.** Every rule in the layer is provisional, and none has been through the design that would justify it. The failure mode is a six-branch decision tree presented as intelligence. **Mitigation:** fewer rules, stated in the UI, instrumented, and no "adapts to you" language anywhere until a test supports it. If 3.1 produces a tree with more than about six branches, the layer has outgrown its evidence.

**Risk 2 — two sources of truth.** These files are on a branch; Notion is still canonical and you asked for it not to be touched. That is the right call for a review of this size, but it creates a specific hazard: the moment the team starts reading GitHub for the new material and Notion for the old, decisions diverge. **Mitigation:** treat this branch as a **proposal**, not a parallel canon. Nothing here is "decided" until it is applied in Notion. The two items needing your explicit sign-off — the principle 5 amendment and principle 6 — are the ones most likely to be quoted from the wrong source.

---

## 7. What I would do in the next five working days

1. **Confirm or reject the two 2.4 amendments** (principle 5 wording, new principle 6). Everything else is additive and can wait.
2. **Decide the evidence-rule edge case** in 2.1's Known gaps: does a replicated within-subject experiment with n < 100 count as Medium? Leaving it undecided means the next experimental finding gets misranked, and this one only escaped by luck (the binding constraint was prospective-vs-concurrent, not n).
3. **Add the three assumptions to 2.5** while it is still empty.
4. **Add "label demand E0–E3" as a 3.1 constraint** — one line, and it is the cheapest thing in this whole document.
5. **Add the 3.2 safety question** about intensity and the crisis path.
6. **Do not build the dominant-emotion classifier**, and write that decision where the next person will look for it.

---

## 8. One-line summary for the record

> The gap was real, but it was in the model, not in the research: 2.1 ranked problems and had no way to express how a problem should be delivered. Adding a moderator layer fixed that, and applying the framework honestly to 33 sources showed that the intensity half of the idea holds in a narrower form while the dominant-emotion half does not hold at all — which is a better outcome than a feature built on a premise that would have failed in testing.
