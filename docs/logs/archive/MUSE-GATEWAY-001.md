# MUSE-GATEWAY-001

## 2026-12-09 22:09 · dev · codex · private Hermes gateway
- Did: Moved active Muse credential ownership to Hermes and routed Orca over verified SSH.
- Found: Live delegate responses passed on both hosts. Ten adapter checks passed on macOS and Ubuntu.
- Review: Gemini consumer identified owner and transport gaps. Revisions enforce VPS-only ownership, bounded complete responses and static errors. Regression tests cover the final JSON and owner fixes.
- Next: Await explicit merge approval.
- Status: in review

## 2026-12-09 22:12 · dev · codex · deployment and usage
- Did: Merged PR #103 at `c0c89a5`. Orca and Hermes use the merged launchers, with Hermes as the sole active credential owner.
- Next: Run personal, non-commercial read-only requests with the installed launcher.

```sh
MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal delegate muse-app \
  'Summarize the attached personal notes in five bullets.' \
  --in personal-notes.md --inline --out muse-summary.md \
  --task MUSE-PERSONAL-001 --timeout 90
```

Omit `--in personal-notes.md --inline` for a self-contained prompt. Orca connects to the configured Hermes SSH destination automatically. Run the same command directly on Hermes. Each call requires the two opt-in variables.

- Found: Installed delegate live smoke returned OK in 8s on Orca and 7s on Hermes. Both profiles resolved correctly on both hosts.
- Status: done
