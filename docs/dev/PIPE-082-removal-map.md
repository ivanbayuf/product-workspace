# PIPE-082: what happens to each current rule

Companion to the v2 `global/skills/multi-model-pipeline/SKILL.md` (PIPE-082). Rows marked **Removed** are judgment calls that move to the orchestrator; review those first.

## Removed (the orchestrator decides instead)

| Current rule (SKILL.md) | Was | Now |
|---|---|---|
| §2 Case priority tiers (Medium/High/Critical per step) | fixed tier per step | Principle 1 (cheapest that fits) + ★ guardrail G3 |
| §3 per-step model tables (Product, UX, UI, Dev) | fixed primary model per step | Model menu + playbooks; the bot picks and explains |
| §3 per-step fallback lists | fixed order per step | 4 default chains per tier (read-only / edit) in the model menu; the bot picks the tier |
| §1 Value Score order | ranking prose | menu "Tier" + "Good at" columns |
| §3 swarm worker counts, UI #6 one worker | fixed | bot's choice |
| UX size criteria small/normal/big (PIPE-080) | 3 fixed definitions | Principle 4 (light/normal/heavy), downgrade flag kept |
| §8 Bug triage tier table (Minor/Medium/High/Critical, exact models, file counts) | fixed tiers per bug | Bug-fix playbook + Principle 1; ★ still needs Ivan |
| Triage line formats (`[<Role> / minor (glm-flash)] — …`) | fixed format | the pre-flight format |
| `fix` routing (docs → codex, tokens → agy-sonnet, new → ds-flash) | fixed | menu + UX playbook (edit vs revision kept) |
| product-workspace routing tiers (Minor glm-flash / High agy / ★) | fixed | product-workspace playbook |
| Standing rule #1 default fallback order | fixed | Principle 7 |
| Standing rule #4 "Opus only on ★ and Big UX #1" | fixed | menu limits (★ and heavy research only) |
| §4 Claude-limit and group-failure handling lines | fixed | `delegate` + Principle 8 |
| Pre-flight "no extra sections (gates/plans/risks)" | ban | replaced by the fixed pre-flight format (has an Asks line) |
| §8 run types (Full / Touch-up / Rework) | named types | Steps line in the pre-flight |
| Touch-up approval details, "claude-opus never on touch-ups" | fixed | Principle 1 + G3 |
| §3 Standing override for codex (dated) | rule | menu "Limits" note |

## Kept as guardrails (code or hard rule)

| Current rule | Guardrail |
|---|---|
| Wait for "go"; push/merge/delete need Ivan (#11) | G1 |
| Data rule; `--redacted` for Product/UX web | G2 |
| ★ never below Opus (§4, #1) | G3 |
| Orchestrator scope / never re-delegate (#11, app-AGENTS) | G4 |
| `delegate` for every worker; fallbacks inside it (#9, §4, PIPE-079) | G5 |
| Critics never check their own family (#2) | G6 |
| repo-guard, no edits on main, bots never create repos (#10) | G7 |
| Logging, `.pipeline/` via pipeline-log only (§7) | G8 |
| Stop after every step, never self-advance (§8 Behaviour) | G10 |
| **New:** critique before "push" on substantive Product/UX changes | G9 |

## Kept as principles

| Current rule | Principle |
|---|---|
| Change only what asked, show diff (§8 fix) | P5 |
| Repro before/after, paste output, "not verified: why" (#11 worker note, §8 Verification) | P6 |
| After "go" never ask pipeline questions; ask only ★/data/merge/UX/no model (#11) | P8 |
| Every source records link, author, year, peer-reviewed, quote (UX rules) | P3 |
| Model after swarm checks original evidence (#3) | P2 (checked by another model) |
| Fix only when it blocks (memory "fix on the go") | P9 |

## Kept as tool notes (mechanics, unchanged)

`delegate` flags, instructions file under `/tmp/pipeline-instr/`, one `--in` per file, SUMMARY / READ FULL (PIPE-067), `critique` verdicts and rounds (#12), round limit, `swarm` minimum 2, timeouts and the background rule (PIPE-079), quota pools, gem-app behaviour (PIPE-074/079/081), skills via `--skill` (PIPE-075).

## Kept as playbooks (examples)

Product, UX, UI, Dev step sequences (§3), UX edit-vs-revision (PIPE-078), UI "no model critique, one screen at a time, pilot first", Dev "build → review → green → polish", bug fixes "one writer per file, review every fix", product-workspace "worktree → verify → review → PR", skill defaults.

## Kept as lessons (capped list)

agy-neon read-only; ds-flash new code only; gem-app read-only + searches; research `--web --redacted`; research `--timeout 1200`; one critique call per draft; contrast computed + font source; tests change only with reviewer approval; `notion-md`; never auto-apply failed findings; dry runs observation-only; one writer per file; Claude normal effort.

## Moved or unchanged elsewhere

Parking format (kept, shortened), parking/resume details → `references/run-log.md` (already there), re-entry maps → `references/re-entry-maps.md`, Path B → `references/path-b.md`, dry runs → `references/dry-run-procedure.md`, scoping/staleness → `references/run-log.md`, FigCraft → `references/figcraft.md`, maintenance → `references/maintenance.md`.

## Dropped entirely

| Rule | Why |
|---|---|
| UI Design QA reminder (#8) | Ivan does Design QA anyway; the UI playbook names it |
| "Fixes chain fix, diff, review in 1 shell call" | mechanics in `references/invoking-workers.md` |
| "Framing: ≤1 search to locate file" | covered by G4 |
| OpenCode 5-skill list note (PIPE-077) | `--skill` covers it |
| `agy-neon` piped-via-tail exit-code note | `delegate` mechanics; stays in `invoking-workers.md` |

## Updated at switch

The live SKILL.md section numbers are referenced from about 20 files. At switch, these need updating:
- `global/bots/souls.json` (§3/§4/§8, Standing Rule #11 references), `global/bots/soul-template.md`, then soulgen on Mac (Hermes regenerates itself).
- `AGENTS.md` rule 10, `global/standards/app-AGENTS.md` (Standing Rule #11, §4 pointers).
- `global/scripts/test_soulgen.py` (expects `#### Product/UX/UI/Dev rules` headings and key phrases).
- Script messages in `global/bin/delegate` (§3, Standing Rule #12), `review-round` (§6), `swarm` (§3), `repo-guard` (Standing Rule #10), `global/config/models.env` comments.
- `references/*.md` and `global/process/*.md` pointers to old section numbers.
- G9: written guardrail (Notion pushes go through the connector, so there is no script to check in).
