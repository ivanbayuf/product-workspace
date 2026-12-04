Deliverable for `docs/dev/trace-pointer-summary.md`:

Summary: Added one pointer line to the top of `global/standards/app-AGENTS.md`, immediately after the existing "Process docs" and "Who does each step" pointer lines (line 6), so every app-repo agent sees the traceability rule alongside the other two pointers it already reads at session start. The new line points to the Source → Decision → Output chain defined in `global/standards/documentation.md` Writing rules item 5 ("Every phase doc … ends with a short chain: Source → Decision → Output"), which is the only place that chain is defined in the documentation standard; the "§5" reference resolves to that item 5, not a top-level section (the file has four `##` sections). No other file was touched and no phase doc was modified. Note: the task log `docs/logs/TRACE-002.md` was empty (header only) — no prior context entry existed to read. Note: the direct edit to `app-AGENTS.md` and this summary file were not applied by me because this step's governing instruction states the final answer itself is the deliverable and no files may be created or edited in this pass; the caller should apply the edit and save this text. Unknown: whether the caller has applied the edit — the top-8-lines excerpt below reflects the intended post-edit state, not a read-back of the file.

Pointer line to insert (after line 6 of `global/standards/app-AGENTS.md`):
Traceability (Source → Decision → Output): `product-workspace/global/standards/documentation.md` §5 (every phase doc ends with this chain).

Intended top 8 lines after the edit:
```
# Canonical App Agent Rules

Shared rules for every app repository (`~/code/<app>` on Mac, `~/apps/<app>` on Hermes VPS). Keep each app repo's `AGENTS.md` as a short pointer to this file.

Process docs (`product-workspace/global/process/` → `prd.md`, `ux.md`, `ui.md`, `dev.md`): worker inputs. Workers read the current phase's doc; orchestrators pass it with `--in` on full builds and don't need it to route or triage.
Who does each step: `product-workspace/global/skills/multi-model-pipeline/SKILL.md` §3 (models: §1) · Logging: `product-workspace/global/process/task-logs.md`
Traceability (Source → Decision → Output): `product-workspace/global/standards/documentation.md` §5 (every phase doc ends with this chain).
```
