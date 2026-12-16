# Pipeline execution identity & provenance (external Hermes VPS reference)

> **Scope:** Externally maintained integration notes for the Hermes VPS `role-pipeline` / `delegate_task` gateway implementation (not shipped in `product-workspace`; live status is managed on the Hermes VPS, and this file is not a model-routing source).

How run/stage/attempt identity reaches the database when a role-pipeline delegates work, and why the naive approaches fail.

## The topology that breaks naive approaches

`role-pipeline` runs `hermes -p <profile> chat -q "<prompt>"`. That CLI is a thin client of the long-lived `hermes-gateway.service` — the actual `delegate_task` executes INSIDE the gateway process, which was started earlier and never inherits the caller's environment or arguments. Consequences:

- Environment variables exported by role-pipeline (`HERMES_PIPELINE_RUN_ID`, `..._ROLE`, `..._PROFILE`) do NOT cross into the gateway. An `_env_pipeline_metadata` fallback that reads `os.environ` can never fire gateway-side — it looks correct and silently does nothing.
- The LLM will NOT reliably copy `pipeline_run_id`/`stage_id`/`attempt_id` from prompt prose into the `delegate_task` `metadata` argument. Do not make execution identity depend on it.

## Deterministic identity (the working design)

1. `role-pipeline` calls `write_pipeline_plan(run)` → `~/.hermes/pipeline-state/<run_id>/plan.json` (ordered attempt slots: stage_id, attempt_id, agent) plus a `cursor` file (starts at `0`).
2. Before dispatch, role-pipeline writes the run id to `~/.hermes/pipeline-state/active` and removes it in a `finally` block.
3. Gateway-side `_stamp_pipeline_identity(child)` reads plan+cursor, stamps `plan[n]`, advances the cursor. `_env_pipeline_metadata()` reads the active marker (with a ~6h mtime staleness guard) when the model omits `metadata`. Explicit task `metadata` always wins over the marker; no marker + no env = no-op (ordinary delegation intact).
4. The `delegate_task` task schema MUST expose a `metadata` object (`pipeline_run_id`/`role`/`profile`/`project`). If the schema lacks it the model literally cannot pass identity — check `DELEGATE_TASK_SCHEMA` first when rows are missing.

## SQLite evidence rules

- `pipeline_logger.py` exposes BOTH a `PipelineLogger` class AND module-level functions. The LIVE gateway path calls the module-level `log_agent_start` / `log_agent_completed` (from `delegate_tool.py`), not the class.
- A module-level `log_agent_completed` that writes only the `agent_attempts` row does NOT write `pipeline_events`. The module-level functions must insert their own `agent_start` / `agent_completed` / `agent_failed` events.
- Gate-blocked dispatch is recorded as an explicit FAILED attempt distinguished by `failure_reason='memory_pressure'` and `memory_gate_decision='blocked'`, plus an `agent_blocked` event. Never silently skip a blocked stage.
- Memory-evidence columns on `agent_attempts` (all nullable INTEGER): `mem_available_before_mb`, `mem_available_after_mb`, `rss_before_mb`, `rss_after_mb`, `family_rss_before_mb`, `family_rss_after_mb`, `memory_gate_decision`, `memory_gate_required_mb`, `memory_gate_available_mb`. Add with `ALTER TABLE ADD COLUMN` — never rebuild the table.

## Pitfalls

- Any edit under `~/.hermes/hermes-agent/tools/` or `scripts/pipeline_logger.py` needs a gateway restart: Python has no hot-reload. Restart with `systemctl --user restart hermes-gateway.service` from an EXTERNAL SSH shell — the in-process guard blocks it from inside a Hermes session.
- The global `active` marker can mis-attribute an ordinary `delegate_task` running concurrently with a pipeline (e.g. a Telegram message). The 6h guard bounds stale markers, not concurrency. Acceptable on a single-user VPS; scope by profile if multi-tenant.
- `pipeline_runs`/`pipeline_stages`/`agent_attempts`/`pipeline_events` are auto-created on first write by `_ensure_run_and_stage`, so a manual/harness test does not need to pre-insert parents.
- Testing: import the REAL `tools.delegate_tool` against a TEMP copy of the production DDL, redirect `pipeline_logger.DB_PATH` to the temp DB, monkeypatch `_pipeline_state_dir` and `_PIPELINE_ACTIVE_MARKER`. Live test: write a single-slot `plan.json` + cursor `0` + `active` marker, then `hermes -p <profile> chat -q "<one delegate_task, deliberately pass NO metadata>"` and verify run/stage/attempt rows plus events.
