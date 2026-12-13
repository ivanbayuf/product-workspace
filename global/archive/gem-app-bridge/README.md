# Archived: Luna x gem bridge

Retired 2026-12-13 (LUNAXGEM-008). Ivan: "it's not worth it".

This was a local OpenAI-compatible bridge (`luna-x-gem`, port 41937). It sent Orca and Hermes chats to Luna through Codex, with agy and Agnes as backups, and tried to bring Gem app in for planning. The benchmarks in `docs/logs/LUNAXGEM-007.md` showed that Gem added 9–30 s per work message for little or no gain in quality.

Orchestrators now use Codex Luna (high effort) directly: Orca bots use `"agent": "codex"`, and Hermes uses `provider: openai-codex`, `default: gpt-6-luna`. Nothing runs or installs this code anymore. It is kept for reference only.
