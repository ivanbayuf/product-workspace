# Task log: MUSE-AUTO-001

## 2026-12-13 03:00 · dev · claude (Claude Code) · Muse runs by itself in personal projects
- Read: main `b8fe2cf`; global/bin/delegate (Muse guard), global/bin/swarm (sw_eligible), global/bin/orca-kit-lib.sh, global/bin/war-room-round, global/config/models.env, AGENTS.md (Default Muse planning), global/ai-connect/muse/README.md (Meta Gadget SDK terms: personal, non-commercial use only).
- Did: Ivan asked (2026-12-13) for Muse to run without asking. Meta's token terms only allow personal, non-commercial use, so it can't be automatic everywhere. Ivan named his personal, not-for-sale projects and left the whiteboard practice app out (he plans to sell it).
  - models.env: `MUSE_PERSONAL_REPOS="portfolio-rebuild dad-joke-battle meeting-transcriber heartbreak-recovery"`.
  - orca-kit-lib.sh: `muse_personal_optin` sets `MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1` when the repo's origin name is on the list. An explicit `MUSE_APP_ENABLED` (even 0) and `MUSE_SENSITIVE_DATA=1` always win.
  - delegate and swarm call it before their Muse checks, so in those repos Muse is in the default swarm and `delegate muse-app` needs no prefix.
  - AGENTS.md: per-call opt-in note now names the automatic repos and War Room; only Ivan adds repos to the list.
- Found: test-stage2 188 passed (8 new, section 13); all global/bin tests and 91 pytest pass. Manual delegate run with the stub: refused with no origin and with a whiteboard origin, ran in a heartbreak-recovery repo.
- Decided: IELTS left out for now: no IELTS repo found on GitHub from this session; add its repo name when it exists.
- Next: Ivan reviews the PR and says merge.
- Status: in review
