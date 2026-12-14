# Pipeline governance audit (pipeline-audit-001)

Scope: `global/skills/multi-model-pipeline/SKILL.md` (v2.0.0), `AGENTS.md` and `global/standards/workflow.md`, as pasted. The step said not to re-open the files, so line numbers are unknown. Every reference below names the file and section, guardrail or rule number, plus a quoted fragment. The `references/*.md`, `process/*.md`, `models.env` and `repo-guard`/`delegate` code were not provided, so I can't confirm any "enforced by" claim that depends on them.

## Summary

The overall design is clear: fixed guardrails, principles, then judgment. Its weak points are these:
- Several rules in the three files contradict each other.
- Some gates rest on "you" with no code check.
- The ★ and size routing can skip the strongest safeguards on small but dangerous work.

## P1: Contradictions and gaps that can cause real harm

1. **Muse and Gem edits: auto-apply vs "Ivan approves" and read-only.**
   - SKILL §4 says "Writing code with known files: `delegate muse-app … --edit --edit-files … --edit-test … --edit-auto`". It also says `--edit-auto` applies "without Ivan's approval" (§4, Lesson 3).
   - AGENTS "Default Muse planning" says to use Muse in "read-only mode with executable tools disabled". It also says `gem-app` is for "controlled edit proposals Ivan approves".
   - So three statements disagree: Muse may edit, Muse is read-only, and Gem edits need approval or don't.
   - Muse is also the one non-paid model (AGENTS Rule 6). The skill makes it the first writer of code and applies the edits automatically.
   - Fix: pick one. Either Muse is read-only everywhere and `--edit-auto` is Gem-only, or AGENTS gets the same exception wording as SKILL.

2. **Muse is on by default in every repo except one.**
   - AGENTS says the personal opt-in is "automatic" in "every repo except those matching `MUSE_NOT_PERSONAL`". That list currently holds only the whiteboard app.
   - Any other commercial, client or third-party repo sends text to a non-paid, non-private model unless Ivan has listed it.
   - The "eligibility" test (personal, non-commercial, minimum text) is a judgment call by the orchestrator, not code.
   - Recommendation: default to off and list the personal repos. Failing that, have `delegate` require a per-repo attestation.

3. **Raw research can reach Muse.**
   - G2 is "Enforced by `delegate` (menu only), you". `delegate` can't see whether inputs contain interviews.
   - Muse is second in the UX step tier (SKILL §4). It is also a default `swarm` worker (`SWARM_PREFERENCE`: gem-app, muse-app, codex).
   - The default UX skill is `user-research research-synthesis`. The playbook says to "extract insights per source", and that step reads interviews.
   - Nothing stops UX synthesis or a swarm over raw interviews from routing to Muse. G2 only says to run desk research and interview synthesis as separate steps.
   - Recommendation: add an explicit `--raw-research` flag, or a path marker, that makes `delegate` drop `muse-app` (and `--web`). Today this relies on memory.

4. **Rule 5 contradicts Rule 6 in AGENTS.**
   - Rule 5: "Never put … personal data in files, logs, or prompts."
   - Rule 6 allows "interviews, participant details" in prompts to paid models, including `gem-app`, where the Gemini history and training setting stay on.
   - Either participant details are allowed or they aren't. The text needs an explicit carve-out, such as "pseudonymised only" (unknown whether that is the practice).
   - Rule 6 also says "Every other pipeline model is paid". `muse-app` is in the pipeline, is named as not paid, and is the default planner. The wording should say so plainly.

5. **★ routing depends only on the score band, so risky small work skips G3.**
   - SKILL §3: "★ polish (G3) comes only from a Heavy ★ score", which means a score of 18–27.
   - The score is H×C×B, so the reachable products are 1, 2, 3, 4, 6, 8, 9, 12, 18 and 27.
   - A payments or data-loss fix scores C3 but is small. For example H2×C3×B1 = 6 is "Normal", and H3×C3×B1 = 9 is "Heavy". Neither gets G3 models.
   - Principle 2 and the Critical factor ask for cross-family review plus security checks at C3, but nothing forces Opus-class review.
   - The Dev playbook also says "★ for hard bugs", which the score rule contradicts.
   - Recommendation: make C3 alone trigger ★ (or at least G3-eligible reviewers). Alternatively, state that C3 plus a security category is a ★ step regardless of score.

6. **After a second failed critique, the rules disagree on what happens next.** There are three readings:
   - G10 says to stop for Ivan "when a critique fails its second round".
   - §5 `critique` says "after 2 fails on one model, `delegate` refuses a third: go up a tier".
   - The "Failed before" override says the re-run goes "one tier up, or splits" without asking.
   - Principle 7 adds "one justified escalation". Whether the escalation is automatic or needs Ivan is not clear.
   - Fix: state the order, for example one escalation round, then stop.

7. **Main checkout is dirty; log commits have no path.**
   - AGENTS says the main checkout stays on `main` and logs are append-only. G7 says no edits on main.
   - The status snapshot shows these on the main checkout:
     - about 30 untracked logs (BENCH-*, LUNAXGEM-*, pipeline-audit-001)
     - several modified logs
     - `docs/logs/TWO-AT-ONCE-001.md` deleted, which violates "append-only"
     - three `docs/dev/*.worker.XXXXXX` leftover files
   - The `docs/logs` exemption lets logs be edited on main. But the only commit routes to main are a PR branch (the closing entry on merge), `todo.py --sync` and the Notion mirror. Tasks with no PR leave their logs uncommitted indefinitely.
   - The Mac also pulls main every 30 seconds. Whether that pull copes with a dirty tree is unknown.
   - Recommendation:
     - Define where log-only commits go, such as a standing `logs/` branch or a pre-approved log PR like the mirror.
     - Restore or explain the deleted log.
     - Clean up the `*.worker.*` leftovers.

## P2: Incoherent or unenforced rules

8. **Muse's critique status undermines Principle 2.**
   - Muse is the first Dev-planning model and second in the UX tier. `critique` refuses any Muse-authored draft because its family is unverified (§4).
   - A Muse-authored UX draft therefore can't take the normal critique. Only the "Phase 3 controlled review" (not defined in the provided files) covers it.
   - Principle 2 says substantive work gets a cross-family check, so the gap is real.
   - Clarify which output types Muse may author, or require a verified author for substantive drafts.

9. **G6 is weak for merged work.**
   - G6 uses the task-log mark `Round: edit <alias> -> <file>` ("else its latest mark").
   - Product and UX playbooks merge a swarm of several families, with Gem, Muse and Codex as default workers.
   - Only the latest author family is excluded from review. A reviewer can share a family with an earlier contributor to the merged file.
   - The mark is written to a file that anyone can edit, so a log with a missing or wrong mark weakens G6.

10. **The default Review order puts a Gemini model first on most steps.**
    - Product (`gem-app`), UX and UI (`gem-app-hydrogen`) all lead with Gemini authors. The Review tier also leads with `gem-app-hydrogen`.
    - `--review-of` removes that family, so the common path always skips the first reviewer. Add a note, or reorder by the actual author.
    - The UI code review rule (Principle 2) says Sonnet via `agy-sonnet`, then `claude`. The Review tier lists `gem-app-hydrogen` first, so the two don't match.
    - "luna never reviews" is prose only. It is unknown whether `delegate` enforces it.

11. **Two routing systems.**
    - The size tiers (`cheap`, `medium`, `high`, `star`) are driven by Hard.
    - The step tiers (`product|ux|ui|dev|review`) are not driven by Hard.
    - Principle 1 ("cheapest capable model") and the Hard factor can't change the model or effort on a step tier. An H1 typo fix and an H3 synthesis get the same chain.
    - The Critical=3 repo-reading rule is a third override (`delegate agy … --fallback claude`). The end of §4 then says "bug fixes and other jobs keep cheap/medium/high". Which tier family applies when is hard to read.

12. **AGENTS and SKILL disagree on the Dev planning order.**
    - AGENTS: "Sol 6.2 High (a Codex model) for eligible Dev work" on the lean personal path; failures go "Muse > Gem app > luna".
    - SKILL: Dev planning is `muse-app`, `gem-app`, `codex`, `agy`.
    - So Muse is first in one place and Codex in the other. "Sol 6.2", "luna", "neon" and "hydrogen" are never defined in these files. `agy-neon` is both the G3 fallback and the name of the Product `gem-app` variant, which is confusing.

13. **Process gates rest on "you".**
    - Enforcement is "you" or "Judgment" for G4 (code ownership), G9 (the critique line), G10 (stopping), Lesson 12 (one writer per file; `tasklock.py` is "optional") and the Muse eligibility test.
    - The Notion "push" has no code gate at all (G9 says "no code check"). `repo-guard` covers git only.
    - The stage approvals (Product → UX → UI → Dev) are in AGENTS Rule 2 and workflow.md. They are not in G1, which lists only "push" and "merge". Nothing visible stops a UX step starting before Ivan approves the PRD. The `process/*.md` files may cover this, but they weren't provided.

14. **Light-fix review exemption relies on self-report.**
    - Principle 2 lets a light fix skip review when "test run passed with its output pasted in the log" and it "touches no login, user data or payment code". The author decides both.
    - Lesson 8 says "tests change only with reviewer approval". A skipped-review fix that edits a test has no reviewer to approve it.
    - Suggest a rule that any fix touching test files is never exempt.

## P3: Smaller items and drift

15. G1 lists the pre-approved Notion mirror PR but not `indexes/todos.md` via `todo.py --sync`. workflow.md lists both as "pre-approved merges", but the todo push is direct, not a merge.
16. Pre-flight is capped at 8 lines, but AGENTS says to include Muse and "the text to be sent". Long text won't fit.
17. Timeouts: size sets Heavy at 1200, but Lesson 5 says research always needs 1200. `delegate` also refuses 100 KB+ inputs on Cheap or `--timeout` under 900. These agree in practice, but they sit in three places.
18. AGENTS Rule 9 and Lesson 2 repeat the `ds-flash` rule, and AGENTS says it avoids copies. `ds-flash` isn't named in the §4 menu, only `cheap-newcode`. Keep one copy.
19. Concurrency numbers differ by place: parallel parts (4 on Orca, 2 on Hermes), swarm (2 workers) and Muse (`MUSE_MAX_CONCURRENT` 2). All are fine, but they should be in one table.
20. "Failed critique gets one revise + re-critique round without asking" and Lesson 10 "Never auto-apply a failed critique's findings: fixes are a new worker run" are compatible, but the first reads like auto-apply. Reword.

## Prioritized recommendations

1. Settle the Muse and Gem edit and approval policy (finding 1), and invert the default Muse opt-in (finding 2).
2. Add a code-level raw-research guard so Muse and `--web` are dropped (finding 3). Reconcile Rules 5 and 6 (finding 4).
3. Let C3 plus a security category trigger G3 and ★, independent of score (finding 5).
4. Write one ordered escalation rule for failed critiques (finding 6).
5. Give no-PR logs a commit route and clean the main checkout (finding 7).
6. Align the Dev planning, Review and UI-review orders between AGENTS and SKILL, and define the alias names (findings 10–12).
7. Put stage approvals into G1, and name which check each "you" gate has (finding 13).
8. Do the small cleanups (findings 14–20) in one pass.
