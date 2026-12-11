# Consolidated Pipeline Refinement Proposal (`orca-kit`)

**Status:** FROZEN (v1.1 — 2026-12-11) · Ready for staged implementation once Orca completes the Muse bridge and user approval is given. Main orchestrator updated to `gem-app` Neon (`gemini-neon`) via the host-owned `gem-orchestrator` controller.
**Scope:** Refines existing `orca-kit` files (`SKILL.md`, `models.env`, `orca-kit-lib.sh`, `delegate`, `swarm`, `critique`, `orca-kit-doctor`). No parallel routing system, additional scoring framework, new subscriptions, or paid APIs.
**Objective:** Maximum quality-adjusted execution efficiency using all available, eligible AI capacity.

## 1. Overarching Principles
**Quality · Efficiency · Resilience · Specialization · Proportionality · Safety**

| Principle | Operational Rule in `orca-kit` |
| --- | --- |
| **Quality** | Match capability and reasoning effort to task difficulty; evaluate the full execution harness (model, effort, tools, provider). |
| **Efficiency** | Construct the minimum viable pipeline; prefer deterministic tools for mechanical checks; eliminate repeated discovery, redundant context loading, and synthetic quota-burning prerequisites. |
| **Resilience** | Skip exhausted shared quota pools pre-call across `delegate`, `swarm`, `critique`, and orchestration; preserve checkpoints and resume only failed steps/slots. |
| **Specialization** | Ground initial routing in existing research, the completed Muse vs. Luna orchestration benchmark, practical harness experience, and offline simulations; refine continuously via passive telemetry on real workloads. |
| **Proportionality** | Scale review count, validation depth, and escalation to actual risk (`Critical`) and difficulty (`Hard`), with clear stop conditions. |
| **Safety** | Preserve `G1`–`G10` approval gates, `G6` cross-family independence, provider terms, privacy/data boundaries, controlled-edit safeguards, and deterministic security checks; park cleanly if no qualified model remains. |

## 2. Continuous Real-Workload Calibration (No Live Benchmark Prerequisite)
Synthetic live benchmarking is **removed as an implementation prerequisite** to preserve scarce Codex, Claude, and AGY quotas:

- **Evidence baseline used for rollout:** External model specialization and reasoning-effort research, the completed Muse vs. Luna orchestration benchmark, practical harness execution experience, and deterministic offline tests + 14 fallback simulations (`ai-connect-phase4-bench/`).
- **Passive telemetry on daily workloads:** Passively record first-pass acceptance, end-to-end latency, rework rounds, tool calls, and observable quota consumption (`unknown` when unavailable) in structured logs during real tasks, adjusting preferences as evidence accumulates.
- **Offline packet retained:** `ai-connect-phase4-bench/` remains intact as an optional offline regression and future calibration kit.

## 3. Maximizing Eligible `gem-app` & `muse-app` Utilization
Distinguish strictly between **actual provider restrictions**, **security/privacy requirements**, **verified technical limitations**, and **arbitrary legacy role restrictions**:

- **Remove arbitrary role restrictions:** Allow `gem-app` and `muse-app` to perform any eligible task within their verified capabilities—including research, brainstorming, strategy, architecture, code proposals, and controlled editing—without requiring extensive pre-use benchmarking.
- **`gem-app` formal review eligibility:** Eligible as a formal independent `G6` reviewer (primary or fallback) whenever inputs/capabilities match and its family (`gemini`) differs from the actual author family.
- **`muse-app` substantive work vs. `G6`:** Eligible for substantive personal, non-commercial, non-sensitive work even while its model identity remains unverified, while remaining **advisory-only for formal `G6` reviews** until family independence is established.
- **Non-negotiable boundaries preserved:** Provider terms and data privacy (`G2`), Muse's personal/non-commercial sequential scope, controlled-edit security safeguards (`--edit-files`, `--edit-test`, approval digest), genuine user approval gates (`G1`/`G10`), `G6` cross-family independence, and `C=3` technical/security validation.
- **Capability-qualified `G3` eligibility:** Base `G3` eligibility on demonstrated capabilities, provider restrictions, and security requirements—not hardcoded model names alone.

## 4. Model Selection & Global Availability-Aware Fallbacks
Apply one shared availability-aware resolution model across `delegate`, `swarm`, `critique`, and orchestration using `models.env` metadata + `model-blocks.env` (no static model-to-model fallback tables):

- **Main orchestrator:** **`gem-app` Neon (`gemini-neon`)** via the thin host-owned `gem-orchestrator` controller (`global/ai-connect/gem-orchestrator/`), where `gem-app` proposes structured actions (`ask_user`, `delegate_worker`, `final_answer`) and the host owns tools, sanitized context snapshots, HMAC-bound approvals, and worker dispatch via `delegate`. Falls back across providers if the `gem-app` pool is unavailable/blocked; write actions require independent cross-family `G6` review (`claude` or `gpt`, never `gemini`/`muse-app`).
- **Ordinary worker delegation preference:** Prefer **AGY** over **Gem-app** for delegated worker tasks when available and appropriate (based on practical harness performance), with **Gem-app** as its qualified fallback (`AGY Neon` → `Gem-app Neon`; `AGY Hydrogen` → `Gem-app Hydrogen` when supported). Consider **Muse** for all eligible workloads.
- **Shared quota pools (pre-call skip):** `agy-gemini` (`agy-neon`, `agy`, `agy-med`), `agy-claude` (`agy-sonnet`, `agy-opus`), `claude` (`claude`, `claude-opus`), `codex` (`codex`, `codex-med`), `gem-app` (`gem-app`, `gem-app-hydrogen`), `muse-app` (`muse-app`).
- **Cross-provider failover:** Automatically skip exhausted shared pools and select the next qualified available model across providers (never restricted to the same model family). Every execution role maintains qualified alternatives wherever possible.
- **Checkpoint, resume & park:** Preserve successful outputs and resume only failed steps; park only when no qualified available alternative remains or a genuine approval/security gate requires user input.

## 5. Cost-Efficient Swarming (Separate Preference Profile)
Brainstorming and exploration use a separate preference profile from ordinary delegation:

- **Initial preferences (subject to task eligibility):** `gem-app`, `muse-app`, and `codex` Luna Low/Medium (`codex-med`).
- **Sizing & diversity:** Default to **2 workers**; add a 3rd only when diversity adds meaningful value. Avoid swarming when 1 worker suffices. Prefer diverse perspectives and distinct verified model families.
- **Resilience & synthesis:** Automatically replace unavailable/exhausted workers, preserve completed worker responses (rerunning only missing slots), and reserve stronger models for synthesis and difficult judgment.

## 6. Triage (`Hard × Critical × Big`) & Proportional Validation
Retain `Hard × Critical × Big` (1–3 each), using the multiplied score (`1–27`) for **overall task size** while separating factor responsibilities:

- **Hard (1–3) → Model capability & reasoning effort:** `H=1` fast/low-effort or deterministic tools; `H=2` standard/medium harness; `H=3` high-capability harness and elevated effort. Escalate only when justified.
- **Critical (1–3) → Validation depth, independent review & approvals:** `C=1` deterministic checks (+ 1 read-only review for code); `C=2` 1 qualified independent cross-family reviewer (`G6`); `C=3` qualified independent cross-family review + deterministic security validation, adding a 2nd reviewer only when actual risk warrants it. User approval (`G1`) never replaces missing technical validation.
- **Big (1–3) → Decomposition, context management & parallelism:** `B=1` single-pass inlined context; `B=2` explicit `--in` scoping; `B=3` decompose into bounded subtasks (`<100 KB`), run independent parts in parallel, and **re-triage each subtask independently**.
- **Minimum viable pipeline & stop conditions:** Run only required steps; use deterministic tools for mechanical checks where permitted; enforce `G6` against the **actual post-fallback author family**; classify failures into 6 classes (`quota`, `environment`, `syntax`, `quality`, `compatibility`, `security`) for targeted recovery instead of blind retries; cap revisions (`ROUND_LIMIT=2`, max 1 justified escalation) and park cleanly when blocked.

## 7. Contradictions, Implementation Gaps & Redundant Rules Addressed

| Existing Artifact | Contradiction / Gap / Redundancy | Frozen Target State |
| --- | --- | --- |
| `SKILL.md` `G3` & `delegate` `is_star_allowed()` | Hardcodes `agy-opus`, `claude-opus`, `agy-neon` by name. | Drive `G3` eligibility from `models.env` capability + security metadata. |
| `critique` primary-critic skip & Dev-only `gem-app` | Skips `gem-app` as primary critic and routes it recursively via `delegate`. | Allow eligible `gem-app` as a direct primary or fallback `G6` reviewer across roles; keep `muse-app` advisory until verified. |
| `SKILL.md` Section 4 arbitrary role exclusions | Restricts `gem-app` and `muse-app` beyond actual provider/technical limits. | Allow any eligible task within verified capabilities, preserving provider/privacy/security/controlled-edit gates. |
| Coupled `H×C×B` table & `CRITICS_*` 2-critic default | Over-escalates tiers and always spawns 2 critics regardless of risk. | Decouple `H`/`C`/`B`; default to 1 cross-family critic, adding a 2nd only when actual risk warrants it. |
| `orca-kit-lib.sh` `pool_key()` & `classify_err()` | Leaves `claude`/`claude-opus` and `gem-app*` ungrouped; only classifies `quota` vs. `temporary`. | Group all shared pools; upgrade `classify_err()` to 6 recovery classes. |
| `global/bin/swarm` | Manual `--aliases`, no auto-replacement, truncates `$out` on rerun, no sequential `muse-app` guard. | Cost-efficient swarm defaults, auto-replacement, distinct-family preference, slot preservation/resume, sequential `muse-app` guard. |
| Duplicated `TIER_*` chains & blanket "any 3 ≠ Cheap" | Maintained across 3 places; duplicates decoupled triage. | Consolidate into `models.env` metadata + single dynamic resolver; simplify `SKILL.md`. |

## 8. Implementation Roadmap & Timeline

| Stage | Scope | Target Files (When Approved) | Gate / Exit Criteria |
| --- | --- | --- | --- |
| **Stage 1 — Immediate Efficiency Improvements** | Direct `muse-app`/`gem-app` discoverability; lightweight `<1s` task-scoped `orca-kit-doctor --preflight`; shared quota-pool grouping (`pool_key()`) & pre-call availability filtering; direct eligible `gem-app` dispatch (including primary `critique`); risk-proportional 1-vs-2 critic counts; 6-class failure classification & recovery. | `SKILL.md`, `soulgen`, `orca-kit-lib.sh`, `orca-kit-doctor`, `delegate`, `critique` | Begins immediately after Orca completes the Muse bridge + user "go". Verified by offline regression tests. |
| **Stage 2 — Framework Refinement** | Decoupled `H`/`C`/`B` triage & simplified `SKILL.md`; capability & effort metadata in `models.env` (retiring duplicate static `TIER_*` chains); global dynamic cross-provider fallbacks; capability-qualified `G3` eligibility; cost-efficient `swarm` routing + slot-preserving resume; dynamic cross-family `critique` (post-fallback `G6` author tracking); **`gem-app` Neon (`gemini-neon`) main orchestrator** wiring, resilience & checkpoint recovery; passive execution telemetry logging. | `models.env`, `SKILL.md`, `orca-kit-lib.sh`, `delegate`, `swarm`, `critique`, `global/ai-connect/gem-orchestrator/` | Begins after Stage 1 passes regression tests + user approval. Zero live benchmark prerequisite. |
| **Stage 3 — Validation & Rollout** | Existing deterministic offline regression tests (`global/bin/tests/` + `ai-connect-phase4-bench` 13 unit tests); 14-scenario offline fallback simulator validation; controlled rollout after user approval; continuous routing calibration through passive telemetry on real daily workloads. | Worktree PR → `main` (post-approval) | `100%` offline test & simulator pass, independent `G6` review pass, user "merge" approval. |
| **Stage 4 — Subscription Pipeline Cleanup** | Clean obsolete OpenCode Go aliases, `MODEL_PROFILE=legacy` branches, unused model configs, redundant handlers (`opencode_perm_*`, `headless_xdg`, `nopony_xdg`, `classify_err`, `nf_guard`), dead CLI flags, and stale docs from the **active subscription pipeline only**. Do **not** retire OpenCode: verify and preserve the separate OpenCode GitHub branch unchanged, keep shared dependencies (`guard_in_paths`, `opencode_in_folders`, `orca-kit-clean`, `pipeline_health.py`, `notion-update-page` until migrated), and preserve historical logs. | Active subscription branch (`models.env`, `orca-kit-lib.sh`, `delegate`, `critique`, `orca-kit-doctor`, `war-room-round`, `SKILL.md`, `souls.json`, tests) | Begins only after Stage 3 validation + GitHub OpenCode branch preservation verified. Offline regression tests pass; OpenCode branch untouched. |
| **Stage 5 — OpenCode Branch Synchronization (Future)** | Synchronize the improved shared pipeline logic (orchestration, guardrails, decoupled `H`/`C`/`B` triage, availability-aware routing, cost-efficient swarming, risk-proportional critique, cross-provider fallbacks, failure classification, and preflight) into the preserved OpenCode GitHub branch so both pipelines share one core and differ primarily in Codex subscription vs. OpenCode model configuration and provider-specific adapters. | Preserved OpenCode branch (shared core + OpenCode `models.env` & provider adapter layer) | Scheduled after Stage 4 stabilizes on `main`. Verified by offline regression tests on the OpenCode branch without affecting the subscription branch. |
