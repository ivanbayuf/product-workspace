# Task log: PIPE-060

## 2026-12-06 12:17 · Claude Code (user: "undo the swarm, i need it") · Restore UX swarm for all sizes
- Did: UX #2 primary back to the pre-PIPE-059 setup for every size: ds-flash + luna-oc, third glm-flash (optional, max-workers). Removed the Small skip and the Big forced 3 workers. Kept from PIPE-059: each insight keeps its source ID + link, and the fallback agy-sonnet → agy-neon → claude.
- Checks: rule text only (`git diff` 1 line).
- Next: user reviews PR; on merge pull main.
- Status: ready for merge

## 2026-12-06 12:18 · Claude Code · close
- PR #62 merged to main with user approval; Mac main pulled (no soulgen needed).
- Status: done
