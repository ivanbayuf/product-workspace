## Top issues (max 7)

1. **The diff removes review safeguards while its subject is "parity".**
   - Evidence: SKILL.md §7 loses "Before asking for approval, save the change as .pipeline/pending/<run_id>.diff", the sha256-on-ship step, and "Every multi-step instruction … is saved to .pipeline/plans/<task>.md". The §8 review example drops `git diff > .pipeline/pending/<run>.diff && critique …`.
   - Why it matters: the pending diff was the audit record and the reviewable artifact. The AGENTS.md carve-out for `.pipeline/` outputs still names `plans/` and `pending/`, so that rule is now inconsistent with SKILL.md.
   - Fix: split this into its own task and keep the AGENTS.md exemptions in sync. Or keep the pending-diff record and drop only the hermes-specific wording.

2. **Dev architecture review is deleted from dev.md.**
   - Evidence: in dev.md Phase 5 (Review cascade), the diff drops "2. **Architecture review (optional):** structure and testability." and renumbers the steps.
   - Why it matters: this is the review step this critique is performing. Nothing in SKILL.md §3 Dev or in the new "Dev rules" replaces it.
   - Fix: restore it, or add an equivalent line to SKILL.md §3 Dev. I did not check whether §3 assigns an architecture reviewer.

3. **Rules are moved between files with no check that the move is lossless.**
   - Evidence: the per-role bullets are cut from `souls.json`, so for the Product, UX, UI and Dev bots only the "Every step runs through delegate…" bullet remains. The Product bot also loses the standalone "Stop at every gate for my approval" bullet.
   - Why it matters: these bots now get only partial orchestrator guidance. The new "#### Product rules / UX rules / UI rules / Dev rules" sections in SKILL.md carry only some of what was removed.
   - Fix: add a test that fails when a rule removed from the generated SOUL text has no home in SKILL.md. The new files must say who loads SKILL.md and when.

4. **soulgen.py has no test and is coupled to template wording.**
   - Evidence: `_extract_shared_blocks` now slices from `## Replies\n` instead of `## Language\n`. `template_text.index(...)` raises a bare `ValueError` if the heading is renamed again.
   - Why it matters: string-index slicing on headings is brittle. The diff includes no soulgen tests and no regenerated-SOUL check, so I can't tell whether the "## Language" content is still emitted.
   - Fix: add a golden-output test for soulgen on `souls.json` and the template. Fail with a message that names the missing heading.

5. **The Hermes and Orca split is flattened in the SOUL template and souls.json.**
   - Evidence: the `{{#hermes}}` and `{{#orca}}` conditional blocks in `soul-template.md` collapse into one platform-neutral line. `hermes-delegate` is removed everywhere, and hardcoded `/home/ubuntu/...` paths become `~/...`.
   - Why it matters: this is only safe if `delegate` really is the single entrypoint and `~` resolves correctly on the VPS. For example, the To-Do bot no longer uses `cd /home/ubuntu/product-workspace`.
   - Fix: say in the PR that `hermes-delegate` is retired. Run soulgen for both targets and show the paths resolve. Both are unknown from the diff.

6. **Deleting `indexes/tasks.yaml` has no reference check.**
   - Evidence: `deleted file mode`, with matching edits to AGENTS.md and handoffs.md. `pipelines.md` is also deleted, even though its own text says it "stays as a pointer so old links keep working".
   - Why it matters: any remaining link or script that mentions these files will break. The diff doesn't show a grep for leftover references.
   - Fix: run a repo-wide grep for `tasks.yaml` and `pipelines.md`, and attach the result to the task log.

7. **The `dev.md` edit and the diff's own metadata have gaps.**
   - Evidence: dev.md now says model assignment lives in "SKILL.md §3 (`global/config/models.env`)". The diff also deletes the dry-run "Known open issue" about `append-run` using setdefault, and the "Worker smoke test" section.
   - Why it matters: the open bug may still exist, so deleting the note hides a known defect. The smoke test was the only documented check that each alias works.
   - Fix: confirm the setdefault bug is fixed before removing its note. If the smoke test is moved elsewhere, say where.

## Keep (max 3)
- Single source of truth: the delegate and fallback rules are pointed at SKILL.md instead of being copied into each bot.
- The `soul-template.md` and `souls.json` cleanup removes duplicated per-bot text.
- The "Product rules / UX rules / UI rules / Dev rules" subsections in SKILL.md put role rules where §3 already defines the roles.

## Confidence
Medium. I read the whole diff, but only grepped the dev.md headings. I didn't run soulgen, check the resulting SOUL files, or grep for leftover references. Whether `hermes-delegate` is really retired is unknown.
