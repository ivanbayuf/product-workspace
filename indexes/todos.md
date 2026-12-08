# Shared To-Do List

Managed by `global/scripts/todo.py` (auto-synced across Orca and Hermes).

## Open
- [ ] #39 Benchmark pipeline v2 vs v1 after 3-5 tasks (ask Claude Code) · due:2026-12-12 · added:2026-12-08 · via:orca

## Done
- [x] #38 [PIPE-046] follow-up: clarify that the user override does not lift bot scope or repo-binding limits, e.g. General bot's 'never edit code' (review claude-14) · added:2026-12-05 · via:orca · done:2026-12-06
- [x] #37 [PIPE-046] follow-up: consider adding the full approval list to the app-AGENTS.md scope line for agents that read it without a generated SOUL (review claude-14) · added:2026-12-05 · via:orca · done:2026-12-06
- [x] #36 [PIPE-046] follow-up: split the chat SOUL override sentence so the still-needs-OK list reads cleanly (review 2026-12-05-claude-12) · added:2026-12-05 · via:orca · done:2026-12-06
- [x] #35 [PIPE-046] follow-up: smoke-test the exemption live via delegate ds-flash, a ds-flash critique and orca-kit-doctor --live · added:2026-12-05 · via:orca · done:2026-12-06
- [x] #34 [PIPE-046] follow-up: after merge, back up or merge any hand-written ~/.config/opencode/AGENTS.md before soulgen overwrites it · added:2026-12-05 · via:orca · done:2026-12-06
- [x] #33 [DEV-029] follow-up: digest should treat 'Status: done (note…)' as done (PARITY-002 and PIPE-033 stayed listed). Friction batch. · added:2026-12-05 · via:cli · done:2026-12-06
- [x] #32 Pipeline health report every 3 days (send to Orca after #29 merges): new no-AI script that reads docs/logs across repos and reports speed (go→PR time by tier, slowest 3), accuracy (review blockers, extra rounds, failed tasks), efficiency (worker runs per task, failures by model + cause), and top 3 problems ranked by time lost. Hermes runs it every 3 days as a no_agent cron and sends it on Telegram; skip sending if fewer than 3 tasks ran. Ivan + Claude review and pick fixes. New tool → Dev Step 1→3. · added:2026-12-05 · via:cli · done:2026-12-05
- [x] #29 Digest shows only live tasks: logs push after each entry (like todo --sync); merge step writes Status: done; digest always pulls first; hide tasks with no log change in 7+ days (show 'N stale'). Send to Orca after faster-delegation PR. · added:2026-12-05 · via:cli · done:2026-12-05
- [x] #31 Triage in one place: move the product-workspace tier list from AGENTS.md into SKILL.md §8 (one pointer left), route workspace changes through §8 bug-fix stages (one worker run + one review), and add 'worker notes include file, line, change and check when known'. Follow-up of DEV-023. · added:2026-12-05 · via:cli · done:2026-12-05 · auto
- [x] #30 [DEV-023] follow-up: move the product-workspace tier list from AGENTS.md into SKILL.md §8 and leave one pointer, so triage lives in one place (own task, careful pass) · added:2026-12-05 · via:cli · done:2026-12-05 · auto
- [x] #28 [DEEPSEEK-002] review follow-up: check .scratch/ is ignored before suggesting a copy there · added:2026-12-05 · via:orca · done:2026-12-05 · auto
- [x] #27 [DEEPSEEK-002] review follow-up: give no copy suggestion for .env* inputs (would expose the secret) · added:2026-12-05 · via:orca · done:2026-12-05 · auto
- [x] #26 [DEEPSEEK-002] review follow-up: only skip in-repo --in folders when repo root is not $HOME or its ancestor · added:2026-12-05 · via:orca · done:2026-12-05 · auto
- [x] #24 [DEEPSEEK-002] review follow-up: keep the .partial hint when reporting permission rejection (append, do not replace) · added:2026-12-05 · via:orca · done:2026-12-05 · auto
- [x] #23 [DEEPSEEK-002] review follow-up: folder --in grants bash writes to siblings; refuse / and $HOME and document reachability · added:2026-12-05 · via:orca · done:2026-12-05 · auto
- [x] #21 [DEEPSEEK-002] critique should also allow --in-style reads for the file under review if outside the repo · added:2026-12-05 · via:orca · done:2026-12-05 · auto
- [x] #22 [DEEPSEEK-002] raise DELEGATE_TIMEOUT 300 → 600 for delegate and critique · added:2026-12-05 · via:orca · done:2026-12-05
- [x] #25 [DEEPSEEK-002] review follow-up: run one real read-only opencode step with --in on an outside-repo file after the <parent>/* change (success path unproven) · added:2026-12-05 · via:orca · done:2026-12-05
- [x] #20 [PIPE-042] batch Minor fixes into one delegate call · added:2026-12-05 · via:orca · done:2026-12-05 · auto
- [x] #18 [PIPE-042] souls.json pre-flight bullet should just point to Standing Rule [#11](https://github.com/ivanbayuf/product-workspace/issues/11) · added:2026-12-05 · via:orca · done:2026-12-05 · auto
- [x] #15 [PIPE-042] bug-fix-pipeline.md:15 restates only part of the gate — keep pointer, drop restated gate · added:2026-12-05 · via:orca · done:2026-12-05 · auto
- [x] #14 [PIPE-042] SKILL.md: posted note vs delegate worker note have two definitions (lines 211, 214) — clarify naming · added:2026-12-05 · via:orca · done:2026-12-05 · auto
- [x] #8 [RTK-PYTEST-001] Update comment at global/bin/orca-kit-lib.sh:274 to note rtk rewrites python3 -m pytest and pytest to rtk pytest · added:2026-12-04 · via:orca · done:2026-12-05
- [x] #13 [NOTION-002] Mark deeper nested children with a placeholder when rendering one level only · added:2026-12-05 · via:hermes · done:2026-12-05 · auto
- [x] #12 [NOTION-002] Add a fetch_page_ext test for toggles and decide whether include_children must suppress inline children · added:2026-12-05 · via:hermes · done:2026-12-05 · auto
- [x] #11 [NOTION-002] Remove or move the mid-loop append row-count guard in apply_notion to avoid half-applied plans · added:2026-12-05 · via:hermes · done:2026-12-05 · auto
- [x] #10 [NOTION-002] Apply the 1-100 table_row bound only to append mode; keep the >=1 check for edit mode · added:2026-12-05 · via:hermes · done:2026-12-05 · auto
- [x] #9 [NOTION-002] Validate Notion 1-100 table_row limit and reject read-only plain_text/href in FakeNotion · added:2026-12-05 · via:orca · done:2026-12-05 · auto
- [x] #7 [NOTION-002] Update preview label when non-in-place replace changes block type · added:2026-12-04 · via:orca · done:2026-12-05 · auto
- [x] #6 [NOTION-002] Smoke-test position:{type:start} and after on scratch Notion page (NV=2022-06-28) · added:2026-12-04 · via:orca · done:2026-12-05 · auto
- [x] #5 [NOTION-002] Render nested non-toggle children into committed markdown · added:2026-12-04 · via:orca · done:2026-12-05 · auto
- [x] #4 ROUNDLIMIT-001 follow-up: delegate fallback-skip note should print the model's real failed-round count, not ROUND_LIMIT · added:2026-12-04 · via:cli · done:2026-12-04 · auto
- [x] #3 ROUNDLIMIT-001 follow-up: test case 13 should also check the exit code when a round-limited fallback is skipped · added:2026-12-04 · via:cli · done:2026-12-04 · auto
- [x] #2 Create character animation in React · added:2026-11-29 · via:hermes · done:2026-11-30
- [x] #1 Verify Hermes VPS pulled `origin/main` (`ae58470`) and signed `agy` into Google AI Pro · added:2026-11-29 · via:orca · done:2026-11-29
