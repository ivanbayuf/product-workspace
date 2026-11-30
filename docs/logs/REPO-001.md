# Task log: REPO-001

## 2026-11-30 · orchestration · hermes (deepseek-v4.1-flash) · Spec: per-profile repo binding + pre-work repo guard
- Read: AGENTS.md, global/templates/manifest.yaml, global/skills/multi-model-pipeline/SKILL.md, global/bin/{delegate,hermes-delegate}, ~/.hermes/config.yaml, ~/.hermes/relink-configs.sh, /home/ubuntu/apps/{heartbreak-recovery,voice-transcriber}
- Did:
  - Wrote `docs/dev/REPO-001-brief.md`: binding schema, `repo-guard` CLI contract with exit codes, three-part check (toplevel, origin, duplicate clone scan), first-session prompt, enforcement points, 16 acceptance tests, non-goals, rollout.
  - Recorded Ivan's two adjustments: no `local_path` in committed `manifest.yaml`; binding is per profile and per machine.
  - Found that all 8 Hermes profiles share one `config.yaml` inode, so a per-profile key there would leak to every bot and an atomic write would break the hardlink. Phase 1 stores the binding in `<profile-root>/project.yaml`; mirroring `terminal.cwd` into `config.yaml` is Phase 2 behind a separate approval.
- Decided (Ivan): missing binding blocks edits, git actions and Dev/UI work, allows Product framing with `status: pending`; first-session prompt fires when the profile has no binding.
- Next: Dev step 1, delegate `global/bin/repo-guard` + `global/bin/tests/test-repo-guard.sh`.
- Status: in progress

## 2026-11-30 · dev · dev-worker · Tests + code summary for repo-guard
- Read: AGENTS.md, docs/dev/REPO-001-brief.md, docs/logs/REPO-001.md, global/bin/repo-guard
- Did:
  - Wrote `global/bin/tests/test-repo-guard.sh` (bash, set -u, executable, mktemp fixtures, no network, stub gh on PATH). 22 cases: brief cases 1-16 plus v2 cases 17-22. Prints ok/not ok, summary line, non-zero on failure.
  - Ran `bash global/bin/tests/test-repo-guard.sh` against the current file: total=22 passed=22 failed=0, exit 0. No repo-guard edits.
  - Wrote `docs/dev/REPO-001-code-summary.md`: subcommands, exit codes, test matrix, real run numbers, known gaps.
- Observed: the file on disk at test time was 1348 lines and implemented schema_version 2 multi-project, not the 972-line v1 described in the delegation. Tested what was present.
- Known gaps: enforcement wiring (hermes-delegate hook, SKILL.md rule, bot lines) absent; exact first-session prompts absent; Phase 2 parked.
- Files: `global/bin/tests/test-repo-guard.sh`, `docs/dev/REPO-001-code-summary.md`, `docs/logs/REPO-001.md`
- Status: in progress

## 2026-11-30 09:09 · Dev · deepseek-v4.1-flash · REPO-001 Phase 1 implementation
- Read: docs/dev/REPO-001-brief.md (v2), docs/logs/REPO-001.md, global/process/task-logs.md, global/bin/hermes-delegate, global/bin/tests/test-delegate-fallback.sh
- Did: Wrote `global/bin/repo-guard` (schema_version 2 projects map, legacy v1 read-only, check/bind/unbind/show/status, exit codes 0/2/3/4/5/6/7/8) -> global/bin/repo-guard
- Did: Wrote `global/bin/tests/test-repo-guard.sh` with all 22 offline cases and stub gh -> global/bin/tests/test-repo-guard.sh
- Branch: main working tree, no commit or push per step instruction.
- Found: `bash global/bin/tests/test-repo-guard.sh`: 22 cases, 0 failed. `python3 -m py_compile global/bin/repo-guard`: ok.
- Decided: Replaced the existing untracked v1 `repo-guard` because it wrote schema_version 1 and had no v2 project resolution.
- Next: Developer worker reviews the two files; the brief's remaining Phase 1 enforcement hooks (hermes-delegate, SKILL.md, bot lines) are separate steps.
- Status: done

## 2026-11-30 09:11 · developer (delegated) · opencode-go/deepseek-v4.1-flash · Implement REPO-001 Phase 1 EXACTLY as specified in docs/dev/REPO-001-brief.md (v2, multi-project). Read the brief fully ...
- Read: docs/dev/REPO-001-brief.md
- Did: edited files; summary → docs/dev/REPO-001-code-summary.md (1542 bytes, 793s)
- Found: I'll start by reading the brief and task log.
- Decided: none
- Next: developer owner reviews docs/dev/REPO-001-code-summary.md and continues the pipeline
- Status: done

## 2026-11-30 09:12 · dev-worker · Test run and code summary for repo-guard
- Read: AGENTS.md, docs/dev/REPO-001-brief.md, docs/logs/REPO-001.md, global/bin/repo-guard, global/bin/tests/test-repo-guard.sh
- Did: ran `bash global/bin/tests/test-repo-guard.sh` against repo-guard md5 `3a031b6531cacea64164fdf5290416b6` (1345 lines): 22 cases, 0 failed, exit 0. `python3 -m py_compile global/bin/repo-guard` also exits 0.
- Did: rewrote `docs/dev/REPO-001-code-summary.md` into the requested format: subcommands, exit codes, 22-case test matrix, real run output, known gaps. The previous 1542-byte summary was a final-answer blurb without the matrix or gaps sections.
- Found: repo-guard and the test script were replaced by parallel delegations during this task. This step did not edit repo-guard.
- Known gaps: enforcement wiring (hermes-delegate hook, SKILL.md rule 10, bot lines) absent; exact first-session prompts absent; Phase 2 parked.
- Files: `docs/dev/REPO-001-code-summary.md`, `docs/logs/REPO-001.md`
- Status: done

## 2026-11-30 09:17 · reviewer (delegated) · antigravity (gemini-4-neon-high) · Read the review brief at the path given in --in and execute it exactly. Load global/bin/repo-guard, global/bin/tests/tes...
- Read: /home/ubuntu/.hermes/cache/scratch/repo-001-review-brief.md, global/bin/repo-guard, global/bin/tests/test-repo-guard.sh, docs/dev/REPO-001-brief.md
- Did: wrote → docs/dev/REPO-001-review.md (31466 bytes, 362s)
- Found: Verdict
- Decided: none
- Next: reviewer owner reviews docs/dev/REPO-001-review.md and continues the pipeline
- Status: done

## 2026-11-30 09:42 · developer (delegated) · opencode-go/glm-5.3-flash · Read /home/ubuntu/.hermes/cache/scratch/repo-001-fix1-brief.md (--in) and execute it exactly. Also read docs/dev/REPO-00...
- Read: /home/ubuntu/.hermes/cache/scratch/repo-001-fix1-brief.md, docs/dev/REPO-001-review.md, docs/dev/REPO-001-brief.md
- Did: edited files; summary → docs/dev/REPO-001-fix1-summary.md (7585 bytes, 1218s)
- Found: I've read all inputs. Now let me run the baseline test suite and verify the two 
- Decided: none
- Next: developer owner reviews docs/dev/REPO-001-fix1-summary.md and continues the pipeline
- Status: done

## 2026-11-30 09:53 · reviewer (delegated) · antigravity (gemini-4-neon-high) · Read the round 2 review brief at the --in path and execute it. Also read docs/dev/REPO-001-review.md (your round 1 revie...
- Read: /home/ubuntu/.hermes/cache/scratch/repo-001-review2-brief.md, global/bin/repo-guard, global/bin/tests/test-repo-guard.sh, docs/dev/REPO-001-review.md, docs/dev/REPO-001-fix1-summary.md
- Did: wrote → docs/dev/REPO-001-review2.md (17363 bytes, 381s)
- Found: Verdict
- Decided: none
- Next: reviewer owner reviews docs/dev/REPO-001-review2.md and continues the pipeline
- Status: done

## 2026-11-30 · dev fix round 2 (delegated) · opencode-go/glm-5.3-flash · Execute repo-001-fix2-brief.md exactly (F1-F4 from REPO-001-review2.md)
- Read: /home/ubuntu/.hermes/cache/scratch/repo-001-fix2-brief.md, docs/dev/REPO-001-review2.md, docs/logs/REPO-001.md, global/bin/repo-guard, global/bin/tests/test-repo-guard.sh
- Did:
  - F1: removed the bare "not found" from GH_NOT_FOUND_WORDS; kept "could not resolve to a repository", "http 404", added "repository not found", "not found: repository", so dial tcp / executable-not-found errors exit 6 -> global/bin/repo-guard
  - F2a/F2b: anchored the SCP userinfo regex on the last @ (`^(?:.+@)([^@:/]+):(.+)$`) in redact_url and strip_userinfo; strip_userinfo now strips only when the userinfo before the final @ contains a colon or the scheme is https, so `git@github.com:acme/app.git` is stored intact -> global/bin/repo-guard
  - F2c: do_check, available_entries, show (human + --json) and status now pass github_repo through redact_url before output, so pre-existing credentialed bindings cannot leak into stdout or JSON -> global/bin/repo-guard
  - F3: render_entry_block preserves unknown per-slug keys after the fixed ENTRY_FIELDS; split_yaml_comment enters quote mode only at index 0; yaml_format quotes "- ", "? ", ": " prefixes; parse_scalar keeps leading-zero values as strings ("0123" stays "0123") -> global/bin/repo-guard
  - F4: case 35 now binds $base/wd two levels above $base/wd/level/app and asserts exit 5 + "encloses git checkout"; case 36 now writes two slugs (123, other) with active: 123 and asserts exit 0 with `bound: 123`; added cases 37 (F1 hostnotfound gh stub mode, exit 6 not 7), 38 (F2a bind with @ inside password stores no token, check 0), 39 (F2b git@ kept in stored SCP URL, check 0), 40 (F2c hand-written credentialed github_repo leaks no token in check stdout or --json), 41 (F3a 4-space binding with extra notes: keep-me keeps the key after binding a second slug) -> global/bin/tests/test-repo-guard.sh
  - Claimed both files with tasklock (task REPO-001, owner dev-fix2-opencode-glm)
- Found: `bash global/bin/tests/test-repo-guard.sh`: 41 cases, 0 failed, exit 0. `python3 -m py_compile global/bin/repo-guard`: ok. Non-vacuity probes on scratch copies: case 35 fixture vs previous depth behaviour (max_depth=2) exits 3 "not a git checkout" (new case asserts 5); case 36 fixture without numeric active coercion exits 2 "ambiguous project" (new case asserts 0 with bound: 123).
- Decided: available_entries also redacts its repo label (feeds the `available: <slug> -> <repo>` lines in resolve errors and show) so no known print path emits a raw stored github_repo.
- Next: reviewer owner re-reviews the two files; merge blocked on user approval per AGENTS.md.
- Status: done

## 2026-11-30 10:11 · developer (delegated) · opencode-go/glm-5.3-flash · Read /home/ubuntu/.hermes/cache/scratch/repo-001-fix2-brief.md (--in) and execute it exactly. Read docs/dev/REPO-001-rev...
- Read: /home/ubuntu/.hermes/cache/scratch/repo-001-fix2-brief.md, docs/dev/REPO-001-review2.md
- Did: edited files; summary → docs/dev/REPO-001-fix2-summary.md (4260 bytes, 754s)
- Found: Now let me read the test script.
- Decided: none
- Next: developer owner reviews docs/dev/REPO-001-fix2-summary.md and continues the pipeline
- Status: done

## 2026-11-30 10:23 · developer (delegated) · opencode-go/deepseek-v4.1-flash · Read /home/ubuntu/.hermes/cache/scratch/repo-001-step2-brief.md (--in) and execute it exactly. It is the Step 2 enforcem...
- Read: /home/ubuntu/.hermes/cache/scratch/repo-001-step2-brief.md, docs/dev/REPO-001-brief.md, global/bin/delegate, global/bin/tests/test-delegate-fallback.sh
- Did: edited files; summary → docs/dev/REPO-001-step2-summary.md (3685 bytes, 377s)
- Found: I'll start by reading the required input files.
- Decided: none
- Next: developer owner reviews docs/dev/REPO-001-step2-summary.md and continues the pipeline
- Status: done

## 2026-11-30 · dev fix round 3 (delegated) · opencode-go/glm-5.3-flash · Execute repo-001-fix3-brief.md exactly (R1-R3)
- Read: /home/ubuntu/.hermes/cache/scratch/repo-001-fix3-brief.md, docs/logs/REPO-001.md, global/bin/repo-guard, global/bin/delegate, global/bin/tests/test-repo-guard.sh, global/bin/tests/test-delegate-fallback.sh
- Did:
  - R1: resolve_profile env tuple now HERMES_PROFILE, HERMES_PROFILE_NAME, HERMES_SESSION_PROFILE, then default -> global/bin/repo-guard
  - R1: delegate guard block resolves guard_profile from HERMES_SESSION_PROFILE after HERMES_PROFILE_NAME and before the HERMES_HOME basename inference -> global/bin/delegate
  - R2: cmd_bind pending and verified write paths start from the existing entry dict and overwrite ENTRY_FIELDS, so unknown per-slug keys survive a same-slug --force rebind; adding a new slug is unchanged -> global/bin/repo-guard
  - Tests: added run_env_u helper and case 42 (only HERMES_SESSION_PROFILE set resolves the session profile binding, exit 0), case 43 (2-space same-slug --force rebind keeps notes: keep-me), case 44 (4-space variant) -> global/bin/tests/test-repo-guard.sh
  - Tests: added run_gs helper and case 25 (G5: guard uses HERMES_SESSION_PROFILE with --profile and HERMES_PROFILE unset; failing check blocks with exit 3 and no model call) -> global/bin/tests/test-delegate-fallback.sh
  - Claimed all four files with tasklock (task REPO-001, owner dev-fix3-opencode-glm)
- Found: `bash global/bin/tests/test-repo-guard.sh`: 44 cases, 0 failed (was 41 cases, 0 failed). `bash global/bin/tests/test-delegate-fallback.sh`: checks passed 104, failed 0, ALL CASES PASS (was 99 checks / 24 cases). `bash -n global/bin/delegate`: clean. `python3 -m py_compile global/bin/repo-guard`: ok. Non-vacuity probes on scratch copies: reverting the R1 tuple makes the session-profile fixture exit 2 "no binding for profile 'default'"; reverting the R2 write path drops notes: keep-me from a same-slug --force rebind.
- Decided: pending write path also starts from the existing entry dict, per the brief's general rule for bind writing an entry for a slug that already exists.
- Next: reviewer owner re-reviews the four files; merge blocked on user approval per AGENTS.md.
- Status: done

## 2026-11-30 10:31 · developer (delegated) · opencode-go/glm-5.3-flash · Read /home/ubuntu/.hermes/cache/scratch/repo-001-fix3-brief.md (--in) and execute it exactly. Edit the four files it nam...
- Read: /home/ubuntu/.hermes/cache/scratch/repo-001-fix3-brief.md
- Did: edited files; summary → docs/dev/REPO-001-fix3-summary.md (2907 bytes, 429s)
- Found: Now I have full context. Let me check the baseline test state and ambient env va
- Decided: none
- Next: developer owner reviews docs/dev/REPO-001-fix3-summary.md and continues the pipeline
- Status: done

## 2026-11-30 10:52 · reviewer (delegated) · antigravity (gemini-4-neon-high) · Read /home/ubuntu/.hermes/cache/scratch/repo-001-final-review-brief.md (--in) and follow it exactly. Read-only: no edits...
- Read: /home/ubuntu/.hermes/cache/scratch/repo-001-final-review-brief.md
- Did: wrote → docs/dev/REPO-001-review3.md (9132 bytes, 320s)
- Found: 1. Blockers
- Decided: —
- Next: reviewer owner reviews docs/dev/REPO-001-review3.md and continues the pipeline
- Status: done

## 2026-11-30 11:11 · developer (delegated) · opencode-go/glm-5.3-flash · Read /home/ubuntu/.hermes/cache/scratch/repo-001-fix4-brief.md (--in) and execute it exactly. Edit the four files it nam...
- Read: /home/ubuntu/.hermes/cache/scratch/repo-001-fix4-brief.md
- Did: edited files; summary → docs/dev/REPO-001-fix4-summary.md (5878 bytes, 515s)
- Found: Now let me read the four files I'm allowed to edit.
- Decided: —
- Next: developer owner reviews docs/dev/REPO-001-fix4-summary.md and continues the pipeline
- Status: done

## 2026-11-30 12:05 · dev (Ivan's agent) · repo-001-repo-guard · policy change: no binding never blocks; missing git stops
- Read: global/bin/delegate, global/bin/repo-guard, global/bots/{dev,ui,product,ux}.md, global/skills/multi-model-pipeline/SKILL.md, docs/dev/REPO-001-brief.md
- Did: delegate exit 2 (nothing bound / pending / ambiguous) now stops with one sentence + exact bind command and exit 9 (no model, no file touched); read-only steps still bypass the guard; exit 3/4/5 stay hard fails. Docs updated in the four bots, SKILL rule 10 and the brief. Tests: G3 rewritten (exit 9), G9 (no binding + no repo continues), G10 (copy-paste bind command), G11 (ambiguous → --project hint).
- Found: 140 checks, 0 failed on test-delegate-fallback.sh; 48 cases, 0 failed on test-repo-guard.sh
- Decided: exit 9 is a new delegate-only code; repo-guard's contract is unchanged
- Next: Ivan reviews PR #17 and merges
- Status: done
