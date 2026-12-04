Reproduced. Output above: `multi_source_tool_output: high` — the auto-escalation to remove. Now rewriting the file.
Both pass. Logging the step per the task-log rule.
**Summary**

- `/home/ubuntu/.hermes/plugins/hy4-effort/__init__.py` — rewrote `decide_effort()` to the 2-state default: `[effort:...]` marker in the latest user message wins (case-insensitive, last occurrence), `none` only for a 1..40-char bare-ack regex match with `turn_tool_count == 0` and `turn_file_count == 0` (new integer counters), `medium` otherwise; removed all HIGH_CHARS / HIGH_SOURCES / DEEP_WORDS / CODE_MARKERS auto-high paths. Preserved `apply_effort` (incl. extra_body gating and `pop("reasoning_config")`), the api_request_error clamp-up machinery, `register()`, the hy4-flash check, and message-flattening helpers. Updated the module docstring and `self_check()` (multi-source tool output now asserts medium; added `[effort:HIGH]` override, `[effort:none]` override on a 3000-char message, bare-ack none).
- `/home/ubuntu/product-workspace/docs/logs/EFFORT-001.md` — appended the edit-step log entry.

**Verification**
- Before: `python3 .../__init__.py` → `ack: none / normal: medium / multi_source_tool_output: high` (symptom reproduced).
- After: `ack: none / normal: medium / multi_source_tool_output: medium / long_message_effort_none_override: none / effort_high_override: high`.
- `hermes plugins validate /home/ubuntu/.hermes/plugins/hy4-effort` → validation passed (manifest, loadable, register probe, hooks/middleware match, security scan).

**Left open**: orchestrator must run the `reload-plugins` verb on `~/.hermes/gateway.sock` to load the change live; no live-endpoint behavior tested (offline self-check only).

===END===
