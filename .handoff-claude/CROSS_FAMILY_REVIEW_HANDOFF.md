# Stage 1 (`e6b3d77`) — Independent Cross-Family Review Handoff

## 1. G6 Independence Requirement
- **Author family:** `gemini` (Gemini)
- **Allowed independent reviewers:** `claude` (Claude family) or `codex` (GPT family)
- **Disallowed reviewers:** `gem-app`, `agy-neon`, `agy-pro`, or `muse-app` (same family or non-G6)
- **Review target (frozen, read-only):**
  - Branch: `feat/stage1-efficiency` at commit `e6b3d77` (baseline `705808f`, 6 files, `+694/-81`)
  - Worktree: `/Users/ivanbayu/.gemini/tasks/c_327c7b75c46a5744/workspace/wt-stage1-efficiency`
  - Exact diff: `/Users/ivanbayu/.gemini/tasks/c_327c7b75c46a5744/workspace/stage1-review-packet/stage1.diff`
  - Review packet: `/Users/ivanbayu/.gemini/tasks/c_327c7b75c46a5744/workspace/stage1-review-packet/STAGE1_REVIEW_PACKET.md`

> Live model CLI calls were intentionally not run from this sandbox (zero-quota / offline constraint). Execute one of the commands below from your shell when ready to spend a single review call.

## 2. Ready-to-Run Review Commands

### Option A — Via Stage 1 `critique` CLI (Preferred, enforces G6 automatically)
Run with Claude (or swap `--only claude` for `--only codex` if Claude quota is low):

```bash
cd /Users/ivanbayu/.gemini/tasks/c_327c7b75c46a5744/workspace/wt-stage1-efficiency

./global/bin/critique \
  --only claude \
  --review-of agy-neon \
  --in /Users/ivanbayu/.gemini/tasks/c_327c7b75c46a5744/workspace/stage1-review-packet/STAGE1_REVIEW_PACKET.md \
  --in /Users/ivanbayu/.gemini/tasks/c_327c7b75c46a5744/workspace/stage1-review-packet/stage1.diff \
  "Perform an independent G6 code review of Stage 1 checkpoint e6b3d77 (705808f..e6b3d77). Verify: (1) direct gem-app dispatch preserves all security, data privacy, approval, logging, and G6 cross-family rules; (2) shared quota-pool handling and availability filtering fail closed without leaking quota or breaking fallback; (3) risk-proportional critic counts never weaken G6 on Critical >= 2; (4) Bash 3.2 compatibility and zero live calls in --preflight; (5) strict scope containment to the 6 changed files with global/bin/delegate properly deferred. Return: APPROVE / REQUEST CHANGES / BLOCK, with exact file:line findings."
```

Codex fallback (if Claude pool is exhausted):

```bash
cd /Users/ivanbayu/.gemini/tasks/c_327c7b75c46a5744/workspace/wt-stage1-efficiency

./global/bin/critique \
  --only codex \
  --review-of agy-neon \
  --in /Users/ivanbayu/.gemini/tasks/c_327c7b75c46a5744/workspace/stage1-review-packet/STAGE1_REVIEW_PACKET.md \
  --in /Users/ivanbayu/.gemini/tasks/c_327c7b75c46a5744/workspace/stage1-review-packet/stage1.diff \
  "Perform an independent G6 code review of Stage 1 checkpoint e6b3d77 (705808f..e6b3d77). Verify: (1) direct gem-app dispatch preserves all security, data privacy, approval, logging, and G6 cross-family rules; (2) shared quota-pool handling and availability filtering fail closed without leaking quota or breaking fallback; (3) risk-proportional critic counts never weaken G6 on Critical >= 2; (4) Bash 3.2 compatibility and zero live calls in --preflight; (5) strict scope containment to the 6 changed files with global/bin/delegate properly deferred. Return: APPROVE / REQUEST CHANGES / BLOCK, with exact file:line findings."
```

### Option B — Direct `claude` or `codex` CLI Invocation
If you prefer invoking the reviewer directly without `critique`:

```bash
# Claude CLI
cat \
  /Users/ivanbayu/.gemini/tasks/c_327c7b75c46a5744/workspace/stage1-review-packet/STAGE1_REVIEW_PACKET.md \
  /Users/ivanbayu/.gemini/tasks/c_327c7b75c46a5744/workspace/stage1-review-packet/stage1.diff \
  | claude -p "Independent G6 code review of frozen Stage 1 checkpoint e6b3d77. Check security/data/approval/logging/G6 parity for direct gem-app dispatch, quota-pool availability filtering, risk-proportional critic counts, Bash 3.2 compatibility, zero live calls in --preflight, and failure classification. Return APPROVE / REQUEST CHANGES / BLOCK with file:line findings."

# Codex CLI
codex exec "Review /Users/ivanbayu/.gemini/tasks/c_327c7b75c46a5744/workspace/stage1-review-packet/STAGE1_REVIEW_PACKET.md and /Users/ivanbayu/.gemini/tasks/c_327c7b75c46a5744/workspace/stage1-review-packet/stage1.diff as an independent G6 reviewer. Check security/data/approval/logging/G6 parity for direct gem-app dispatch, quota-pool availability filtering, risk-proportional critic counts, Bash 3.2 compatibility, zero live calls in --preflight, and failure classification. Return APPROVE / REQUEST CHANGES / BLOCK with file:line findings."
```

## 3. Focused Review Criteria
1. **Security, Data Privacy, Approval, Logging & G6 Parity:** Confirm direct `gem-app` dispatch never bypasses sensitive-data checks, approval gates, audit logging, or G6 cross-family enforcement.
2. **Quota-Pool & Availability Filtering:** Confirm shared-pool blocks skip exhausted aliases before invoking CLIs, and confirm unverified pool entries (`claude`/`claude-opus`, `codex-med`, `gem-app-hydrogen`, `muse-app`) are documented for passive calibration rather than hard-breaking valid calls.
3. **Risk-Proportional Critic Counts:** Confirm `Critical >= 2` still enforces cross-family independence and never falls back to same-family self-review.
4. **Bash 3.2 & Offline Safety:** Confirm no Bash 4+ syntax (`declare -A`, `${var,,}`, `mapfile`) and zero live network/model calls during `--preflight` or offline test execution.
5. **Scope Containment:** Confirm only the 6 intended files were modified (`orca-kit-lib.sh`, `critique`, `orca-kit-doctor`, `SKILL.md`, `soul-template.md`, `test-stage1-efficiency.sh`) and `global/bin/delegate` remains untouched in `e6b3d77` (handled separately in `deferred-delegate-stage1.patch`).
