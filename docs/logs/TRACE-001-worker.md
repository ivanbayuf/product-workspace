Files changed:
- `global/process/prd.md` — added `#### Traceability` subheading + 4 verbatim bullets at end of `### 22. Execution rules` (prd.md:288-292), before `### 23. Status tracker`.
- `docs/logs/TRACE-001.md` — logged the run under `## Runs` (required by AGENTS.md rule 4).

Verification:
- Pre-edit grep across `global/`: no `Traceability`, `Source → Decision → Output`, or `root page` anywhere — clean add.
- Post-edit: `git diff --stat -- global/process/prd.md` → `1 file changed, 6 insertions(+)` (add-only, nothing replaced).
- Quoted block from the file (exactly once):
  > `#### Traceability`
  > `- Each project's PRD and phase docs (Discover → Deliver) live in that project's own Notion space, linked from its root page. The root page is the single entry point, do not duplicate doc content in git or chat.`
  > `- Every phase doc ends with a short chain: Source → Decision → Output, naming the input doc, the decision made, and the artifact produced. One line each.`
  > `- If a project already has a PRD.md, flag it and do not delete or modify it. Report its path and ask Ivan what to do.`
  > `- When a phase doc is published, update the link on the project's Notion root page.`
- `Traceability` appears only in `global/process/prd.md`; `global/standards/app-AGENTS.md` clean. No `Notion:` line or URL added. No PRD.md found in the repo. Diff limited to the target file; unrelated working-tree changes untouched. No commit, no push.

Left open: none. Note: the subheading uses `####` to nest under the `###` section; the bullet text itself is verbatim as specified.
