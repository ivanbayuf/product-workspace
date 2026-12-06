Shortlist via grep.
# SKILLAUDIT-001 audit: orchestrator inline checks in ~/.hermes/skills

Read-only audit. No file was edited, created or deleted. Every change below is a proposal only.

## 0. Inputs and method

- Manifest read: `/home/ubuntu/.hermes/cache/scratch/skillaudit-manifest.txt`. It has 65 lines: 1 header, 62 skill paths, and the 2 symlinked skills `multi-model-pipeline` and `worker-operations` at the end.
- Canonical rule read: `/home/ubuntu/code/product-workspace/global/standards/app-AGENTS.md`, line 37, "Orchestrator scope". Key text: "Never research, write substance, synthesize, design, code, diagnose, measure, reproduce, browse, screenshot, verify or review yourself, even when small: workers do. Allowed: one search to locate the file, reading worker output, tiny Product/UX doc typos".
- Standing Rule #11 read in `multi-model-pipeline/SKILL.md`, lines 174-182. Line 180 says "Fixes chain fix, diff, review in 1 shell call (§8 Review)". Line 246 says "Verification (worker only, §6 #11)".
- Task log `docs/logs/SKILLAUDIT-001.md` contains only its header line, so there was no earlier entry to use as context.
- Shortlist method: I ran `grep`/`rg` over the manifest paths for these terms, with line numbers:
  - `deploy`, `merge deploy`, `audit`, `em-dash`, `antislop`, `contrast`, `lint`, `screenshot`, `browser`, `curl`, `verify`, `orchestrator`, `headless`, `web_extract`, `heading`, `title`.
- Files read in full:
  - `vps-web-hosting/SKILL.md` (59 lines) and `vps-web-hosting/references/portfolio-site.md` (29 lines)
  - `worker-operations/SKILL.md` (101 lines)
  - `multi-model-pipeline/SKILL.md` (282 lines)
  - `delegated-doc-edit-verification/SKILL.md` (37 lines)
  - `product-workspace-doc-rules/SKILL.md` (38 lines)
- Files read by grep hits plus surrounding lines only, not in full: see section 4.

## 1. Deploy skill identification and evidence

**Identified skill: `/home/ubuntu/.hermes/skills/vps-web-hosting/SKILL.md`**, section "Deploying site changes", lines 47-49. This is a best match, not a confirmed one.

Evidence:
- The exact phrase "new merge deploy" does not appear in any manifest skill file, including `vps-web-hosting` and `worker-operations`.
  - I grepped case-insensitively for `merge deploy` and `new merge` across `~/.hermes/skills`, `~/product-workspace/global` and `~/code/product-workspace/global`. There were no hits.
  - The only `~/.hermes` files matching the broader `merge deploy|new merge|after merge|post-merge` set are `.hub/index-cache/hermes-index.json`, profile copies of `github/references/pr-workflow.md`, one cron output file, and profile `context-memory` transcripts/state. They are not in the manifest and I did not open them.
  - So the trigger phrase is unknown. The mapping to `vps-web-hosting` rests on content only.
- `vps-web-hosting/SKILL.md` line 3 is `description: Use when hosting a website on the VPS or deploying it.` Line 14 says the skill applies when Ivan asks to "deploy site changes".
- Lines 47-48 are the only merge-to-deploy procedure in the manifest. Line 48 reads: "PR merged on GitHub → `sudo -u caddy git -C <repo> pull --ff-only origin main`, then curl the changed URL for 200. Static files under Caddy's root go live with no deploy step."
- `worker-operations/SKILL.md` has no deploy-on-merge procedure. Its related content is the GitHub push policy (line 24) and macOS builds (lines 26-32), neither of which deploys a site.
- `multi-model-pipeline/SKILL.md` line 203 says "On 'ship': deploy if applicable, commit on fix branch, update state; no `git apply`, re-verify, or re-reading (§6 #11)". That line already forbids orchestrator re-verification, so it is compliant and needs no change.
- Detailed audit of the deploy path:
  - The `git pull --ff-only` at line 48 is a deploy action, not an audit. It is outside this audit's scope but flagged in section 4.
  - The checks the orchestrator is told to run itself are:
    - the curl for 200 (line 48);
    - local curl verification (line 35);
    - the cert/`openssl` check (line 44);
    - external verification via `web_extract` (line 45);
    - live-site visual or DOM verification (line 55);
    - the post-edit grep/curl (line 52);
    - `dig` and log diagnosis (lines 39, 58).
  - The reference file `vps-web-hosting/references/portfolio-site.md` carries live browser and CDP verification at lines 20, 21, 24, 26-29.

## 2. Affected files, line numbers, quotes and proposed text

Conventions for every proposed replacement:
- It is a delegated read-only call: `delegate <alias> "<step>" --in <file> --out <file> --task <id>`, with no `--edit`.
- The alias `agy-med` with `--fallback "agy-sonnet"` is a placeholder. Alias choice is the tier-mapping decision in `multi-model-pipeline/SKILL.md` §8 (Medium tier uses `agy-med`). I could not confirm in the files I read which alias can run `curl` or a browser in read-only mode.
- `<task-id>` and `<out-file>` are placeholders. The orchestrator reads only the `--out` file.
- Proposed text uses no em dashes.

### 2.1 `/home/ubuntu/.hermes/skills/vps-web-hosting/SKILL.md` (primary: deploy skill)

**Edit A, line 35 (Procedure: new site, step 5)**

Current text:
```
5. Verify locally: `curl -sk -o /dev/null -w '%{http_code}' --resolve <domain>:9443:127.0.0.1 https://<domain>:9443/` — 308 on :80 is the normal HTTP→HTTPS redirect.
```
Proposed text:
```
5. Delegate the local check (read-only): `delegate agy-med --fallback "agy-sonnet" "Run curl -sk -o /dev/null -w '%{http_code}' --resolve <domain>:9443:127.0.0.1 https://<domain>:9443/ and paste the raw output; 308 on :80 is the normal HTTP-to-HTTPS redirect" --in /etc/caddy/Caddyfile --out <out-file> --task <task-id>`. Read the --out file; do not run the check yourself.
```

**Edit B, line 44 (HTTPS certificates, local verification quirks)**

Current text:
```
- Local verification quirks: `curl --resolve <domain>:9443:127.0.0.1 https://<domain>:9443/` works but `ssl_verify_result` may read 20 due to chain fetch; confirm the real cert with `echo | openssl s_client -connect 127.0.0.1:9443 -servername <domain> | openssl x509 -noout -issuer -dates` (issuer = Let's Encrypt, CN like YE2/R11).
```
Proposed text:
```
- Local verification quirks (give these to the delegated worker, do not run them yourself): `curl --resolve <domain>:9443:127.0.0.1 https://<domain>:9443/` works but `ssl_verify_result` may read 20 due to chain fetch; have the worker confirm the real cert with `echo | openssl s_client -connect 127.0.0.1:9443 -servername <domain> | openssl x509 -noout -issuer -dates` (issuer = Let's Encrypt, CN like YE2/R11) via `delegate agy-med --fallback "agy-sonnet" "<this check, paste raw output>" --in /etc/caddy/Caddyfile --out <out-file> --task <task-id>` (no --edit).
```

**Edit C, line 45 (hairpin NAT and external verification)**

Current text:
```
- Hairpin NAT: curling `https://<public-ip-domain>` FROM the VPS itself times out even when the site is fine. Verify externally with `web_extract` on the URL before telling the user it is live.
```
Proposed text:
```
- Hairpin NAT: curling `https://<public-ip-domain>` FROM the VPS itself times out even when the site is fine. Before telling the user it is live, delegate the external check (read-only): `delegate agy-med --fallback "agy-sonnet" "Fetch <url> with web_extract (not curl from the VPS) and report status and the expected text" --in <changed-file> --out <out-file> --task <task-id>`. Read the --out file; do not run web_extract yourself.
```

**Edit D, line 48 (Deploying site changes). This is the "new merge deploy" candidate line.**

Current text:
```
- PR merged on GitHub → `sudo -u caddy git -C <repo> pull --ff-only origin main`, then curl the changed URL for 200. Static files under Caddy's root go live with no deploy step.
```
Proposed text:
```
- PR merged on GitHub → `sudo -u caddy git -C <repo> pull --ff-only origin main`, then delegate the live check (read-only): `delegate agy-med --fallback "agy-sonnet" "curl the changed URL <url> and report the HTTP status; expect 200; paste raw output" --in <changed-file> --out <out-file> --task <task-id>`. Read the --out file; do not curl it yourself. Static files under Caddy's root go live with no deploy step.
```
The `git pull` part is left unchanged. See section 4, ambiguity 3.

**Edit E, line 52, final sentence only (Editing files the patch tool cannot)**

Current text (full line, quoted for context):
```
- The `patch` tool fails with permission denied on caddy-owned dirs (it writes a temp file into the dir as ubuntu). Fix in place with sudo instead: `sudo python3 -c "s=open(p).read(); assert s.count(old)==1; open(p,'w').write(s.replace(old,new))"` with the strings JSON-quoted, or `sudo tee` for whole files. Verify the result with a grep/curl afterwards.
```
Replace only the last sentence, `Verify the result with a grep/curl afterwards.`, with:
```
After the edit, delegate the check (read-only): `delegate agy-med --fallback "agy-sonnet" "grep the edited file for the new text and curl the affected URL; paste raw output" --in <edited-file> --out <out-file> --task <task-id>` (no --edit); do not grep or curl it yourself.
```

**Edit F, line 55 (Pitfalls, live-site visual verification)**

Current text:
```
- Visual verification of the live site: the intro veil and scroll animation make full-page headless screenshots come back black even when everything works. Verify with JS DOM checks on the live URL plus a standalone render of the same markup (see references/portfolio-site.md for the recipe).
```
Proposed text:
```
- Visual verification of the live site is a delegated read-only step, never run by the orchestrator. The intro veil and scroll animation make full-page headless screenshots come back black even when everything works, so tell the worker to use JS DOM checks on the live URL plus a standalone render of the same markup (recipe in references/portfolio-site.md): `delegate agy-med --fallback "agy-sonnet" "Verify <url> via JS DOM checks and a standalone render per references/portfolio-site.md; paste raw output; no edits" --in <changed-file> --out <out-file> --task <task-id>`.
```

**Tier B (diagnosis steps; propose only if the user wants diagnosis delegated too). Lines 39 and 58.**

Line 39 current text:
```
- Propagation is 5 min to hours; check with `dig +short <host> @8.8.8.8`.
```
Line 39 proposed text:
```
- Propagation is 5 min to hours; delegate the check (read-only): `delegate agy-med --fallback "agy-sonnet" "Run dig +short <host> @8.8.8.8 and report the answer" --in <site-note-file> --out <out-file> --task <task-id>`.
```
Line 58 current text:
```
- When a user reports 'www doesn't work', check in this order: `dig` the record, then Caddy logs (`journalctl -u caddy | grep www`) for a pending cert retry, then restart Caddy.
```
Line 58 proposed text:
```
- When a user reports 'www doesn't work', delegate a read-only diagnosis in this order: `dig` the record, then Caddy logs (`journalctl -u caddy | grep www`) for a pending cert retry: `delegate agy-med --fallback "agy-sonnet" "Diagnose www: dig the record, then check journalctl -u caddy for a pending cert retry; report findings only" --in /etc/caddy/Caddyfile --out <out-file> --task <task-id>`. The Caddy restart is a separate approved step.
```

### 2.2 `/home/ubuntu/.hermes/skills/vps-web-hosting/references/portfolio-site.md` (reference loaded by the deploy skill)

**Edit G, line 20 (bundle edit verification)**

Current text:
```
- After any bundle edit, verify in a real browser with error listeners installed BEFORE the page scripts run: `cdp('Page.addScriptToEvaluateOnNewDocument', source='window.__errs=[]; window.onerror=(m,s,l)=>window.__errs.push(m+"@"+l)')`, reload, then read `window.__errs`. An `onerror` hook added after page load misses the crash entirely — an empty array is not proof the animation works; also check `[data-clip]` childElementCount.
```
Proposed text (the CDP recipe stays; the orchestrator only delegates it):
```
- After any bundle edit, delegate the browser check (read-only): `delegate agy-med --fallback "agy-sonnet" "In a real browser install error listeners BEFORE page scripts run via cdp('Page.addScriptToEvaluateOnNewDocument', source='window.__errs=[]; window.onerror=(m,s,l)=>window.__errs.push(m+\"@\"+l)'), reload, read window.__errs, and check [data-clip] childElementCount; an onerror hook added after page load misses the crash and an empty array alone is not proof; paste raw output" --in meeting-transcriber/assets/island.js --out <out-file> --task <task-id>`. The orchestrator does not run the browser check.
```

**Edit H, line 21 (re-verify both pages)**

Current text:
```
- The bundle is served live from `meeting-transcriber/assets/island.js` and is shared by the case-study page AND the homepage card; re-verify BOTH after every edit.
```
Proposed text:
```
- The bundle is served live from `meeting-transcriber/assets/island.js` and is shared by the case-study page AND the homepage card; the delegated check above must cover BOTH pages after every edit.
```

**Edit I, line 24, last sentence (gallery stacking check)**

Current text, last sentence only: `Confirm at desktop width via computed `gridTemplateColumns` and the children's bounding tops before reporting done.`
Proposed text:
```
Before reporting done, delegate the check (read-only): `delegate agy-med --fallback "agy-sonnet" "At desktop width report computed gridTemplateColumns and the children's bounding tops for .cs2-gallery.is-stack; paste raw output" --in case.css --out <out-file> --task <task-id>`.
```

**Edit J, line 27 (visual verification trick)**

Current text:
```
The site's intro veil + GSAP/Lenis scroll animation keep a fresh headless browser on a black screen, so full-page screenshots of the live site look empty even when the page is fine. Verify in two layers instead: (a) JS DOM checks on the live URL (element exists, React children mounted, copy text correct), then (b) a standalone HTML page in scratch with the same markup + CSS + script, served over `python3 -m http.server` (file:// URLs are refused by the browser proxy) and screenshotted.
```
Proposed text:
```
The site's intro veil + GSAP/Lenis scroll animation keep a fresh headless browser on a black screen, so full-page screenshots of the live site look empty even when the page is fine. Delegate both layers to one read-only worker (the orchestrator never screenshots or browses): `delegate agy-med --fallback "agy-sonnet" "Verify in two layers: (a) JS DOM checks on the live URL (element exists, React children mounted, copy text correct), then (b) a standalone HTML page in scratch with the same markup + CSS + script, served over python3 -m http.server (file:// URLs are refused by the browser proxy) and screenshotted; paste raw output and screenshot paths" --in <changed-file> --out <out-file> --task <task-id>`.
```

Lines 28 and 29 (emoji tofu, `Page.captureScreenshot` timeouts) are environment notes for whoever runs the browser. They need no change once Edit J makes the worker the runner.

### 2.3 `/home/ubuntu/.hermes/skills/delegated-doc-edit-verification/SKILL.md`

**Edit K, line 26 (procedure step 4)**

Current text:
```
4. Verify the diff yourself: `git diff --stat -- <target>` and `git diff -- <target>`. An empty diff means no edit landed, regardless of the summary.
```
Proposed text:
```
4. Have the diff verified by a delegated read-only worker, chained with the edit run in one shell call (`multi-model-pipeline/SKILL.md` §6 #11, "Fixes chain fix, diff, review in 1 shell call"): `delegate <alias> "Run git diff --stat -- <target> and git diff -- <target>; paste both verbatim; state EMPTY if there is no diff" --in <target> --out <summary-file> --task <task-id>` (no --edit). Read the --out file. An empty diff means no edit landed, regardless of the summary.
```

**Edit L, line 28 (procedure step 6)**

Current text:
```
6. After the edit lands, run the uniqueness check for a moved or deduplicated rule: `grep -rn '<rule text>' <scope>`. Count actual rule definitions separately from headings and pointer lines; a heading and a pointer are not duplicates.
```
Proposed text:
```
6. After the edit lands, delegate the uniqueness check for a moved or deduplicated rule (read-only): `delegate <alias> "Run grep -rn '<rule text>' <scope>; count actual rule definitions separately from headings and pointer lines (a heading and a pointer are not duplicates); paste raw output" --in <target> --out <summary-file> --task <task-id>` (no --edit). Read the --out file.
```

### 2.4 Shortlisted files with no proposed change

- `multi-model-pipeline/SKILL.md`: already compliant.
  - Line 180: fix, diff and review are chained in one shell call.
  - Line 203: no re-verify on "ship".
  - Line 246: "Verification (worker only, §6 #11)".
  - Line 104: the contrast number is computed by a script in the worker's UI step.
  - Line 249: doc/rule-only verification (`git diff --stat` plus grep) is worker-side.
- `worker-operations/SKILL.md`: no inline audit by the orchestrator.
  - Line 24: the key-free `grep` before every push belongs to the GitHub push policy, which `app-AGENTS.md` leaves to its own rules.
  - Line 29: the `xcodebuild` run is a Mac build step. The skill names no actor, so I treated it as worker-side.
- No skill in the manifest was found with an orchestrator-run title audit, em-dash sweep or antislop sweep.
  - `hermes-agent/SKILL.md` lines 818-823 is a "no em dashes in generated content" generation rule, not a sweep step.
  - `design/antislop/SKILL.md` line 65 ("Mode 2 (After): audit an already-finished project") is a user-selected mode for the agent running the skill, and line 348 (R-35) is a verify-before-deliver rule. Neither is an orchestrator step.

## 3. Verification commands for each proposed edit

Run after the edit lands, from a clean working copy. These verification commands are written to run through a delegated read-only worker when executed by an orchestrator.

```
S=/home/ubuntu/.hermes/skills
# Edits A-F, vps-web-hosting/SKILL.md
sed -n '35p;39p;44p;45p;48p;52p;55p;58p' $S/vps-web-hosting/SKILL.md
grep -c 'delegate agy-med' $S/vps-web-hosting/SKILL.md
# expected after Edits A-F only: 6; after Tier B too: 8
grep -nE "^5\. Verify locally|Verify externally with .web_extract|then curl the changed URL for 200|Verify the result with a grep/curl afterwards" $S/vps-web-hosting/SKILL.md
# expected: no output
grep -nE -- ' — ' $S/vps-web-hosting/SKILL.md | sed -n '1,40p'
# lines changed by this task must not appear; pre-existing em dashes elsewhere are not in scope

# Edits G-J, portfolio-site.md
sed -n '20p;21p;24p;27p' $S/vps-web-hosting/references/portfolio-site.md
grep -c 'delegate agy-med' $S/vps-web-hosting/references/portfolio-site.md
# expected: 4 (lines 20, 24, 27, plus a line 21 mention that refers to "the delegated check above"; count `delegate agy-med` occurrences, which is 3)
grep -n "verify in a real browser with error listeners|Confirm at desktop width|Verify in two layers instead" $S/vps-web-hosting/references/portfolio-site.md
# expected: no output

# Edits K-L, delegated-doc-edit-verification
sed -n '26p;28p' $S/delegated-doc-edit-verification/SKILL.md
grep -nE "Verify the diff yourself|run the uniqueness check" $S/delegated-doc-edit-verification/SKILL.md
# expected: no output
grep -c -- '--in .* --out .* --task' $S/delegated-doc-edit-verification/SKILL.md
# expected: >= 2

# Cross-checks across all three files
grep -n -- '--edit' $S/vps-web-hosting/SKILL.md $S/vps-web-hosting/references/portfolio-site.md $S/delegated-doc-edit-verification/SKILL.md
# expected: no output on new delegate lines; the "(no --edit)" wording only
git -C /home/ubuntu/product-workspace diff --stat -- global/skills
# expected: empty; these 3 files are real dirs, not repo symlinks (only multi-model-pipeline and worker-operations are)
```

Two notes on these commands:
- The `grep -c` expectations for Edits G-J are approximate. Count the actual `delegate agy-med` occurrences and compare them with the number of edits applied (3 for G, I, J).
- Check that the YAML frontmatter still parses after the edit. Use the Hermes skill linter or the hermes-agent-skill-authoring checks. I did not read the linter command in full, so it is unknown here.

## 4. Ambiguities and things not fully read

1. **Trigger phrase "new merge deploy" not found.**
   - The deploy skill mapping is inferred (section 1).
   - The phrase may live in an orchestrator prompt, a profile `SOUL.md`, or a hermes cron, none of which are in the manifest.
   - Confirm with the user or the dev worker before editing.
2. **Alias choice is unresolved.**
   - `agy-med` with fallback `agy-sonnet` is a placeholder from the Medium tier in `multi-model-pipeline/SKILL.md` §8.
   - Minor-tier review is `ds-flash`, but I could not confirm it can run `curl` or a browser read-only.
   - `agy-neon` is read-only (line 135) but is reserved for review/PRD merge in the pipeline tables.
   - The `delegate` flag semantics are in `references/invoking-workers.md`, which I did not open.
3. **The deploy `git pull` is unchanged.** `sudo -u caddy git -C <repo> pull --ff-only origin main` (line 48) mutates the live site. App-AGENTS says git "follow their own rules", and rule #11 line 176 gates pushing/merging on approval. Whether the pull needs a delegated `--edit` worker, an orchestrator step, or a separate approval is a user decision. I did not propose a change.
4. **Is Edit K/L in scope?** `multi-model-pipeline/SKILL.md` line 180 lets the orchestrator chain fix, diff and review in one shell call, so a `git diff` in that chain may be allowed. Edit K's wording tries to stay consistent with that. If the diff capture is judged a permitted orchestrator step, drop Edit K. Edit L (a grep uniqueness check) is not covered by that carve-out.
5. **Skills not read in full.** These were examined only through grep hits and surrounding lines, not read end to end.
   - **Read fully, no change needed:** `product-workspace-doc-rules` (38 lines).
   - **Read in excerpts:**
     - `autonomous-ai-agents/hermes-agent/SKILL.md` (large, lines 426, 520-530, 616-621, 805-860, 475)
     - `coding-agent-orchestration/SKILL.md`
     - `skills-repo-master/SKILL.md` (lines 136-145, 190-198)
     - `notion-publishing/SKILL.md` (lines 20-30)
     - `stack-migration/SKILL.md` (line 30)
     - `software-development/requesting-code-review/SKILL.md` (lines 1-50 plus the section headings)
     - `design/antislop/SKILL.md` (lines 1-30 plus grep hits)
   - **Hit counts only:** the other `design/*` skills.
   - **Not opened:** `.hub/` and profile skill copies.
6. **Candidates seen but not proposed (judged outside "orchestrator inline audit" or governed by their own rules).** A full re-read could reclassify any of these.
   - `hermes-agent/SKILL.md` lines 426 and 618 (live provider and lane probing), 816 (three-SHA check), 837-853 (state-claim and rerun-on-main checks): operational and diagnostic checks by the Hermes operator.
   - `skills-repo-master/SKILL.md` lines 141, 144-145, 195 (grep, `diff -r`): skill-sync checks.
   - `notion-publishing/SKILL.md` line 26 (read-back after Notion publish): Notion writes follow their own rules.
   - `requesting-code-review/SKILL.md` Steps 1-4 (baseline tests, lint, security scan, self-review): written as steps for the agent running the skill. Its Step 5 already delegates an independent reviewer subagent.
   - `stack-migration/SKILL.md` line 34 (archive verification) and `worker-operations/SKILL.md` lines 24, 29: migration and build steps with no named actor.
7. The skills dir for the three target files is not a git repo and not repo-symlinked (only `multi-model-pipeline` and `worker-operations` are symlinks into `/home/ubuntu/product-workspace/global/skills`). I did not check whether `~/.hermes/skills` is itself under git. This matters for where the edit is made and how the diff is captured, per `AGENTS.md` "Changing product-workspace (Dev triage)".
