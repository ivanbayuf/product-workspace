# UI Process (general)

Status: [DRAFT / FINAL]

Goal: turn complete flows into a consistent, accessible visual product, build it, test it, and hand it to release without loss. Input comes from `ux.md` (complete flows with copy, screen list). No wireframes: screens are built directly from the design system.

**Overall order:** UX flows → UI screens (from the system) → coded build → usability test → fix → repeat until pass → design QA → release.

**Logging:** log every step per `task-logs.md`. A phase isn't done until its log entry is written.

**Precondition:** a design system exists (Phase 2) before screens start. If a project has no system and no time to make one, add a low-fidelity layout step before Phase 3.

---

## 1. Principles
1. Build from the system: screens are made of components, components of tokens.
2. Every visual choice serves the product's emotional goal and the user's state.
3. Accessibility is a requirement, not a polish step.
4. Every state is designed, not just the happy path.
5. Design what engineering can build; check it after it's built.

---

## Phase 1: Visual direction

**Goal:** set the look and feel from the positioning.

**Activities**
- **Brand inputs:** name, values, tone of voice, existing assets.
- **Mood boards:** 2–3 directions (color, type, imagery, illustration, motion feel).
- **Emotional test:** check each direction against the emotional goal (e.g., calm, playful, trustworthy) and the user's likely state.
- **Mascot / illustration (if any):** character rules, states, do and don't.
- **Pick one direction** with a recorded reason.

**Output:** chosen direction, mood board, rationale.

---

## Phase 2: Design system

**Goal:** a single source of truth for every visual decision.

**Tokens**
- Color: primitives → semantic (background, surface, text, primary, success, warning, danger). Light and dark mode if supported. Contrast checked.
- Typography: families, type scale, line heights, weights.
- Spacing scale (e.g., 4 or 8 base).
- Radius, elevation/shadow, borders.
- Motion: durations, easing curves.
- Iconography: style, sizes, stroke.

**Components** (each with variants and states)
- Actions: buttons, icon buttons, links
- Inputs: text field, slider, chips, toggles, checkbox, radio, picker
- Display: cards, lists, avatars, badges, tags, charts
- Navigation: tab bar, header, back, modal, sheet
- Feedback: toast, alert, dialog, empty state, loading/skeleton, error

**Documentation per component:** purpose, anatomy, variants, states, tokens used, accessibility notes, do and don't.

**Naming:** consistent, so tokens map directly to code (e.g., `color.text.primary`, `space.4`).

**Output:** component library + token file ready to export to code.

---

## Phase 3: Screens

**Goal:** apply the system to the complete flows.

**Activities**
- Core flow screens first, then onboarding, main screens, secondary screens.
- Build only from library components. Any one-off needs a reason (and may become a new component).
- Layout grid and breakpoints for every supported screen size.
- **Grayscale check:** view each core screen in grayscale. If the hierarchy still reads (what to look at first, what to tap), the structure is sound. If not, fix layout before color.
- **Structure check:** each screen supports one task from the UX screen list. If a screen needs two, split it or push back to UX.

**Output:** screens for the core flow, ready to code.

---

## Phase 4: Content and microcopy

**Goal:** words that help users act.

- Start from the copy in the UX flows; refine it in place on the screens.
- Voice and tone guide: how the product sounds in normal, error, and sensitive moments.
- Plain language, short sentences; use the user's own words from research.
- Error messages: what happened, why, what to do next.
- Localization: design for ~30% longer strings; test the longest; avoid text in images; check right-to-left if needed.

**Output:** copy deck or strings file, voice and tone guide.

---

## Phase 5: Accessibility

Standard: [e.g., WCAG 2.2 AA]

- [ ] Text contrast ≥ 4.5:1 (≥ 3:1 for large text and key UI)
- [ ] Tap targets ≥ 44 × 44 pt (iOS) / 48 × 48 dp (Android)
- [ ] Supports system text size up to the largest setting
- [ ] Screen reader labels on every control; logical reading order
- [ ] Color is never the only signal for state
- [ ] Motion respects "reduce motion"
- [ ] Focus states visible
- [ ] Forms have labels and clear error association

**Output:** checklist passed per screen.

---

## Phase 6: Handoff to build

**Goal:** nothing lost between design and code.

**Per screen**
- All states: default, pressed, focused, disabled, loading, empty, error, offline, success.
- Tokens named, not raw values.
- Spacing and layout annotated (or inspectable in the design tool).
- Motion spec: trigger, duration, easing.
- Edge cases: long text, missing data, slow network, smallest and largest screens.
- Assets exported (icons, illustrations) in required formats and sizes.

**Process**
- Map design components to code components.
- Walk-through (or a written brief for the coding agent) before build.
- Decisions logged.

**Output:** handoff spec, exported tokens and assets.

---

## Phase 7: Build–test loop

**Goal:** get the core flow working and passing usability on real code.

1. Code the core flow from the handoff.
2. Run usability testing on the build (see `ux.md` Develop, usability test).
3. Route each issue: flow → UX Develop (IA / User Flows); visual or copy → UI Phase 3/4; bug → build.
4. Fix, rebuild, retest.
5. Repeat until the core flow passes with no open critical issues.

**Timebox:** set a maximum number of rounds (e.g., 3). If the core flow still fails, go back to UX Develop (stop or pivot), not more polish.

---

## Phase 8: Design QA

**Goal:** the built product matches the design.

- At each build milestone: compare screens against the design.
- Before release: check every platform, light and dark mode, largest text size, smallest screen.
- Log each mismatch with screenshot, design reference, and severity.
- Re-check after fixes.

**Gate (before release):** no open critical mismatches; accessibility checklist passes on the build.

---

## Phase 9: Maintain the system
- Version the design system; keep a changelog.
- New patterns go through review before entering the library.
- Periodic audit: unused components, inconsistencies, drift between design and code.

---

## Templates

**Component spec**
| Name | Purpose | Variants | States | Tokens | Accessibility notes |
|---|---|---|---|---|---|

**Handoff checklist**
- [ ] All states designed
- [ ] Tokens used, no raw values
- [ ] Motion specified
- [ ] Edge cases covered
- [ ] Copy final
- [ ] Assets exported
- [ ] Accessibility checked
- [ ] Grayscale check passed
- [ ] Build brief written
- [ ] Log entry written (`task-logs.md`)

**Design QA log**
| ID | Screen | Platform | Issue | Severity | Screenshot | Design ref | Status |
|---|---|---|---|---|---|---|---|
