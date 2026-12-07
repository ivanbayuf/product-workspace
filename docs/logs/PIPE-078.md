# Task log: PIPE-078

## 2026-12-08 · dev · claude-opus-5-5 · UX revision triage: edit vs revision
- Found: Heartbreak Define 2.2 "review based on 2.1 findings + discover" (halibut worktree, docs/logs/define-2-2-*-2026-12-07.md) was routed as `fix` → codex → luna-oc (standing override), one pass, with no critique and no research step, although it was triaged Big ★. Cause: SKILL.md sent every change to an existing Product/UX doc to `fix`, and only new UX work got a size.
- Did: SKILL.md §3 UX intro, UX rules and `fix` routing now split the two. An edit (reword, column, restructure, nothing new to find) stays `fix`. A revision (new findings or research, or conclusions change) re-enters UX #1 → #3 → #4 (+ #6 if Big) at a size proposed before "go".
- Decided: Ivan: "go" (2026-12-08).
- Status: in review

## 2026-12-08 · dev · claude-opus-5-5 · merged
- Did: PR #84 merged on Ivan's "merge"; Mac main pulled. No souls/app-AGENTS/skills-vendor change, so no soulgen or skills-link. Hermes pulls itself.
- Status: done
