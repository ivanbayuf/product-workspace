# UI Process (general)

Status: [DRAFT / FINAL]

Goal: turn complete flows into consistent, accessible visual product, build, test, and hand to release without loss. In: `ux.md` (complete flows with copy, screen list). No wireframes: screens build from design system.

**Overall order:** UX flows → UI screens (from system) → coded build → usability test → fix → repeat until pass → design QA → release.

**Logging:** per `task-logs.md`; a phase isn't done until its log entry is written.

**Precondition:** design system (Phase 2) exists before screens start; if none and no time to build one, add low-fidelity layout step before Phase 3.

## 1. Principles
1. Build from system: screens from components, components from tokens.
2. Every visual choice serves emotional goal + user state.
3. Accessibility is required, not polish.
4. Design every state, not just happy path.
5. Design what engineering can build; check after built.

## Phase 1: Visual direction

**Goal:** set look/feel from positioning.

**Activities**
- **Brand inputs:** name, values, tone of voice, existing assets.
- **Mood boards:** 2–3 directions (color, type, imagery, illustration, motion feel).
- **Emotional test:** check each against emotional goal (e.g., calm, playful, trustworthy) + likely user state.
- **Mascot / illustration (if any):** character rules, states, do/don't.
- **Pick one direction** with recorded reason.

**Output:** chosen direction, mood board, rationale.

## Phase 2: Design system

**Goal:** single source of truth for every visual decision.

**Tokens**
- Color: primitives → semantic (background, surface, text, primary, success, warning, danger); light/dark mode if supported; contrast checked.
- Typography: families, type scale, line heights, weights.
- Spacing scale (e.g., 4 or 8 base).
- Radius, elevation/shadow, borders.
- Motion: durations, easing curves.
- Iconography: style, sizes, stroke.

**Components** (each with variants + states)
- Actions: buttons, icon buttons, links
- Inputs: text field, slider, chips, toggles, checkbox, radio, picker
- Display: cards, lists, avatars, badges, tags, charts
- Navigation: tab bar, header, back, modal, sheet
- Feedback: toast, alert, dialog, empty state, loading/skeleton, error

**Per-component docs:** purpose, anatomy, variants, states, tokens used, accessibility notes, do/don't.

**Naming:** consistent so tokens map directly to code (e.g., `color.text.primary`, `space.4`).

**Output:** component library + token file ready for code export.

## Phase 3: Screens

**Goal:** apply system to complete flows.

**Activities**
- Core flow screens first, then onboarding, main, secondary screens.
- Use library components only; one-offs need reason (may become new component).
- Layout grid + breakpoints for every supported screen size.
- **Grayscale check:** view core screens in grayscale; if hierarchy reads (what to look at first, what to tap), structure is sound; else fix layout before color.
- **Structure check:** each screen supports one task from UX screen list; if two needed, split or push back to UX.

**Output:** core-flow screens, ready to code.

## Phase 4: Content and microcopy

**Goal:** words that help users act.

- Start from UX flow copy; refine in place on screens.
- Voice/tone guide: normal, error, sensitive moments.
- Plain language, short sentences; use user's own words from research.
- Error messages: what happened, why, what to do next.
- Localization: allow ~30% longer strings; test longest; avoid text in images; check right-to-left if needed.

**Output:** copy deck or strings file, voice/tone guide.

## Phase 5: Accessibility

Standard: [e.g., WCAG 2.2 AA]

- [ ] Text contrast ≥ 4.5:1 (≥ 3:1 large text, key UI)
- [ ] Tap targets ≥ 44 × 44 pt (iOS) / 48 × 48 dp (Android)
- [ ] Supports system text size up to largest setting
- [ ] Screen reader labels on every control; logical reading order
- [ ] Color never only signal for state
- [ ] Motion respects "reduce motion"
- [ ] Focus states visible
- [ ] Forms have labels + clear error association

**Output:** checklist passed per screen.

## Phase 6: Handoff to build

**Goal:** nothing lost between design and code.

**Per screen**
- All states: default, pressed, focused, disabled, loading, empty, error, offline, success.
- Tokens named, not raw values.
- Spacing/layout annotated (or inspectable in design tool).
- Motion spec: trigger, duration, easing.
- Edge cases: long text, missing data, slow network, smallest/largest screens.
- Assets exported (icons, illustrations) in required formats/sizes.

**Process**
- Map design components to code components.
- Walk-through (or written brief for coding agent) before build.
- Decisions logged.

**Output:** handoff spec, exported tokens + assets.

## Phase 7: Build–test loop

**Goal:** core flow works + passes usability on real code.

1. Code core flow from handoff.
2. Run usability testing on build (`ux.md` Develop, usability test).
3. Route issues: flow → UX Develop (IA / User Flows); visual/copy → UI Phase 3/4; bug → build.
4. Fix, rebuild, retest.
5. Repeat until core flow passes with no open critical issues.

**Timebox:** set a maximum number of rounds (e.g., 3); if core flow still fails, return to UX Develop (stop or pivot), not more polish.

## Phase 8: Design QA

**Goal:** built product matches design.

- At each build milestone: compare screens against design.
- Before release: check every platform, light/dark mode, largest text size, smallest screen.
- Log each mismatch: screenshot, design reference, severity.
- Re-check after fixes.

**Gate (before release):** no open critical mismatches; accessibility checklist passes on build.

## Phase 9: Maintain the system
- Version design system; keep changelog.
- New patterns reviewed before entering library.
- Periodic audit: unused components, inconsistencies, design–code drift.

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
