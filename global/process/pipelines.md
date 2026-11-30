# Model Pipelines (Orca)

Canonical pipeline spec: `~/code/product-workspace/global/skills/multi-model-pipeline/SKILL.md` — follow it; do not re-derive it here.

The role docs (`prd.md`, `ux.md`, `ui.md`, `dev.md`) say **what** each step produces; SKILL.md §3 says **who** does it.

Mapping: DeepSeek = `ds-flash` · GLM = `glm-flash` · Luna = `codex` (Codex) / `luna-oc` (OpenCode) · Antigravity Claude = `agy-sonnet` (`claude-sonnet-5-5-medium`) / `agy-opus` (`claude-opus-5-5-medium`) · Sonnet = `claude` (Normal) · Opus = `claude-opus` (Normal) · Hydrogen = `agy` (`gemini-4-hydrogen-high`) / `agy-med` (`gemini-4-hydrogen-medium`) · Neon = `agy-neon` (`gemini-4-neon-high`) · Carbon = `agy-carbon` (`gemini-4-carbon-high`) · Agnes = `agnes` · Nemotron = `nemotron`.

Artifact per pipeline: Product → `PRD.md` · UX → `ux-synthesis.md` · UI → `tokens.json` + screens · Dev → code + `review.md`.

Per-runtime settings (swarm max workers, available aliases): `global/config/models.env`.
