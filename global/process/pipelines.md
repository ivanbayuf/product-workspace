# Model Pipelines (Orca)

Canonical pipeline spec: `~/code/product-workspace/global/skills/multi-model-pipeline/SKILL.md` — follow it; do not re-derive it here.

The role docs (`prd.md`, `ux.md`, `ui.md`, `dev.md`) say **what** each step produces; SKILL.md §3 says **who** does it.

Mapping: DeepSeek = `ds-flash` · GLM = `glm-flash` · Luna = `codex` (Codex) / `luna-oc` (OpenCode) · Sonnet = `claude` · Opus = `claude-opus` · agy = `agy` · Agnes = `agnes` · Nemotron = `nemotron`.

Artifact per pipeline: Product → `PRD.md` · UX → `ux-synthesis.md` · UI → `tokens.json` + screens · Dev → code + `review.md`.

Per-runtime settings (swarm max workers, available aliases): `global/config/models.env`.
