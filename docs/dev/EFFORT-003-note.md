Fix task EFFORT-003. Single file: /home/ubuntu/.hermes/plugins/hy4-effort/__init__.py

Goal: remove the value "high" completely from this plugin. After the fix the plugin must
emit only "none" or "medium". No clamp-up, no rejection fallback, no high in any code path,
docstring, comment, log line, or self-check.

Required edits:
1. Module docstring: delete the llm_execution / api_request_error description (currently lines 12-15) and all "high", "clamp", "rejection", "retry" wording (currently lines 27-31). Describe only: llm_request is request middleware; routing is 2-state (none / medium); explicit [effort:none] / [effort:medium] in the latest user message wins; none only for a bare short ack with zero tool and zero file signals; medium otherwise.
2. _on_llm_request() (currently lines 218-234): delete the clamp-up branch (lines 227-228) so decide_effort() output goes straight into apply_effort(). Keep the model check, request dict check, logger.debug and the returned middleware dict.
3. Delete _CLAMPED_TURNS (lines 237-241), _on_api_request_error() (lines 244-258), and _clamp_key() (lines 261-262) entirely.
4. register() (currently lines 265-273): delete ctx.register_hook("api_request_error", _on_api_request_error) and update the docstring so it says only llm_request middleware is registered.
5. decide_effort() docstring (currently lines 161-172): "Returns one of none or medium" instead of "none, medium, high". Remove the "never auto-escalates to high" wording or replace with "never emits high". The logic itself stays byte-for-byte the same.
6. self_check(): keep every existing case. Keep the [effort:LOW] and [effort:HIGH] cases; they now prove those markers are not overrides and fall through to medium. Rewrite the explanatory comment (currently lines 307-310) so it says high is not emitted anywhere. Add assertions that decide_effort never returns "high" on the tested cases and that the module no longer defines _on_api_request_error, _CLAMPED_TURNS or _clamp_key.

Keep unchanged (do not restructure):
- EFFORT_MARKER_RE = r"\[effort:(none|medium)\]" (case-insensitive, last occurrence wins).
- apply_effort(): reasoning_effort top-level kwarg and the extra_body["reasoning"] mirror ONLY when the caller already has a "reasoning" key in extra_body.
- decide_effort() logic, _is_hy4_flash(), all message/turn helper functions, ACK_RE, ACK_MAX_CHARS, TOOL_TEXT_MARKERS, FILE_MARKERS, and register's ctx.register_middleware("llm_request", _on_llm_request).

Reproduce first. Before editing, run and paste:
  python3 /home/ubuntu/.hermes/plugins/hy4-effort/__init__.py
  grep -n -i "high" /home/ubuntu/.hermes/plugins/hy4-effort/__init__.py
After the edit, rerun both and paste: the self-check output (exit 0) and the grep output, which MUST be empty (grep exit 1). Then run:
  hermes plugins validate /home/ubuntu/.hermes/plugins/hy4-effort
and paste the full output plus exit code.

Do NOT run reload-plugins or touch the gateway; the orchestrator does that after your report.
Do NOT edit any other file. Write your summary with the diff, both before/after self-check outputs,
both grep outputs, and the validate output plus exit code to:
/home/ubuntu/product-workspace/docs/dev/EFFORT-003-summary.md

Done when: the file is edited, no "high" text remains in it (case-insensitive grep empty), the new
self-check exits 0, validation exits 0, and the summary file contains the pasted evidence.
