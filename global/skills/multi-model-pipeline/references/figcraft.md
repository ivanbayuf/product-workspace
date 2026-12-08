# FigCraft in the pipeline (PIPE-073)

Read only when a step needs a `.figcraft` file.

- **Reading (any role: Product, UX, UI, Dev):** the Orca orchestrator exports the page itself, no `delegate`:
  `figcraft-snapshot <file.figcraft> "<page>" docs/<role>/<topic>-<date>/`
  It writes one PNG per frame (one per screenshot on boards taller than 3000 px) and `content.json` (text layers + comments, each comment naming the PNG it is pinned on). Commit and push, so Hermes (which cannot reach the Mac file) reads the same files.
- Pass the files as `--in` to the step's usual §3 models. When the PNGs matter, use image-reading models only (`claude`, `agy*`); OpenCode flash models see `content.json` only.
- **Editing the `.figcraft` file:** `delegate claude --edit` only (only `claude` has the FigCraft MCP; plan mode blocks it).
- Never probe other aliases for FigCraft. This overrides the `figcraft-heartbreak-app` skill's MCP read path for pipeline reads (that skill is for direct Claude editing sessions).
- A snapshot is a copy: re-export after the design changes. About 30 MB per moodboard at the default 2x; `--scale 1` is about a quarter.
