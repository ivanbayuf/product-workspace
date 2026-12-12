# Task log: CLEANUP-002

## 2026-12-13 00:30 · dev · claude (Claude Code) · make conflicting pipeline rules agree
- Read: main `8561641`; SKILL.md, references/invoking-workers.md, references/path-b.md, soul-template.md, AGENTS.md, models.env, process/dev.md; delegate (controlled edits, `ROUND_LIMIT`); test_soulgen.py, test-stage2-pipeline.sh
- Did: Gemini rules now match the code: `gem-app` stays read-only for normal steps and may edit only through controlled edit proposals (`CONSUMER_EDIT_ENABLED=1`); never a plain `--edit` worker or ★ (SKILL.md 104, 112, 120, 143; invoking-workers.md; soul-template.md; AGENTS.md Default Muse; models.env comment). "Stop at every gate" in soul-template.md now names the G1 approvals and G10 stops and says the pre-flight is not a gate (matches G1 and the pre-flight line above it). The "up to 3 rounds" build/test and usability loops are marked as separate from `ROUND_LIMIT`=2 failed reviews per model. AGENTS.md after-merge step now also runs soulgen when `soul-template.md` changes.
- Found: no code changed. `delegate` still refuses `gem-app` on a plain `--edit` (test-stage2 cases 5e and 5f), so "Gemini can edit" means controlled edits until code changes. test_soulgen.py requires the phrase "Stop at every gate" in pipeline SOULs; kept.
- Verify: pytest 113 passed; shell tests 9 of 9 files pass (test-delegate-fallback 496/496 once the sandbox's git@ to https rewrite is removed); Node 69 of 70 locally, the sandbox test needs bubblewrap, which CI installs.
- Decided: left out until Ivan answers: whether `muse-app` belongs in rule 7's paid list, and whether the `hermes/work` and `muse/<topic>` branch rules can go.
- Next: Ivan reviews and merges. After merge on the Mac: `python3 global/scripts/soulgen.py --platform orca` then `--check`; Hermes regenerates after its pull.
- Status: in review

## 2026-12-13 00:20 · dev · claude (Claude Code) · Ivan's answers on Muse, Gemini, hermes/work
- Read: Ivan's answers (2026-12-12): Muse is not paid but its "improve" data setting is off and he accepts it; Gemini should be a full editor; he doesn't know whether Hermes uses hermes/work.
- Did: AGENTS.md rule 7 now records that `muse-app` is not paid and that Ivan accepted it on 2026-12-12 while Muse's "improve" setting stays off; the Muse route's own limits (Default Muse eligibility, `MUSE_NO_THIRD_PARTY_DATA=1`) still apply.
- Found: `gem-app` runs `gemini-app ask`, a chat call with no file access, so it cannot write files directly; the same Gemini 4 models already edit files directly as `agy`, `agy-med` and `agy-neon` (MODEL_META edit=1). Raw research to Muse is still blocked by the Default Muse eligibility rule and the no-third-party-data attestation.
- Decided: no Gemini code change until Ivan picks between the existing agy route and default-on controlled edits for gem-app; hermes/work and muse/<topic> rules unchanged until Ivan reports the VPS branch.
- Next: Ivan answers; then update this PR.
- Status: in review

## 2026-12-13 00:25 · dev · claude (Claude Code) · Gemini app edits on by default
- Read: Ivan's pick (2026-12-12): "2 make it lean", turn on Gemini app edits by default.
- Did: `delegate` now treats `CONSUMER_EDIT_ENABLED` as on by default for `gem-app` controlled edits only (`CONSUMER_EDIT_ENABLED=0` or `GEM_APP_OFF=1` turns them off); Muse still needs `CONSUMER_EDIT_ENABLED=1`. Rules, SOUL template, models.env comment and controlled-edit README updated to say so. New test-stage2 cases 5h, 5i, 5j.
- Found: each proposal still needs Ivan's approval (`--edit-patch` + `--edit-approve`), an independent review and a sandboxed Node test before it touches the checkout. The sandbox needs bubblewrap on Linux (Hermes VPS) and `sandbox-exec` on macOS (built in). Bot-account lock risk is unchanged.
- Verify: case 5h fails without the change (179/1) and passes with it (180/0).
- Hermes VPS (read only, from Ivan's `git worktree list`): a git-sync worktree is on `hermes/work`, so `hermes/work` and its rules stay.
- Next: Ivan reviews and merges PR 117.
- Status: in review
