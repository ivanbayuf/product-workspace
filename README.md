# product-workspace

Shared, Git-centered workspace for Ivan's multi-model product pipeline (Product → UX → UI → Dev), run by Orca bots and Hermes workers, with independent Muse and Claude Code contributions.

- **Rules, layout and branches:** [AGENTS.md](AGENTS.md) (the single source; this README doesn't repeat it).
- **Pipeline spec:** [SKILL.md](global/skills/multi-model-pipeline/SKILL.md).
- **App rules:** [app-AGENTS.md](global/standards/app-AGENTS.md). Apps live in their own repos (`~/code/<app>`).
- **Tests:** run automatically on every pull request to `main` (`.github/workflows/tests.yml`).
