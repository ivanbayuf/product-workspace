# Hermes-only items

Not part of Orca/Hermes parity: these live in Hermes's own config on the VPS, not in `product-workspace` rules. Shared rules (same `SKILL.md`, same orchestrator model hy4-flash, codex quota override in `SKILL.md` §3) are not listed here.

## Open

- **OpenCode credits:** when OpenCode credits hit zero, steps fall through to the next paid hop. Decide whether to top up, or accept the fallthrough.
- **Cron monitors:** trim the Hermes cron monitors to the ones still needed. Review `~/.hermes/cron/` on the VPS first; trimming changes monitoring coverage.
- **VPS checkout:** 177 uncommitted files in `/home/ubuntu/product-workspace` (153 are graphify cache). Sort the other 24 into keep, commit or delete before removing anything; no blanket `git clean`. This retires the old "preserve the uncommitted files" rule.
- **`~/code` layout:** PARITY-001 moved bot paths to `~/code/<project>`. The VPS needs that layout before the new SOULs are deployed there.
