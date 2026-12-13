# OPENCODE-ARCHIVE-001 · Keep the OpenCode lineup as a note, remove the old code

## 2026-12-13 21:30 · Dev · claude-code · build
- Why: Ivan "archive them, it should not be in our current pipeline", then "i just want the pipeline data and fallbacks thats it" (he may switch to OpenCode later).
- Did: saved the OpenCode lineup (models, roles, tier chains, checkers, fallbacks, War Room and Notion writer) in global/skills/multi-model-pipeline/archive/opencode-lineup.md. Removed the legacy profile switch, the OpenCode runner code, its setup and doctor checks, the ds-flash new-file guard and the CHEAP_MODELS split. MODEL_PROFILE now only accepts subscriptions. An unknown model name now says "is not a known model" instead of printing the whole usage page.
- Kept: Orca's own chat app on OpenCode (souls, bridge notes, skills link, doctor's Notion check); pipeline_health still reads old model names in old logs.
- Tests: old model names swapped for current ones, every check kept except OpenCode-only ones. Full suite passes except three failures that also fail on main (SCP slug, cloud sandbox, two bridge restart tests).
- Status: done (merged on Ivan's "Yes" 2026-12-13, PR 146)
