Fix task EFFORT-002. Single file: /home/ubuntu/.hermes/plugins/hy4-effort/__init__.py

Goal: restrict the explicit [effort:...] override to [effort:none|medium] only. Remove low and high from overrides and from the regex choices. Keep the api_request_error rejection clamp-up-to-high fallback. Everything else stays as it is.

Required edits:
1. EFFORT_MARKER_RE: change to r"\[effort:(none|medium)\]" (case-insensitive, last occurrence in the latest user message still wins).
2. Module docstring (currently lines 17-30) and the comment above EFFORT_MARKER_RE (lines 42-43): describe only none/medium as explicit overrides. Keep the sentence that high is emitted only by the api_request_error clamp-up, and keep the reasoning_effort / extra_body notes.
3. decide_effort() docstring: reflect the two valid override values. Logic stays: override wins; none only for the 1..40-char bare-ack regex with turn_tool_count == 0 and turn_file_count == 0; medium otherwise; never auto-escalate to high.
4. self_check(): drop the "[effort:HIGH]" -> high case. Add cases proving [effort:LOW] and [effort:HIGH] are NOT overrides (on a short normal message they must fall through to the default decision, i.e. medium). Keep existing checks: ack -> none, normal -> medium, multi_source_tool_output -> medium, 3000-char message with [effort:none] -> none. Add a [effort:medium] override case -> medium. Update the explanatory comment that currently says high comes from the explicit [effort:high] marker: high now comes only from the api_request_error clamp-up, which decide_effort does not perform.

Keep unchanged (do not restructure, do not remove):
- apply_effort(): reasoning_effort top-level kwarg, and the extra_body["reasoning"] mirror ONLY when the caller already has a "reasoning" key in extra_body.
- _on_api_request_error(), _CLAMPED_TURNS, _clamp_key(), and the clamp-up branch in _on_llm_request(). This is the rejection fallback; keep it working. You may adjust only its docstring wording if it mentions "medium or low" now that low is not emitted.
- register(), _is_hy4_flash(), all message/turn helper functions, ACK_RE, ACK_MAX_CHARS, marker tuples.

Reproduce first. Run the inline self-check on the current file before editing and paste its output (it still accepts [effort:HIGH] -> high). After the edit, rerun the same self-check and paste the new output showing [effort:LOW] and [effort:HIGH] falling through to medium. Then run:
  hermes plugins validate /home/ubuntu/.hermes/plugins/hy4-effort
and paste the full output plus exit code.

Do NOT run reload-plugins or touch the gateway; the orchestrator does that after your report. Write your summary with the diff, both self-check outputs, and the validate output to:
/home/ubuntu/product-workspace/docs/dev/EFFORT-002-summary.md

Done when: the file is edited, the new self-check passes, validation exits 0, and the summary file contains the pasted evidence.
