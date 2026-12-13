## Issues

- [FOLLOW-UP] · `github_inline_limit=unlimited` disables `INLINE_MAX` for all `--in` files and all workers whenever any `--github-*` flag is active, rather than scoping the exemption to Muse or the GitHub snapshot itself · `global/bin/delegate`: `[ "$github_on" -eq 1 ] && github_inline_limit=unlimited` passed to `inline_files "$ins_nl" "$github_inline_limit"` (while `docs/logs/GH-CONTEXT-002.md` states the goal was to "let Muse inline the full selected GitHub snapshot" and `delegate` notes `gem-app` can attach files when `muse_inline_ok=0`) · Passing `--github-*` alongside a large local `--in` file or calling `gem-app` on a >90 KB PR diff forces multi-hundred-KB payloads directly into the prompt text instead of using `gem-app`'s file attachment path or preserving `INLINE_MAX` on local inputs · Gate `github_inline_limit=unlimited` on Muse targets (or subtract the GitHub snapshot's byte size from `_if_total` in `inline_files`) so non-Muse workers can still fall back to file attachment above `INLINE_MAX` and local `--in` files remain bounded.
- [FOLLOW-UP] · Removing the 50 KB cap with no configurable ceiling or pre-flight size warning assumes consumer bridges (`muse-app` / `gem-app`) degrade gracefully on multi-megabyte snapshots · `global/bin/github-context`: `sys.stdout.write("\n".join(parts))` and `docs/dev/GH-CONTEXT-001.md`: `Actual GitHub API and model-provider limits still apply.` · Because `muse-app` and `gem-app` rely on browser/UI transport rather than direct API calls, a large `--github-pr` patch or multi-file fetch can exceed browser clipboard/DOM or prompt limits and fail opaquely after assembling the full prompt in shell memory · Add an optional overrideable ceiling (e.g., `GITHUB_CONTEXT_MAX`, unset or high by default) or emit a stderr warning when the snapshot exceeds `INLINE_MAX` so oversized fetches fail or warn predictably.

## Keep (max 3)

- `inline_files` in `global/bin/orca-kit-lib.sh` defaults `$2` to `${INLINE_MAX:-90000}` and short-circuits `[ "$_if_limit" = unlimited ]` before the integer `-le` check, preserving full backward compatibility for existing 1-argument callers in POSIX shell.
- `global/bin/github-context` cleanly removes `MAX_BYTES` and the manual UTF-8 byte-boundary slicing loop without leaving dead code behind.
- `docs/dev/GH-CONTEXT-001.md` and `global/skills/multi-model-pipeline/references/invoking-workers.md` are updated consistently to distinguish host-imposed total-size truncation from upstream GitHub API and provider limits.

## Confidence

High confidence on the diff logic itself, though I could not inspect the test suite (to verify no existing test asserts `[GitHub context truncated at 50 KB.]`) or unshown sections of `global/bin/delegate` and `global/bin/github-context`.

VERDICT: pass
