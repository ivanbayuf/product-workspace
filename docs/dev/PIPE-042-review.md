## Issues

**1. [BLOCKING] · The summaries widen "restarts gateways" to any restart**
- **Evidence:**
  - SKILL.md:211 says to wait for anything that "deletes data, uninstalls, restarts gateways, or pushes or merges". Line 328 also says "restarts gateways".
  - SKILL.md:23, app-AGENTS.md:43 and all 11 `souls.json` bullets say "delete/uninstall/restart/push/merge ops".
- **Why it matters:** Restarting a non-gateway service can be a safe reversible op that starts at once under SKILL.md, but must wait under the summaries. This is the drift the request forbids, and bots read the summary in their SOUL. The shortened "delete" also drops the "data" qualifier, while clearing caches is meant to skip "go".
- **Suggested fix:** Use "delete-data/uninstall/gateway-restart/push/merge ops" in SKILL.md:23, app-AGENTS.md:43 and the 11 bullets.

**2. [BLOCKING] · No verification output that I could see**
- **Evidence:**
  - The task log's build entry says only "edited files; summary → /tmp/pipe042-build-summary.md". It has no soulgen render, unittest, grep or `git diff --stat` output.
  - The saved diff has a stat header only.
  - Reading the build summary was denied, so it may contain output I have not seen.
- **Why it matters:** SKILL.md §8 says the reviewer fails any pass without pasted verification output.
- **Suggested fix:** Run these and paste the output into `docs/logs/PIPE-042.md`:
  - `python3 global/scripts/soulgen.py --out-dir /tmp/soulgen-check`
  - `python3 -m unittest global/scripts/test_soulgen.py`
  - `grep -rn 'wait for go\|wait for "go"\|Anything else before I start' global/`
  - `git diff --stat`

**3. [FOLLOW-UP] · "Worker note" now has two definitions**
- **Evidence:** SKILL.md:211 gives "goal, what differs from the user's message, and done-when". SKILL.md:214 still gives "goal, symptom, expected result, file if known, constraints, done-when" plus "Reproduce first…".
- **Why it matters:** An orchestrator could send the short note to the worker, or think Minor fixes need no note to `delegate` at all.
- **Suggested fix:** In line 211 call it the "posted note", and keep line 214 as the note sent to `delegate`.

**4. [FOLLOW-UP] · `bug-fix-pipeline.md:15` restates only part of the rule**
- **Evidence:** It says "start Minor fixes in the same turn and wait for "go" on Medium+ fixes". It omits the already-said-"go" case and the delete, push and restart cases.
- **Why it matters:** It is another copy that can drift, although it does point to Rule #11.
- **Suggested fix:** Keep the pointer to Rule #11 and the triage-template instruction, and drop the restated gate.

**5. [FOLLOW-UP] · Some task types have no stated gate**
- **Evidence:** app-AGENTS.md:43 covers "build, change, design, research or fix tasks". The start and wait lists do not say what happens for design, research or non-fix change tasks that are not lookups or safe ops. The original requirements do not say either.
- **Why it matters:** Orca and Hermes could behave differently on these tasks.
- **Suggested fix:** Ask the user which side these fall on. Do not add a gate without that answer.

## Keep
- "Anything else before I start?" is replaced in SKILL.md:211, and I saw it in none of the four edited files.
- The 11 `souls.json` bullets read as identical. The merge-to-`main` approval is stated in SKILL.md:211, the "Never" section of app-AGENTS.md is not in the diff, and I found no new gate beyond the restart wording in issue 1.
- The canonical line at app-AGENTS.md:43 still contains all six phrases `test_soulgen.py` asserts. The bullets keep "Pre-flight Check always applies". SKILL.md:220 still makes sense under the new gate.

## Confidence
High on the wording findings from direct reads, but soulgen, the unittest, the `global/`-wide grep, `git status` and `git diff --stat` were all unverified because the commands were denied, so stale copies in other `global/` files and extra changed files are not ruled out.

VERDICT: fail
