# NOTION-ALIGN-001 — Live Notion inspection (read-only)

- **Task:** NOTION-ALIGN-001, Product role, inspection step
- **Date:** 2026-12-04
- **Workspace:** Heartbreak Recovery App (`3fad3564-4db7-81ef-a462-d844aab00fc8`)
- **Method:** Live read via the Notion API (`ntn`, Notion-Version `2022-06-28`) using the workspace's existing publisher token. No pages were created, edited, moved, archived, or deleted.
- **Inputs read:** `docs/logs/NOTION-ALIGN-001.md`; live Notion pages listed below.
- **Not inspected:** pages outside the Heartbreak Recovery subtree; contents of the two research "Synthesis" pages beyond their titles (see §6).

---

## 1. Current page tree (titles + parent relationships)

```text
Projects & Work (421d3564-4db7-80ae-8ee7-f77af47252b6)
└── Heartbreak Recovery App (3fad3564-4db7-81ef-a462-d844aab00fc8)
    ├── Project Timeline & To-Do (411d3564-4db7-81cb-8ca3-d4d11bdb653a)
    ├── 1. Discover (42ad3564-4db7-814f-a3c0-ee37edf09265)
    │   ├── Ideas (420d3564-4db7-8105-a6a4-c9231228396a)
    │   ├── Competitor Analysis (database, b788dd1c-8c1d-4c00-80bc-97db8772776c)
    │   ├── Research Findings (database, cc343d00-c514-4529-92d6-43f70444f602)
    │   └── Decision Log (database, d1877e25-9cfd-4382-ba01-6951d0db3d1b)
    ├── 2. Define (42ad3564-4db7-819f-8688-f5595e8dbccb)
    │   ├── Define 2.1: Pattern prioritization (evidence-first) (411d3564-4db7-81d5-84ee-d1e07058087e)
    │   ├── Define 2.2: User groups + journey (412d3564-4db7-8128-b3f8-f2be737cbe3c)
    │   ├── Define 2.3: Problem statement + HMW (413d3564-4db7-8105-bb15-ff51eb5e8338)
    │   ├── Define 2.4: Positioning, principles + success metrics (415d3564-4db7-812e-85c5-c260b221b5c3)
    │   └── Define 2.5: Assumptions + risks (42ad3564-4db7-81e0-9071-dc24a608abaa)
    ├── 3. Product definition (42ad3564-4db7-8172-84b5-c15383c88674)
    │   └── PRD — Heartbreak Recovery (425d3564-4db7-81f5-8f39-ce7d01459f93)  ← canonical PRD
    └── 4. Delivery (42ad3564-4db7-8140-b94b-e22f85809ae4)
        ├── UX (424d3564-4db7-81a1-a698-ffd55f664b72)
        ├── UI (424d3564-4db7-81e3-bb12-d191a81330cb)
        └── Dev (424d3564-4db7-81d7-bfa2-d552fa5dda96)
```

Not in the visible tree:

```text
3. Product definition
└── Product — PRD (424d3564-4db7-810f-8509-eb7bdf558447)  ← in_trash = true, is_archived = false
```

Canonical PRD status: `PRD — Heartbreak Recovery` (`425d3564-4db7-81f5-8f39-ce7d01459f93`) is active (`in_trash=false`), parent `3. Product definition`, last edited `2026-12-04T02:35:00.000Z`.

---

## 2. Discover / Define / Develop / Deliver coverage

| Phase | Represented? | Where |
|---|---|---|
| **Discover** | Yes | Top-level page `1. Discover`, with `Ideas`, `Competitor Analysis`, `Research Findings`, `Decision Log`. Also `Project Timeline & To-Do` → `1. Discover` (1.1–1.5). |
| **Define** | Yes | Top-level page `2. Define`, with `Define 2.1`–`2.5`. Also `Project Timeline & To-Do` → `2. Define` (2.1–2.5). |
| **Develop** | Partially / indirectly | **No top-level page.** Exists only as `Project Timeline & To-Do` → `3. Develop — explore and test solutions` (UX track 3.1–3.5, UI track 3.6–3.11), and as the `UX`/`UI`/`Dev` shells under `4. Delivery`. |
| **Deliver** | Yes, titled "Delivery" | Top-level page `4. Delivery` (shells `UX`, `UI`, `Dev`), plus `Project Timeline & To-Do` → `4. Deliver — build, pilot, launch` (4.1–4.7). |

Key structural discrepancy: the visible top-level tree is **Discover → Define → Product definition → Delivery**. It does not contain a phase page named **Develop**, and it inserts **Product definition** (the PRD) as a separate section between Define and Delivery. The four-diamond model (Discover, Define, Develop, Deliver) appears in `Project Timeline & To-Do`, not in the top-level navigation.

---

## 3. Concise phase ownership descriptions

Partial. Only Define states ownership explicitly.

| Page | Current text | Ownership stated? |
|---|---|---|
| `2. Define` | "2.1–2.5 below. **Define owns why; PRD owns what.** 2.5 holds assumptions, risks, open checks and the momentary-intensity validation plan." | Yes — Define vs PRD boundary only. |
| `1. Discover` | "Research findings, competitor analysis (with the 4 teardown pages as rows), decision log, and parked ideas. Raw interview sheets are linked on the project home." | No — content description only. |
| `3. Product definition` | "The single canonical PRD source of truth lives here: PRD — Heartbreak Recovery…" | Artifact role, not phase ownership. |
| `4. Delivery` | "UX / UI / Dev phase shells. Not started — PRD approval required first." | No — status only. |
| `UX` | "UX phase output (ux-synthesis.md): findings, personas, IA, flows. Not run yet — PRD approval required first." | Output description, not ownership. |
| `UI` | "UI phase output: tokens.json, design system, screens. Not run yet — PRD approval required first." | Output description, not ownership. |
| `Dev` | "Dev phase output: code, review.md. Not run yet — PRD approval required first." | Output description, not ownership. |

Missing: a concise ownership line for Discover, Develop, and Deliver (and no explicit statement of who owns the handoff between Develop and Deliver).

---

## 4. Notion / Figma / Code ownership rules

No dedicated ownership-rule page or callout exists. Only fragments:

1. `Project Timeline & To-Do` → `4.2 Handoff prep` contains two unchecked to-dos:
   - "**One source of truth per doc type (Notion / FigCraft / local MD / Sheets)**"
   - "**Set up GitHub repo; link it on the home page**"
   These are future tasks, not live rules.
2. `Heartbreak Recovery App` → `Links` has:
   - Google Sheets (raw data): two real URLs (participant and psychologist interview sheets).
   - "**Figma: [add link]**" — placeholder, not a rule or a link.
   - "**Repo: [add link]**" — placeholder, not a rule or a link.
3. `Decision Log` contains a row titled "**Notion for docs, Google Sheets for raw research data**" (`3fad3564-4db7-8180-8f12-c8c2a01d047d`) — a partial Notion/Sheets rule, but no Figma/Code rule.

Note: the actual design tool named in the workspace is **FigCraft**, not Figma (see `Project Timeline` 3.8/3.10/4.2 and the `4.2` to-do). The root link still says "Figma".

Missing: any explicit rule for what Notion owns, what Figma/FigCraft owns, and what the code repo owns, and where each is the source of truth.

---

## 5. Traceability status: Feature → HMW → Problem → Research insight

| Link | Status | Evidence / location |
|---|---|---|
| **Feature → HMW** | **Missing** | PRD has 29 `FR-###` requirements (721 blocks total) and **zero occurrences of "HMW"**. No mapping table or links from requirements to HMW. |
| **HMW → Problem statement** | **Present, in-page, no URLs** | `Define 2.3` table "Problem statement / HMW / Who / Success in concept tests" maps each HMW (1, 1B, 2, 3) to a problem statement. Plain table text only. |
| **HMW → Research insight** | **Partial, text citations only** | `Define 2.3` → "Traceability (what each HMW rests on)" tables map HMWs to evidence tiers and "what the research supports" (e.g., Gehl 2024, Sbarra 2012, Verhallen 2022, Larson & Sbarra 2015, Marshall 2026, Mason 2018). No URL links to the `Research Findings` rows or to external papers in these tables. |
| **Research insight storage** | Present, with URLs | `Research Findings` database has properties `Finding` (title), `Evidence link` (url), `Source`, `Theme`, `Confidence`, `Date`, `Notes`. Each finding is a page; the URL link exists per row but is not referenced from the HMW traceability tables. |
| **PRD research → hypothesis** | Present, with external URLs | PRD §2 "Research-grounded hypotheses" table includes external paper URLs (e.g., PMC, journal links) per hypothesis. These are not tied to HMW or FR IDs. |

Present contextual links (with URLs):

- Root `Heartbreak Recovery App` callout links the four sections:
  - `1. Discover` — `https://app.notion.com/p/1-Discover-42ad35644db7814fa3c0ee37edf09265`
  - `2. Define` — `https://app.notion.com/p/2-Define-42ad35644db7819f8688f5595e8dbccb`
  - `3. Product definition` — `https://app.notion.com/p/3-Product-definition-42ad35644db7817284b5c15383c88674`
  - `4. Delivery` — `https://app.notion.com/p/4-Delivery-42ad35644db78140b94be22f85809ae4`
- `Define 2.3` callout links:
  - `Define 2.1` — `https://app.notion.com/p/411d35644db781d584eed1e07058087e`
  - `Define 2.2` — `https://app.notion.com/p/412d35644db78128b3f8f2be737cbe3c`
  - `Define 2.4` — `https://app.notion.com/p/415d35644db7812e85c5c260b221b5c3`
- `3. Product definition` links the canonical PRD:
  - `PRD — Heartbreak Recovery` — `https://app.notion.com/p/425d35644db781f58f39ce7d01459f93`

Bottom line: Problem → HMW and HMW → evidence (as prose citations) exist. The chain is **broken at Feature → HMW**, and **HMW → Research insight is not URL-linked**.

---

## 6. Duplicate / redundant pages (reuse risk)

1. **`Product — PRD`** (`424d3564-4db7-810f-8509-eb7bdf558447`) — parent `3. Product definition`, `in_trash=true`, `is_archived=false`. Redundant with the canonical PRD; already trashed, so it is not in normal navigation. Do not restore it.
2. **Two synthesis pages** in the `Research Findings` database — possible overlap, not confirmed by content comparison:
   - `Synthesis v2: patterns, segments, journey & opportunities — …` (`411d3564-4db7-815d-b537-ef3ba6710fa4`)
   - `Synthesis: patterns across 35 interviews (Nov 2026)` (`40ed3564-4db7-819a-bafd-cab125f27d6f`)
   Titles suggest versioned/overlapping synthesis outputs. Whether one supersedes the other is **unknown** (contents not compared).
3. **No duplicate phase pages** found: one each of `1. Discover`, `2. Define`, `3. Product definition`, `4. Delivery`, and one each of `Define 2.1`–`2.5`.
4. The canonical PRD has three repeated top-level subsection names — "Check-ins and contact", "Privacy", "Business boundaries" — but these occur under different numbered sections (functional requirements / non-functional requirements / acceptance criteria). They are not duplicate PRD sections; the PRD has a single `heading_1` and no duplicate appended section tail.

---

## 7. Discrepancies to resolve before any editing

Mapped to the agreed minimal alignment (no edits made here):

1. **Phase alignment:** top-level tree lacks a **Develop** page; it uses **Product definition** as a fourth top-level section and titles the last phase **Delivery**. Needs an agreed mapping without duplicating the timeline.
2. **Phase ownership:** only `2. Define` states ownership ("Define owns why; PRD owns what"). Discover, Develop, and Deliver have no ownership descriptions.
3. **Tool ownership rules:** no Notion/Figma/Code ownership rule exists. Only the unchecked `4.2 Handoff prep` to-do ("One source of truth per doc type…") and placeholder root links. Tool name mismatch: root says "Figma", workspace uses "FigCraft".
4. **Traceability:** Feature → HMW is absent; HMW → research insight uses citations without URLs. Research insights already exist in the `Research Findings` database and could be linked instead of duplicated.
5. **Duplication:** `Product — PRD` is trashed but still present; two research synthesis pages may overlap. Any alignment must reuse existing pages, not create parallel ones.

---

## Unknowns

- Whether the two `Synthesis` pages overlap in content — not compared.
- Whether a Notion/Figma/Code ownership rule exists outside the Heartbreak Recovery subtree — not checked.
- Final repo URL and Figma/FigCraft URL — not present in Notion (placeholders only).

The inspection left `Define 2.1–2.5`, the canonical PRD content, and the worker pipeline untouched, as required.
