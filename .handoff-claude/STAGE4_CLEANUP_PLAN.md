# Stage 4 — Active Subscription Pipeline Cleanup & Stage 5 OpenCode Sync Plan

**Status:** Revised plan in isolated workspace (read-only audit against frozen Stage 1 `e6b3d77`). No implementation started.
**Execution Gate:** Stage 4 runs **only** after Stage 3 validation is complete, Orca's Muse bridge is merged, and the separate OpenCode GitHub branch is verified/preserved.
**Strategic Direction:** Do **not** permanently retire the OpenCode pipeline. Retain it on a separate GitHub branch (preserved unchanged for now). Both the active subscription pipeline and the preserved OpenCode branch will eventually share the same orchestration logic, guardrails, triage, routing, swarming, critique, fallback, and efficiency improvements — differing primarily in **Codex subscription vs. OpenCode model configuration and provider-specific adapters**.

## 1. OpenCode GitHub Branch Verification Status
- **Isolated workspace check:** The sandboxed workspace repository (`ai-connect-phase3-muse/repo` / `wt-stage1-efficiency`) is a standalone local clone with **no GitHub remote configured** and only two local branches (`main` at `705808f` and `feat/stage1-efficiency` at `e6b3d77`).
- **Required pre-Stage-4 check on the real `product-workspace` repo:** Run `git fetch --all` and `git branch -a | grep -i opencode` against the real GitHub-connected checkout before any Stage 4 edits:
  - If an OpenCode branch already exists on GitHub, **preserve it unchanged**.
  - If it does not yet exist, create and push the OpenCode preservation branch from pre-Stage-4 `main` before removing any OpenCode code from the active subscription pipeline.

## 2. Stage 4 Scope — Active Subscription Pipeline Only

Stage 4 cleans obsolete OpenCode dependencies from the **active subscription pipeline (`main`) only**, leaving the preserved OpenCode branch untouched and preserving all historical logs (`docs/logs/*`, `.pipeline/` archives) and vendored skills (`global/skills-vendor/*`).

### A. Obsolete OpenCode Go Aliases & Legacy Profile Branches (Active Subscription Pipeline)
- Remove OpenCode Go aliases (`codex-ds`, `codex-glm`, `luna-oc`, `ds-flash`, `hy4-flash`, `glm-flash`, `glm`) and `MODEL_PROFILE=legacy` / `ORCA_KIT_PROFILE=legacy` branches from the active subscription pipeline:
  - `global/config/models.env`
  - `global/bin/orca-kit-lib.sh` (`case "$MODEL_PROFILE"`, `profile_allows_alias()`, `alias_cli_bin()`, `family()`, `alias_model()`, `headless_cmd()` OpenCode & `codex-ds`/`codex-glm` branches)
  - `global/bin/orca-kit-doctor` (`legacy` tool/key/model/Codex-profile/live checks; make `PIN_GEMINI_APP_CLI` check unconditional)
  - `global/bin/war-room-round` (`pipeline_profile()`, `legacy_synth`) and `global/bots/war-room.md` (`legacy_synthesizer: luna-oc`, `luna-oc -> hy4-flash`)

### B. Unused Model Configs & Fallback Chains
- **`global/config/models.env`:** Remove `M_DS_FLASH`, `M_HY4_FLASH`, `M_GLM_FLASH`, `M_GLM`, `M_LUNA`, `CODEX_DS_MODEL`, `CODEX_GLM_MODEL`, empty `CHEAP_MODELS=""`, and dead `CODEX_FALLBACK` (after confirming no external caller in `~/.orca/`). Collapse duplicate `TIER_CHEAP_EXTRACT_*` / `TIER_CHEAP_NEWCODE_*` if Stage 2/3 no longer differentiates them.
- **`global/bin/orca-kit-lib.sh`:** Replace legacy fallback defaults (lines 57–64) with subscription-only defaults.

### C. Outdated CLI Usage Messages & Dead Flags
- **`global/bin/delegate`:** Remove no-op `--redacted`, `--allow-existing`, and `ds-flash`/`codex-ds` policy usage text; update error messages referencing `ds-flash`, `glm-flash`, or `MODEL_PROFILE=legacy`.
- **`global/bin/critique`:** Remove `ux:ds-flash|ux:hy4-flash|ux:glm-flash` in `focus()`, `MODEL_PROFILE=legacy` error text, and legacy `fb_auth_fam` split.
- **`global/bin/skills-link`:** Update header comment referencing `OpenCode`.

### D. Redundant Routing & Error-Handling Logic
- Remove `classify_err()` in `orca-kit-lib.sh` once Stage 2 migrates `delegate` to `classify_failure()` / `failure_recovery()`.
- Remove `ds-flash` new-file guard (`nf_guard` / `nf_revert`) in `delegate` and the dead `CHEAP_MODELS` loop in the `BIG_INPUT_KB` check (keep the `tmo >= 900` guard).
- Deduplicate `delegate`'s local `gem_quota_reset()` and account-warning regex onto the shared `orca-kit-lib.sh` helpers.

### E. Obsolete Docs, Bot Specs & `SKILL.md` Rules
- **`global/skills/multi-model-pipeline/SKILL.md`:** Remove `legacy` profile paragraphs/rows, G6 `GLM, DeepSeek and Hy4` references, and Lesson #2 (`ds-flash`); update Lesson #6 to match risk-proportional critic counts.
- **`global/skills/multi-model-pipeline/references/`:** Clean legacy/OpenCode/`ds-flash` text in `invoking-workers.md`, `bug-fix-pipeline.md`, and `run-log.md`.
- **`global/bots/souls.json`:** Remove `"Never use ds-flash for fixes on existing files."` from `ui` and `dev` `scope_line`.

### F. OpenCode-Only Permission/XDG Handlers & Legacy Tests (Active Branch Only)
- Remove from active subscription branch (`orca-kit-lib.sh`): `opencode_perm_json()`, `opencode_perm_rejected_msg()`, `headless_xdg()`, and dead `nopony_xdg()` (zero callers). *(Note: OpenCode-specific adapter logic remains preserved on the OpenCode branch for Stage 5.)*
- In `global/bin/tests/` on the active subscription branch: retire `test-delegate-newfile-guard.sh`, migrate `test-delegate-fallback.sh` and `test-round-limit.sh` off `ORCA_KIT_PROFILE=legacy` onto active subscription aliases, and drop `legacy_synthesizer` checks in `test-war-room-round.sh`.

## 3. Shared Dependencies That MUST Remain on the Active Branch

| Component / Path | Why It Looks Legacy | Why It Must Remain |
|---|---|---|
| `opencode_in_folders()` & `opencode_in_suggest()` (`orca-kit-lib.sh`) | Named `opencode_*` historically. | Actively shared by `guard_in_paths()` and `headless_cmd()` (`--add-dir` for `claude`, `codex`, `agy`). Keep (optionally rename to `in_path_folders()` / `in_path_suggest()`). |
| `guard_in_paths()` (`orca-kit-lib.sh`) | Sits next to `opencode_perm_json()`. | Active security guardrail for `delegate` and `critique`. Must remain. |
| `global/bin/notion-update-page` (+ `test-notion-update-page.py`) | Hardcodes `OPENCODE_API_KEY` and `opencode.ai/zen/go/v1`. | Active production dependency. Do not remove `OPENCODE_API_KEY` until migrated or retired. |
| `global/scripts/pipeline_health.py` (lines 127–131) & `test_pipeline_health.py` | Maps `opencode-go/*` model strings. | Required to parse historical `docs/logs/*.md`. Keep as read-only historical normalization. |
| `global/bin/orca-kit-clean` | Mentions `opencode run` banner. | Core shared output cleaner for all active workers. Keep intact. |
| `global/bots/souls.json` `"chat"` target (`~/.config/opencode/AGENTS.md`) | Targets `~/.config/opencode/AGENTS.md`. | Confirm whether Orca chat still reads that path before changing. |
| `global/skills-vendor/*` | Contains upstream `opencode`/`legacy` strings. | Vendored third-party skills. Never hand-edit. |
| `docs/logs/*` & `.pipeline/` archives | Historical OpenCode entries. | Audit trail. Preserve verbatim. |

## 4. Stage 5 — OpenCode Branch Synchronization (Future)

**Objective:** Bring the preserved OpenCode GitHub branch up to full architectural parity with the improved subscription pipeline so both branches share one core and diverge only at model configuration and provider adapters.

- **Shared core synchronized from post-Stage-4 `main`:**
  - Orchestration logic, `G1`–`G10` guardrails, and `SKILL.md` / `soul-template.md` workflows.
  - Decoupled `Hard × Critical × Big` triage and minimum-viable-pipeline rules.
  - Availability-aware global fallbacks, shared quota-pool tracking (`pool_key()`, `alias_available()`), 6-class failure classification (`classify_failure()` / `failure_recovery()`), lightweight `orca-kit-doctor --preflight`, cost-efficient `swarm` routing + slot-preserving resume, risk-proportional `critique`, and passive telemetry.
- **Branch-specific layer retained on the OpenCode branch:**
  - OpenCode model configuration (`models.env` OpenCode Go model IDs, tier chains, and family mappings) instead of Codex subscription defaults.
  - Provider-specific OpenCode adapter layer (`opencode run` invocation in `headless_cmd()`, `opencode_perm_json()`, `opencode_perm_rejected_msg()`, `headless_xdg()`, and OpenCode `orca-kit-doctor` checks).
- **Gate:** Execute only after Stage 4 stabilizes on `main`. Validate offline with the OpenCode branch's test suite without modifying the active subscription branch.
