# PIPE-046 — plain Orca chat orchestrator SOUL in souls.json

Status: done — PR open, review pass (user said go; Medium tier, product-workspace routing). Final closing entry below.

## 2026-12-05 — pre-flight / triage

Restatement: add a generated `~/.config/opencode/AGENTS.md` "chat" SOUL for plain Orca chats so every opencode session on this Mac gets orchestrator rules at startup and stops editing files in place.

Triage: `[Workspace / medium (agy-med)] — multi-file: global/bots/souls.json, global/scripts/soulgen.py, global/scripts/test_soulgen.py; route: product-workspace routing (one edit worker + one read-only review).`

Worktree: `/private/tmp/pw-046`, branch `dev/pipe-046-chat-soul` off `main` (repo-guard skipped: Orca session).

Done when: PR open (not merged), review pass, this log written, report has PR link + rendered file's first 10 lines.

## 2026-12-05 — edit worker (agy-med) + review

Round 1: `agy-med` edited the three target files. Review `claude` (`docs/dev/critiques/2026-12-05-claude-8.md`) returned fail with one `[BLOCKING]` issue: headless `critique` prompts also load `~/.config/opencode/AGENTS.md` via `opencode run` and were not exempted, so they would be told they are orchestrators who must never review.

Round 2 (Standing Rule #12, same model, blocking only): `agy-med` kept the required first line verbatim and added a `second_line` exempting other headless pipeline/diagnostic prompts, with a test reading the real headers in `global/bin/delegate`, `global/bin/critique` and `global/bin/orca-kit-doctor`. First review attempt failed only on a missing finish marker (content was `VERDICT: pass`); rerun `claude` (`docs/dev/critiques/2026-12-05-claude-9.md`) returned `VERDICT: pass`, no new `[BLOCKING]` issues.

Verification (worker, confirmed by orchestrator): `9 passed in 0.22s`; soulgen write + `--check --out-dir /tmp/soulgen-final` exit 0 for all six entries including `chat`; bad-input case `--check --out-dir /tmp/soulgen-final-missing` exit 1 with `DRIFT` diffs including `chat`. Live `~/.config/opencode/AGENTS.md` was not written.

Follow-ups (Standing Rule #12) added to the shared to-do list: #34 (back up or merge hand-written config before the post-merge soulgen run), #35 (live smoke test of the exemption).

## 2026-12-05 16:39 · dev (delegated) · antigravity (gemini-4-hydrogen-medium) · Read /private/tmp/pipe-046-spec.md in full and follow it exactly as your worker spec for the PIPE-046 edit step. Reprodu...
- Read: /private/tmp/pipe-046-spec.md
- Did: edited files; summary → docs/dev/PIPE-046-edit.md (4578 bytes, 95s)
- Found: Files Changed
- Decided: —
- Next: dev owner reviews docs/dev/PIPE-046-edit.md and continues the pipeline
- Status: done
- Round: edit agy-med

## 2026-12-05 16:40 · dev critique · claude sonnet · critique
- Read: .pipeline/pending/PIPE-046.diff
- Did: critique → docs/dev/critiques/2026-12-05-claude-8.md (39s)
- Found: verdict: fail (0 blocking)
- Decided: —
- Next: dev owner revises using docs/dev/critiques/2026-12-05-*
- Status: done

## 2026-12-05 16:42 · dev (delegated) · antigravity (gemini-4-hydrogen-medium) · Read /private/tmp/pipe-046-round2.md in full and follow it exactly: fix ONLY the [BLOCKING] issue from the round-1 revie...
- Read: /private/tmp/pipe-046-round2.md
- Did: edited files; summary → docs/dev/PIPE-046-round2.md (5941 bytes, 86s)
- Found: Reproduction (before fix)
- Decided: —
- Next: dev owner reviews docs/dev/PIPE-046-round2.md and continues the pipeline
- Status: done
- Round: edit agy-med

## 2026-12-05 16:43 · dev critique · claude sonnet · critique
- Read: .pipeline/pending/PIPE-046.diff
- Did: critique failed after 30s
- Found: not a real critique (kept as docs/dev/critiques/2026-12-05-claude-9.md.partial)
- Decided: —
- Next: rerun with another critic
- Status: failed

## 2026-12-05 16:44 · dev critique · claude sonnet · critique
- Read: .pipeline/pending/PIPE-046.diff
- Did: critique → docs/dev/critiques/2026-12-05-claude-9.md (35s)
- Found: verdict: pass
- Decided: —
- Next: dev owner revises using docs/dev/critiques/2026-12-05-*
- Status: done

## 2026-12-05 — closing

Status: done.

- PR: https://github.com/ivanbayuf/product-workspace/pull/47 (base `main`, branch `dev/pipe-046-chat-soul`). Not merged.
- Commit: `fdd955c`.
- Review: `claude` round 2 verdict `pass` (round 1 blocking issue fixed). Two follow-ups filed as to-dos #34 and #35.
- Checks: 9 tests passed; soulgen write + check exit 0; bad-input case exit 1 with DRIFT.
- Live `~/.config/opencode/AGENTS.md` untouched; regenerate from `main` after merge.

## 2026-12-05 16:48 · dev (delegated) · antigravity (gemini-4-hydrogen-medium) · Read /private/tmp/pipe-046-addition.md in full and follow it exactly for the PIPE-046 addition step: add the User overri...
- Read: /private/tmp/pipe-046-addition.md
- Did: edited files; summary → docs/dev/PIPE-046-addition.md (6357 bytes, 70s)
- Found: Files Changed
- Decided: —
- Next: dev owner reviews docs/dev/PIPE-046-addition.md and continues the pipeline
- Status: done
- Round: edit agy-med

## 2026-12-05 16:49 · dev critique · claude sonnet · critique
- Read: .pipeline/pending/PIPE-046-addition.diff
- Did: critique → docs/dev/critiques/2026-12-05-claude-10.md (28s)
- Found: verdict: fail (0 blocking)
- Decided: —
- Next: dev owner revises using docs/dev/critiques/2026-12-05-*
- Status: done

## 2026-12-05 16:51 · dev (delegated) · antigravity (gemini-4-hydrogen-medium) · Read /private/tmp/pipe-046-addition-r2.md in full and follow it exactly: fix ONLY the two [BLOCKING] issues from the rou...
- Read: /private/tmp/pipe-046-addition-r2.md
- Did: edited files; summary → docs/dev/PIPE-046-addition-r2.md (3714 bytes, 63s)
- Found: Files Changed
- Decided: —
- Next: dev owner reviews docs/dev/PIPE-046-addition-r2.md and continues the pipeline
- Status: done
- Round: edit agy-med

## 2026-12-05 16:51 · dev critique · claude sonnet · critique
- Read: .pipeline/pending/PIPE-046-addition.diff
- Did: critique → docs/dev/critiques/2026-12-05-claude-11.md (36s)
- Found: verdict: fail (0 blocking)
- Decided: —
- Next: dev owner revises using docs/dev/critiques/2026-12-05-*
- Status: done

## 2026-12-05 16:53 · dev (delegated) · antigravity (gemini-4-hydrogen-high) · Read /private/tmp/pipe-046-addition-r3.md in full and follow it exactly: fix ONLY the remaining [BLOCKING] issue from th...
- Read: /private/tmp/pipe-046-addition-r3.md
- Did: edited files; summary → docs/dev/PIPE-046-addition-r3.md (3679 bytes, 79s)
- Found: Files Changed
- Decided: —
- Next: dev owner reviews docs/dev/PIPE-046-addition-r3.md and continues the pipeline
- Status: done
- Round: edit agy

## 2026-12-05 16:54 · dev critique · claude sonnet · critique
- Read: .pipeline/pending/PIPE-046-addition.diff
- Did: critique → docs/dev/critiques/2026-12-05-claude-12.md (17s)
- Found: verdict: pass
- Decided: —
- Next: dev owner revises using docs/dev/critiques/2026-12-05-*
- Status: done

## 2026-12-05 — addition: user override bullet (closing)

Status: done; same PR #47, not merged.

- Added the user-dictated `User override` bullet verbatim as a role bullet in the `orca` `chat` entry, covered by the rendered-file test.
- Review round 1 (`claude-10`) and round 2 (`claude-11`) each found a `[BLOCKING]` issue: the override did not lift the no-direct-edit bans outside the generated file, and "no go" could waive destructive-action approval. Round 2 also fixed the approval list. Two failed rounds on `agy-med` hit the round limit, so the step escalated one tier to `agy` (Standing Rule #12); `claude` review `claude-12` returned `VERDICT: pass`.
- Final wording names the superseded sources (this file, `SKILL.md` #9/#11 and §8, `app-AGENTS.md`, repo `AGENTS.md`) and keeps deleting data, uninstalling, restarting a gateway, pushing, releasing and merging behind Ivan OK. The bullet itself is unchanged.
- Checks: `rtk bypass python3 -m pytest global/scripts/test_soulgen.py -q` → 9 passed in 0.21s; soulgen write + `--check --out-dir /tmp/soulgen-final2` exit 0 for all six entries; `grep User override` confirms the bullet at line 11 of the rendered chat SOUL.
- Follow-up: to-do #36 (readability of the approval limit). Live `~/.config/opencode/AGENTS.md` still untouched.

## 2026-12-05 17:01 · dev (delegated) · antigravity (gemini-4-hydrogen-high) · Read /private/tmp/pipe-046-canon.md in full and follow it exactly for the PIPE-046 scope change: move the user override ...
- Read: /private/tmp/pipe-046-canon.md
- Did: edited files; summary → docs/dev/PIPE-046-canon.md (12826 bytes, 95s)
- Found: Files Changed
- Decided: —
- Next: dev owner reviews docs/dev/PIPE-046-canon.md and continues the pipeline
- Status: done
- Round: edit agy

## 2026-12-05 17:02 · dev critique · claude sonnet · critique
- Read: .pipeline/pending/PIPE-046-canon.diff
- Did: critique → docs/dev/critiques/2026-12-05-claude-13.md (25s)
- Found: verdict: fail (2 blocking)
- Decided: —
- Next: dev owner revises using docs/dev/critiques/2026-12-05-*
- Status: done

## 2026-12-05 17:04 · dev (delegated) · antigravity (gemini-4-hydrogen-high) · Read /private/tmp/pipe-046-canon-r2.md in full and follow it exactly: fix ONLY the two [BLOCKING] issues from the round-...
- Read: /private/tmp/pipe-046-canon-r2.md
- Did: edited files; summary → docs/dev/PIPE-046-canon-r2.md (5730 bytes, 89s)
- Found: Files Changed
- Decided: —
- Next: dev owner reviews docs/dev/PIPE-046-canon-r2.md and continues the pipeline
- Status: done
- Round: edit agy

## 2026-12-05 17:05 · dev critique · claude sonnet · critique
- Read: .pipeline/pending/PIPE-046-canon.diff
- Did: critique → docs/dev/critiques/2026-12-05-claude-14.md (26s)
- Found: verdict: pass
- Decided: —
- Next: dev owner revises using docs/dev/critiques/2026-12-05-*
- Status: done

## 2026-12-05 — scope change: override in the canonical scope line (closing)

Status: done; same PR #47, not merged.

- Moved the user override from the chat-only role bullet to the END of the canonical `Orchestrator scope:` line in `global/standards/app-AGENTS.md`, verbatim: "User override: if Ivan says ... merges still need his OK." Removed the chat-only bullet and its orphaned clarifying sentence from `orca` `chat`.
- Review round 1 (`claude-13`) found 2 `[BLOCKING]` issues: the shorter line did not lift the no-direct-edit/delegate rules, and "no go" could waive destructive-action approval. Round 2 kept the user sentence verbatim at the end of the canonical line and added one shared line to `soul-template.md` giving the override precedence and keeping deleting/uninstalling/restarting/pushing/releasing/merging behind Ivan OK. `claude` round 2 (`claude-14`) verdict `pass`; follow-ups filed as to-dos #37 and #38.
- Checks: 9 tests passed; `--platform orca` and `--platform hermes` write + `--check` on temp `--out-dir` targets exit 0; 12 of 14 rendered SOULs contain `User override` (all pipeline entries). The 2 exceptions are the non-pipeline To-Do SOULs (`orca/to-do`, `hermes/todo`), which do not carry the canonical scope line.
- Live `~/.orca/bots`, `~/.hermes` and `~/.config/opencode/AGENTS.md` were not written; regenerate from `main` after merge.

## 2026-12-05 17:15 · Claude Code · close
- PR #47 merged to main with user approval; soulgen orca wrote 5 role SOULs + ~/.config/opencode/AGENTS.md; check 6/6 OK.
- Status: done
