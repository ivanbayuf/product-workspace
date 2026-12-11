# `gem-app` Orchestrator Host Controller (Orca + Hermes)

Cross-platform host-owned controller (macOS **Orca** and Ubuntu Linux **Hermes**) allowing `gem-app` to act as an orchestrator that **proposes** structured actions while the **host** owns tools, context loading, approvals, policy checks, and worker execution via trusted host `delegate`.

## Host Profiles (Strictly Platform-Bound)

| Host | Platform | Private State Dir (`0700` / `0600`) | Default Audit Log | Sender Identity Env | Trusted Host `delegate` Search Order |
|---|---|---|---|---|---|
| **Orca** | macOS (`darwin`) | `~/Library/Application Support/gem-app-controller` | `~/Library/Logs/gem-app-controller/audit.jsonl` | `ORCA_AUTHENTICATED_SENDER` | `ORCA_DELEGATE_BIN`, `~/.orca/bin/delegate` |
| **Hermes** | Ubuntu/Linux (`linux`) | `${XDG_STATE_HOME:-~/.local/state}/gem-app-controller` | `${XDG_STATE_HOME:-~/.local/state}/gem-app-controller/audit.jsonl` | `HERMES_AUTHENTICATED_SENDER` | `HERMES_DELEGATE_BIN`, `~/.hermes/bin/delegate`, `~/.local/bin/delegate` |

Host selection is strictly bound to the OS platform (`darwin` -> Orca, `linux` -> Hermes). `--host`, `--sender`, `--delegate-bin`, workspace-local `delegate` binaries, and cross-platform `GEM_CONTROLLER_HOST` overrides are rejected. Execution modes (`read_only_pilot`, `guarded_write`) fail closed unless `ORCA_AUTHORIZED_WORKSPACES` / `HERMES_AUTHORIZED_WORKSPACES` explicitly authorizes the canonical worktree.

## Rollout Mapping (Phases 1–6)

1. **Phase 1 — Private Account Verification (`bin/verify-gem-account.mjs`)**
   Stores only a salted SHA-256 fingerprint via symlink-safe atomic `0600` writes and `O_NOFOLLOW` FD-verified reads inside a `0700` `stateDir`. Account identifiers are never saved or printed to chat (`sanitizeForChat`).

2. **Phase 2 — Small Action Format (`src/action-schema.mjs`)**
   Allows only `ask_user`, `delegate_worker`, and `final_answer` with named workers (`codex`, `claude`, `claude-opus`, `agy`, `agy-med`, `agy-neon`, `agy-sonnet`, `agy-opus`, `gem-app`, `muse-app`). Rejects shell commands, unknown keys, path traversal, and approval-tampering fields.

3. **Phase 3 — Thin Host Controller (`src/controller.mjs`, `src/context-loader.mjs`, `bin/gem-controller`)**
   Enforces full symlink-free parent + file containment with `O_NOFOLLOW` FD reads, requires materialized `0600` context snapshots for `delegate` (never passing raw workspace paths), validates host `delegate` executable ownership/permissions, and passes only a minimal allowlisted environment with sanitized `PATH`.

4. **Phase 4 — Plan-Only Mode (Default)**
   ```bash
   ./bin/gem-controller \
     --mode plan_only \
     --workspace /path/to/repo \
     --context README.md \
     --prompt "Inspect README.md and propose the next read-only step."
   ```

5. **Phase 5 — Guarded Execution (`read_only_pilot` → `guarded_write`)**
   - Hard-blocked until the platform-bound authenticated sender env and explicit `ORCA_AUTHORIZED_WORKSPACES` / `HERMES_AUTHORIZED_WORKSPACES` allowlist authorize the worktree.
   - Approvals require `GEM_CONTROLLER_HMAC_KEY` (>=16 chars, HMAC-SHA256 verified with `timingSafeEqual`), bind `host`, canonical `workspaceRoot`, `taskId`, `sessionId`, content-hashed `operationDigest` (mandatory for writes), and locked single-use consumption (`stateDir/used-approvals.lock` + `used-approvals.json`, strictly `maxUses=1` for writes).
   - Approval expiry and live git state (`HEAD` + clean worktree for writes) are verified immediately at dispatch time. Timed-out child process groups (`detached: true`) are terminated (`SIGTERM` -> `SIGKILL`) and awaited until `close`; write actions are **never** retried (`WRITE_FAILED_NO_RETRY`).
   - `guarded_write` is hard-disabled by default (`WRITE_MODE_DISABLED`) until `GEM_ORCHESTRATOR_ALLOW_WRITE=1` is set and a host-signed `--g6-review-file` (`claude` or `gpt`, `APPROVE`, bound to `reviewerId`, `taskId`, and exact committed clean `HEAD`) plus exact content-hashed `operationDigest` are verified.

6. **Phase 6 — Limits & Muse Restrictions (`src/worker-policy.mjs`)**
   Enforces `maxSteps` (3), `maxDurationMs` (120s), `maxRetries` (1 for read-only, 0 for write), stops on malformed plans / missing or expired approval / low-confidence or empty results, and enforces Muse's personal-use, no-third-party-data, and non-sensitive restrictions on both hosts.

## Offline Verification
```bash
npm test
```
