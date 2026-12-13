# TWO-AT-ONCE-001: Gem app and Muse run 2 jobs at once

- 2026-12-13, Ivan: "yes increase the limit to two for both muse and gem app".
- One setting each in global/config/models.env: `GEM_APP_MAX` and `MUSE_MAX_CONCURRENT` (default 2, max 2;
  anything else counts as 1). Set either to 1 to go back. The environment can override both.
- Gem app: delegate and critique take the first free slot (`locks/gem-app`, then `locks/gem-app.2`). The orchestrator
  bridge keeps its own one-at-a-time queue, so the Mac can have up to 3 Gem jobs (2 pipeline + 1 chat).
- Muse: delegate takes `muse-app`, then `muse-app.2`. The adapter (on the machine that runs Muse, the Hermes VPS for
  the Mac) takes `muse-host.lock`, then `muse-host.2.lock`, and reads `MUSE_MAX_CONCURRENT` from its own checkout's
  models.env. Sign-ins are one at a time (`muse-connect.lock`): the client refreshes the token only while connecting,
  so the second job reads the refreshed token instead of a revoked one. The shared worker thread belongs to slot 1;
  a job in slot 2 always gets its own side chat.
- Swarm still runs Muse alone after its batch (unchanged).
- Tests: Stage 1 90/90, Stage 2 191/191, Muse 25/25, muse-phase3 4/4. test-delegate-fallback (1 check) and the
  bridge tests 24 and 31 fail the same way on main without this change.
- Mac check: `global/bin/two-at-once-check gem` (now) or `muse` (after the VPS pulls) runs 2 jobs at once for 3 rounds; each job must return its own
  secret word, so a mixed-up answer shows.
- What to watch: mixed-up answers, Gem app errors or slowdowns, Muse signing out. Any of these: set the matching
  setting to 1 (and sign Muse in again if it signed out).

## 2026-12-13 10:08 UTC: Mac check fix
- Ivan's first Gem run failed all 6 jobs: delegate refuses gem-app with no --in files. The check now writes the secret word to a small file and attaches it with --in (Muse inlines it the same way).
