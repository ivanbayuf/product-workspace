# UI Process (zero-Figma, code-first)

Status: FINAL

Goal: turn complete UX flows and visual references into a consistent, accessible coded UI without Figma handoff overhead. In: `ux.md` (complete flows with copy, screen list) + visual references in `docs/ui/references/`.

**Overall order:** References → Ivan picks → Pilot screen in code (Opus) → Ivan chooses → Design system & lint scripts (Opus) → Remaining pages (Hydrogen) → Final polish & QA → Usability test loop → Release.

**Logging:** per `task-logs.md`; a phase isn't done until its log entry is written.

**Small-work fast lane (`SKILL.md` §3 Light / small UI tweak):** in an existing design system, skip Phases 1–3 and edit directly in code using `tokens.json` and existing components, then run lint, contrast, and accessibility checks.

## Principles
1. **Code-first default (Figma optional):** pilot screens are built directly in code (`--figma` on Orca Mac is optional per `SKILL.md` §6); FigCraft is optional strictly as a visual pinboard for Ivan to curate references before saving the chosen winners to `docs/ui/references/`.
2. **Design system comes from the approved pilot:** extract `tokens.json` and reusable components from the real screen Ivan chose, not in the abstract.
3. **Lock quality on the pilot:** copy tone, contrast-ratio script, and accessibility pass on the pilot screen before batching remaining pages.
4. **Ivan owns visual taste:** no AI model critiques visual aesthetics; models check code quality, tokens, contrast, and edge cases only.
5. **Design every state:** default, pressed, focused, disabled, loading, empty, error, offline, and success.

## Phase 1: Gather references & pick direction

**Goal:** collect real visual inspiration and choose the exact references to follow.

- **Who:** `--tier ui --web` (or `swarm --role ui --web` when requested; live chain in `models.env` / `orca-kit-doctor --routes`, where `muse-app` is excluded from UI defaults) gathers reference links and real app inspirations, or Ivan curates on FigCraft / pastes screenshots and saves the chosen winners into `docs/ui/references/` (2–4 focused screenshots/links).
- **Emotional check:** verify references fit the product's emotional goal (e.g., calm, playful, trustworthy) and likely user state.
- **Decision:** Ivan picks the references to keep in `docs/ui/references/` and records a short rationale.

**Output:** chosen references in `docs/ui/references/` + brief direction note.

## Phase 2: Pilot screen in code

**Goal:** prove the look, hierarchy, and interaction feel on one real coded core-flow screen before building anything else.

- **Who:** `--tier star --edit` (Opus first per `SKILL.md` G3; live chain in `orca-kit-doctor --routes`) reads `docs/ui/references/` directly via `--in`, defines the visual options, and builds the live coded pilot screen (use `--skill prototype` when exploring 2–3 live coded options to flip between).
- **Skills:** UI default skills auto-load via `WORKER_SKILLS_UI` in `models.env` (`orca-kit-doctor --routes`) — pass extra `--skill` flags only when needed (`prototype` for multi-option exploration; `mobile-native` / `animate-expo` / `gestures` / `apple-design` when relevant).
- **Code check:** cross-family `CHECK_ORDER` (`critique <file> --role ui --review-of <author>`, code-only, never aesthetics).
- **Quick tweaks:** minor layout/spacing tweaks to a chosen pilot run on `--tier ui --edit`.
- **Pilot gate:** check microcopy tone, grayscale hierarchy (what to look at first, what to tap), and WCAG contrast before moving on.
- **Decision:** Ivan reviews the live pilot in the app/browser and approves the winner.

**Output:** approved live pilot screen in code.

## Phase 3: Design system & lint scripts

**Goal:** lock the approved pilot into a single source of truth for every remaining page.

- **Who:** `--tier star --edit` (live chain in `orca-kit-doctor --routes`) extracts the design system directly from the approved pilot screen.
- **Tokens (`tokens.json`):**
  - Color: primitives → semantic (`background`, `surface`, `text`, `primary`, `success`, `warning`, `danger`); light/dark mode if supported.
  - Typography: families, **recorded font source**, type scale, line heights, weights.
  - Spacing scale (4 or 8 base), radius, elevation/shadow, borders, iconography (sizes, stroke), motion (durations, easing curves).
- **Core components** (variants + all states): actions (buttons, links), inputs (fields, toggles, chips, pickers), display (cards, lists, badges), navigation (tabs, headers, modals, sheets), feedback (toast, alert, empty, loading/skeleton, error).
- **Automated scripts:**
  - Deterministic **contrast-ratio check script** (computed, never estimated).
  - **UI lint script** (flags raw hex/spacing values outside `tokens.json`, missing states, and token drift).

**Output:** `tokens.json`, reusable component library, contrast script, UI lint script.

## Phase 4: Remaining pages

**Goal:** build all remaining screens from `ux.md` flows using the locked design system.

- **Who:** `--tier ui --edit` (live chain in `models.env` / `orca-kit-doctor --routes`), parallel in separate worktrees when screens share no files, otherwise 1 at a time.
- **Rules:**
  - Use library components and `tokens.json` only; no raw visual values, one-offs need a logged reason.
  - Refine microcopy in place from `ux.md` (plain language, short sentences; error messages state what happened, why, and what to do next; allow ~30% longer text for localization).
  - Each screen supports one clear task from the UX screen list; if two conflict, split or push back to UX.
  - Cross-family code check: runs inside controlled-edit when `--edit-auto` uses controlled-edit, or as a post-edit review for tool-enabled `gem-app-hydrogen` edits (`SKILL.md` §2).

**Output:** all remaining screens coded against the design system.

## Phase 5: Final polish, accessibility & edge cases

**Goal:** catch visual/token drift, accessibility gaps, and worst-case UI breakage before user testing.

- **Automated & skill checks:**
  - Run UI lint script + contrast-ratio script across all screens.
  - Run `--skill accessibility-review` against WCAG 2.2 AA:
    - [ ] Text contrast ≥ 4.5:1 (≥ 3:1 large text, key UI) — verified by script
    - [ ] Tap targets ≥ 44 × 44 pt (iOS) / 48 × 48 dp (Android)
    - [ ] Supports system text size up to largest setting
    - [ ] Screen reader labels on every control; logical reading order
    - [ ] Color never the only signal for state
    - [ ] Motion respects "reduce motion"
    - [ ] Focus states visible; form labels + clear error association
  - Run `--skill break-ui` to stress-test worst-case data (long names, missing fields, zero items, extreme numbers, smallest/largest screens).
- **Fixes:** `--tier star --edit` fixes only the flagged screens; cross-family `CHECK_ORDER` (`critique <file> --role ui --review-of <author>`) checks those fixes.

**Output:** lint-passing, accessible, edge-case-hardened UI.

## Phase 6: Build–test loop (usability)

**Goal:** real coded core flow passes usability with target users.

1. Run usability testing on the real build (`ux.md` Develop, usability test).
2. Route issues: flow → UX Develop; visual/copy → UI Phase 4/5; bug → Dev.
3. Fix, rebuild, retest (timebox to ~3 rounds; if the core flow still fails, return to UX Develop rather than polishing).

**Output:** core flow passing usability with no open critical issues.

## Phase 7: Design QA & maintain system

**Goal:** final visual sign-off before release and ongoing system hygiene.

- **Ivan's Design QA:** check every platform, light/dark mode, smallest screen, and largest text size on the real build; log any mismatches below.
- **Release gate:** no open critical mismatches; lint + contrast + accessibility checks pass on the build.
- **Maintain:** version `tokens.json`, review new patterns before adding them to the library, and audit periodically for unused components or token drift.

## Templates

**Design QA log**
| ID | Screen | Platform | Issue | Severity | Screenshot | Status |
|---|---|---|---|---|---|---|
