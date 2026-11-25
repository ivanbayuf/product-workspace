# Task log: PIPE-004

## 2026-11-25 · orchestration (owner session) · claude · Draft SKILL.md fallback fixes
- Read: global/process/pipelines.md, global/skills/multi-model-pipeline/SKILL.md (v1.1.1), global/config/models.env, worker CLI paths. Full-pipeline + fallback audit, read-only.
- Found (3 issues): (1) UX step 5 fallback omits luna-oc and ends claude-opus on a non-★ step; (2) standing rule 4 contradicts opus-as-fallback on non-★ steps; (3) UI/Dev swarm fallbacks down-tier to free models, agnes ordering inconsistent. Issue 3 skipped per Ivan.
- Did: worktree ~/skill-fallback-wt, branch skill-fallback-drafts from main. Two-line edit to SKILL.md, both user-dictated verbatim:
  - UX step 5 fallback: `agy → claude-opus` → `luna-oc → agy → claude` (matches Product 2/4 and Dev 3 ordering).
  - Rule 4 reworded (Ivan's option A, chosen over removing 5 opus fallback cells): "claude-opus is never the primary on a non-★ step."
- Decided: reword over cell removal — minimal diff; opus stays reachable as fallback/user-typed option.
- Round 2 (Ivan): rule 4 reword reverted — SKILL.md restored to "claude-opus runs only on ★ steps."; line 74 fallback fix kept. Amended into the same commit.
- Next: Ivan reviews the diff and merges skill-fallback-drafts. Not merged, not pushed.
- Status: in_review
