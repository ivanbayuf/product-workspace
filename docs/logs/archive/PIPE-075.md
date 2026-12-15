# Task log: PIPE-075

## 2026-12-08 00:30 · dev · claude-opus-5-5 · skills for every worker, one copy for Mac + VPS
- Read: Skills Manager library + agent folders (claude, codex, ~/.gemini/config/skills, ~/.gemini/skills read by agy), opencode.json (reads ~/.claude/skills), delegate/lib/doctor
- Did: vendored 37 worker skills (14 MB; all Claude-side library skills + frontend-design, hallmark, graphify; manage-skills left out) into global/skills-vendor/; new global/bin/skills-link (links them into each worker folder; links only, real folders reported, removed skills unlinked; --check); delegate --skill <name> (SKILL.md becomes an input for every worker, gem-app included; step inputs win); gem-app on UI/Dev also gets ponytail + graphify-out/GRAPH_REPORT.md; orca-kit-doctor warns on rtk/gemini-app-cli version pins and unlinked skills; SKILL.md skill defaults per step + graphify query-only; AGENTS.md merge step runs skills-link; maintenance.md update procedure.
- Found: tests: fallback 400/0 (new case 70), skills-link 14/0, paperwork, round-limit 33/0, repo-guard 53/0, newfile-guard, war-room all pass. No secrets or machine paths in the vendored skills; no CI picks up their test files.
- Decided: Ivan: skills stored in the repo (option a), same git pull for Mac and VPS; ponytail stays on every worker; Gemini CLI not used (agy reads ~/.gemini/skills, so it stays a target).
- Found (break check): graphify ships a different SKILL.md per platform (Codex: spawn_agent; Claude: Agent tool), so one vendored copy would mislead agy/Codex → removed from skills-vendor, installed per platform with `graphify install --platform <p>`, version pinned (PIN_GRAPHIFY, doctor checks). orca-kit-doctor called through ~/.local/bin could not find skills-link → resolves its own link now. ~/.claude/skills/graphify and ~/.codex/skills/graphify are real folders: skills-link leaves them alone. VPS: OpenCode deny-by-default may block ~/product-workspace (real path) → Hermes check first.
- Next: Ivan reviews PR; after merge: Mac skills-link (replaces Skills Manager links for these skills), Hermes message (pull, skills-link, hook into its update script, graphifyy).
- Status: in review

## 2026-12-08 01:10 · dev · claude-opus-5-5 · second break check
- Found: all 422 vendored files committed (none git-ignored, no case clashes, exec bit kept); hard-coded `.claude/skills/...` paths inside impeccable/ui-ux-pro-max predate this and still resolve through the links. Gap: a real folder blocking a link was reported but exit 0, so the doctor said "linked" while that worker kept its own copy. My first doctor fix used `\|` in sed, which macOS sed ignores.
- Did: skills-link exits 1 while a real folder blocks a link (doctor warns and lists it); doctor detail filter uses sed -E. Tests updated.
- Status: in review

## 2026-12-08 01:30 · dev · claude-opus-5-5 · third break check (callers)
- Found: `swarm` rejected `--skill` ("unknown option"), but SKILL.md defaults give UX #2 (a swarm step) skills → that step would have stopped. critique/review-round/war-room take no skill defaults: unaffected.
- Did: swarm passes `--skill` to every worker like `--in`; paperwork test case added (34/0).
- Status: in review

## 2026-12-08 02:00 · dev · claude-opus-5-5 · external review fixes
- Read: external review of PR #81 (6 findings); verified each against the code.
- Found: (1) swarm already fixed; critique takes no --skill but SKILL.md gave Dev #3 (a critique step) defaults; (2) gem-app size/16-file checks ran before --skill added files; (5) --skill hid the missing---in review warning, accepted ''/../ names, missing from usage; (6) skills-link run from a worktree would point every worker at a temporary folder. (3) Skills Manager undeploy and (4) VPS codexrun/OpenCode deny are rollout steps.
- Did: Dev #3 skill default dropped; --skill resolved before the gem-app checks (caller's own --in decides "has inputs"; skill bytes and file count included; >16 files skips gem-app; lib caps attachments at 16, caller files first); --skill name validated; review warning uses caller's --in; usage lists --skill; skills-link refuses a real run from a worktree (--check allowed); doctor prints the full skills-link path. Tests: fallback 407/0 (+7), skills-link 19/0 (+3).
- Next (rollout after merge): Mac: Skills Manager undeploy the 36 skills (claude_code, codex, gemini_cli, antigravity) → main checkout global/bin/skills-link → ln -s it into ~/.local/bin → graphify install --platform antigravity → doctor. VPS: check message first (delegate install, codexrun access to skills-vendor, opencode.jsonc external_directory, skills-link --check).
- Status: in review

## 2026-12-08 02:20 · dev · claude-opus-5-5 · merged + Mac rollout
- Did: PR #81 merged on Ivan's approval; Mac main pulled (7628e7b), no soulgen needed. Skills Manager: undeployed the 36 vendored skills from claude_code/codex/gemini_cli/antigravity (81 links). Main checkout skills-link: 144 links, 0 skipped. ~/.local/bin/skills-link linked. graphify install --platform antigravity (skill files only, ~/.gemini/config/skills/graphify).
- Found: orca-kit-doctor: skills linked ✓, gemini-app-cli 0.1.4 ✓, graphify 0.9.114 ✓, rtk 0.49.0 vs pin 1.2.1 (warn, expected).
- Next: VPS rollout after Hermes check output (delegate install, codexrun read access, opencode.jsonc, skills-link --check).
- Status: done

## 2026-12-08 03:00 · dev · claude-opus-5-5 · VPS rollout (run by Hermes)
- Did (Hermes, on Ivan's go): 21 old real skill folders moved to ~/skills-backup-20261208; skills-link 146 changes, 0 skipped; ~/.local/bin/skills-link; uv tool install graphifyy==0.9.114 + graphify install for claude/codex/antigravity; ~/.hermes/scripts/git-updates.sh runs skills-link after a successful product-workspace pull (committed in ~/.hermes, 030012a).
- Found: skills-link --check 0 changes; graphify 0.9.114, rtk 1.2.1, gemini-app 0.1.4. codexrun has its own /home/codexrun/.codex/skills and pipeline-codex sets no CODEX_HOME, so Codex (run as codexrun) does not see the linked skills yet (--skill inputs still work: codexrun can read skills-vendor).
- Next: link skills for codexrun too and refresh them in git-updates.sh.
- Status: in progress

## 2026-12-08 03:30 · dev · claude-opus-5-5 · Mac RTK 0.49.0 → 1.2.1
- Did: official v1.2.1 release (aarch64-apple-darwin, sha256 checked) replaced ~/.cargo/bin/rtk; old binary kept in ~/.rtk-backup-0.49.0/rtk (stats DB not backed up: name clash; 1.2.1 migrated it, history kept).
- Found: hook rewrites identical in both versions for every delegate-allowed command (git status/diff/branch, ls, grep, pytest forms; unittest and test-*.sh not rewritten); hook subcommands for claude/codex/opencode/antigravity unchanged. Tests: fallback 407/0 and all other suites pass; live claude --edit step ran `git status` through the hook and finished (16s). Doctor: all green (rtk 1.2.1 matches the VPS).
- Status: done

## 2026-12-08 04:00 · dev · claude-opus-5-5 · VPS codexrun links (run by Hermes)
- Did (Hermes): codexrun skills-link 33 links; git-updates.sh also refreshes codexrun links after a pull (~/.hermes 8385310); 3 old real folders (ponytail, ponytail-audit, ponytail-debt) moved to /home/codexrun/skills-backup-20261208; re-link 3 changes, 0 skipped.
- Found: VPS ubuntu and codexrun both 0 skipped; Mac and VPS match on skills, rtk 1.2.1, gemini-app-cli 0.1.4, graphify 0.9.114.
- Status: done
