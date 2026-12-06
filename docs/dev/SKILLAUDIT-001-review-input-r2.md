# SKILLAUDIT-001 round 2 review input

## Approved fixes

# SKILLAUDIT-001 round 2: fix the fail verdict, change nothing else

Read-only critique found real defects in the round-1 edit. Apply these exact fixes to the three absolute target files. No other lines, files, headings or frontmatter change. No em dashes in NEW text.

## FIX 1: `delegate` argument order in 9 commands
`delegate` does `a="$1"; shift; instr="$1"; shift` before flag parsing, so `--fallback` must come AFTER the quoted instruction. In each line below, move `--fallback "agy-sonnet"` from before the quoted instruction to immediately after it (before `--in`). Keep every other character identical.

File /home/ubuntu/.hermes/skills/vps-web-hosting/SKILL.md, lines 35, 44, 45, 48, 52, 55.
File /home/ubuntu/.hermes/skills/vps-web-hosting/references/portfolio-site.md, lines 20, 24, 27.

Example only (do not apply this example literally, apply to each of the 9 lines):
OLD fragment: `delegate agy-med --fallback "agy-sonnet" "Run the check" --in f`
NEW fragment: `delegate agy-med "Run the check" --fallback "agy-sonnet" --in f`

## FIX 2: vps-web-hosting/SKILL.md line 45, replace the whole line
OLD:
```
- Hairpin NAT: curling `https://<public-ip-domain>` FROM the VPS itself times out even when the site is fine. Before telling the user it is live, delegate the external check (read-only): `delegate agy-med "Fetch <url> with web_extract (not curl from the VPS) and report status and the expected text" --in <changed-file> --out <out-file> --task <task-id>`. Read the --out file; do not run web_extract yourself.
```
NEW:
```
- Hairpin NAT: curling `https://<public-ip-domain>` FROM the VPS itself times out even when the site is fine. Before telling the user it is live, delegate the external fetch (read-only) to a web-capable worker: `delegate claude "Fetch <url> with web fetch (not curl from the VPS) and report status and the expected text" --web --in <changed-file> --out <out-file> --task <task-id>`. Read the --out file; do not fetch it yourself.
```
Rationale: `web_extract` is a Hermes tool, not available to Antigravity CLI workers; `delegate --web` works with `claude` only.

## FIX 3: portfolio-site.md line 20, replace the whole line (after FIX 1 is applied to it)
OLD:
```
- After any bundle edit, delegate the browser check (read-only): `delegate agy-med "In a real browser (headless Chrome via CDP or --dump-dom), install error listeners BEFORE page scripts run, reload, read window.__errs, and check [data-clip] childElementCount; an onerror hook added after page load misses the crash and an empty array alone is not proof; paste raw output" --in meeting-transcriber/assets/island.js --out <out-file> --task <task-id>`. The orchestrator does not run the browser check.
```
NEW:
```
- After any bundle edit, delegate the browser check (read-only): `delegate agy-med "Try interactive CDP first: install error listeners BEFORE page scripts run, reload, read window.__errs, and check [data-clip] childElementCount; an onerror hook added after page load misses the crash and an empty array alone is not proof. If interactive CDP is unavailable, use headless Chrome --dump-dom for the [data-clip] mount check only and state plainly that pre-load error capture was not possible; paste raw output; no file writes" --in meeting-transcriber/assets/island.js --out <out-file> --task <task-id>`. The orchestrator does not run the browser check.
```

## FIX 4: portfolio-site.md line 27, replace the whole line (after FIX 1 is applied to it)
OLD:
```
The site's intro veil + GSAP/Lenis scroll animation keep a fresh headless browser on a black screen, so full-page screenshots of the live site look empty even when the page is fine. Delegate both layers to one read-only worker (the orchestrator never screenshots or browses): `delegate agy-med "Verify in two layers: (a) JS DOM checks on the live URL (element exists, React children mounted, copy text correct), then (b) a standalone HTML page in scratch with the same markup + CSS + script, served over python3 -m http.server (file:// URLs are refused by the browser proxy) and screenshotted; paste raw output and screenshot paths" --in <changed-file> --out <out-file> --task <task-id>`.
```
NEW:
```
The site's intro veil + GSAP/Lenis scroll animation keep a fresh headless browser on a black screen, so full-page screenshots of the live site look empty even when the page is fine. Delegate the DOM layer to one read-only worker (the orchestrator never browses or screenshots): `delegate agy-med "On the live URL use headless Chrome --dump-dom to check the DOM layer only: element exists, React children mounted, copy text correct; report what --dump-dom cannot prove because the intro veil keeps full-page screenshots black; paste raw output; do not create files" --in <changed-file> --out <out-file> --task <task-id>`. Full visual QA stays with the user (UI Design QA).
```
Rationale: a read-only `delegate` forbids creating files; the standalone-page plus screenshot recipe contradicts that.

## FIX 5: delegated-doc-edit-verification/SKILL.md lines 26 and 28, replace `multi-model-pipeline/SKILL.md:250` in each line
Line 250 is blank in the installed file; the described rules are at line 248 (Verification) and line 251 (Review), in §8 "Bug triage". Replace only the citation string in each line:
OLD citation: `multi-model-pipeline/SKILL.md:250`
NEW citation: `multi-model-pipeline/SKILL.md §8 "Bug triage" (Verification and Review)`
Keep the rest of both lines unchanged.

## Verification
Paste raw output of:
`sed -n '35p;44p;45p;48p;52p;55p' /home/ubuntu/.hermes/skills/vps-web-hosting/SKILL.md`
`sed -n '20p;21p;24p;27p' /home/ubuntu/.hermes/skills/vps-web-hosting/references/portfolio-site.md`
`sed -n '26p;28p' /home/ubuntu/.hermes/skills/delegated-doc-edit-verification/SKILL.md`
`grep -n -- '--fallback "agy-sonnet" "' <the three files>` (expect no output)
`grep -n 'SKILL.md:250' /home/ubuntu/.hermes/skills/delegated-doc-edit-verification/SKILL.md` (expect no output)
Finish with a short summary and a last line containing exactly ===END===.


## Fix worker output (self-report + read-back)

Applied the round-2 fixes from [SKILLAUDIT-001-fix-instructions.md](file:///home/ubuntu/product-workspace/docs/dev/SKILLAUDIT-001-fix-instructions.md) to the three skill files (no other files touched, no commits).

### Files changed
- [SKILL.md](file:///home/ubuntu/.hermes/skills/vps-web-hosting/SKILL.md): Moved `--fallback "agy-sonnet"` after the quoted instruction on lines 35, 44, 48, 52, and 55 (FIX 1), and replaced line 45 to delegate external fetch via `delegate claude ... --web` instead of `web_extract` (FIX 2).
- [portfolio-site.md](file:///home/ubuntu/.hermes/skills/vps-web-hosting/references/portfolio-site.md): Moved `--fallback "agy-sonnet"` after the quoted instruction on line 24 (FIX 1), replaced line 20 to prefer interactive CDP and fall back to `--dump-dom` without file writes (FIX 3), and replaced line 27 to delegate only the `--dump-dom` DOM layer without creating files (FIX 4).
- [SKILL.md](file:///home/ubuntu/.hermes/skills/delegated-doc-edit-verification/SKILL.md): Replaced `multi-model-pipeline/SKILL.md:250` with `multi-model-pipeline/SKILL.md §8 "Bug triage" (Verification and Review)` on lines 26 and 28 (FIX 5).

### Verification
Ran the five verification commands from [SKILLAUDIT-001-fix-instructions.md](file:///home/ubuntu/product-workspace/docs/dev/SKILLAUDIT-001-fix-instructions.md):

```
5. Delegate the local check (read-only): `delegate agy-med "Run curl -sk -o /dev/null -w '%{http_code}' --resolve <domain>:9443:127.0.0.1 https://<domain>:9443/ and paste the raw output; 308 on :80 is the normal HTTP-to-HTTPS redirect" --fallback "agy-sonnet" --in /etc/caddy/Caddyfile --out <out-file> --task <task-id>`. Read the --out file; do not run the check yourself.
- Local verification quirks (give these to the delegated worker, do not run them yourself): `curl --resolve <domain>:9443:127.0.0.1 https://<domain>:9443/` works but `ssl_verify_result` may read 20 due to chain fetch; have the worker confirm the real cert with `echo | openssl s_client -connect 127.0.0.1:9443 -servername <domain> | openssl x509 -noout -issuer -dates` (issuer = Let's Encrypt, CN like YE2/R11) via `delegate agy-med "<this check, paste raw output>" --fallback "agy-sonnet" --in /etc/caddy/Caddyfile --out <out-file> --task <task-id>` (no --edit).
- Hairpin NAT: curling `https://<public-ip-domain>` FROM the VPS itself times out even when the site is fine. Before telling the user it is live, delegate the external fetch (read-only) to a web-capable worker: `delegate claude "Fetch <url> with web fetch (not curl from the VPS) and report status and the expected text" --web --in <changed-file> --out <out-file> --task <task-id>`. Read the --out file; do not fetch it yourself.
- PR merged on GitHub → `sudo -u caddy git -C <repo> pull --ff-only origin main`, then delegate the live check (read-only): `delegate agy-med "curl the changed URL <url> and report the HTTP status; expect 200; paste raw output" --fallback "agy-sonnet" --in <changed-file> --out <out-file> --task <task-id>`. Read the --out file; do not curl it yourself. Static files under Caddy's root go live with no deploy step.
- The `patch` tool fails with permission denied on caddy-owned dirs (it writes a temp file into the dir as ubuntu). Fix in place with sudo instead: `sudo python3 -c "s=open(p).read(); assert s.count(old)==1; open(p,'w').write(s.replace(old,new))"` with the strings JSON-quoted, or `sudo tee` for whole files. After the edit, delegate the check (read-only): `delegate agy-med "grep the edited file for the new text and curl the affected URL; paste raw output" --fallback "agy-sonnet" --in <edited-file> --out <out-file> --task <task-id>` (no --edit); do not grep or curl it yourself.
- Visual verification of the live site is a delegated read-only step, never run by the orchestrator. The intro veil and scroll animation make full-page headless screenshots come back black even when everything works, so tell the worker to use JS DOM checks on the live URL plus a standalone render of the same markup (recipe in references/portfolio-site.md): `delegate agy-med "Verify <url> via JS DOM checks and a standalone render per references/portfolio-site.md; paste raw output; no edits" --fallback "agy-sonnet" --in <changed-file> --out <out-file> --task <task-id>`.
---
- After any bundle edit, delegate the browser check (read-only): `delegate agy-med "Try interactive CDP first: install error listeners BEFORE page scripts run, reload, read window.__errs, and check [data-clip] childElementCount; an onerror hook added after page load misses the crash and an empty array alone is not proof. If interactive CDP is unavailable, use headless Chrome --dump-dom for the [data-clip] mount check only and state plainly that pre-load error capture was not possible; paste raw output; no file writes" --in meeting-transcriber/assets/island.js --out <out-file> --task <task-id>`. The orchestrator does not run the browser check.
- The bundle is served live from `meeting-transcriber/assets/island.js` and is shared by the case-study page AND the homepage card; the delegated check above must cover BOTH pages after every edit.
`.cs2-gallery.is-pair` puts two figures side by side on tablet/desktop and only stacks at ≤809.98px (breakpoints live in `case.css`). To force one column at every width, add `is-stack` to the gallery div (`.cs2-gallery.is-stack{grid-template-columns:minmax(0,1fr)}`); keep `is-pair` for alignment. Before reporting done, delegate the check (read-only): `delegate agy-med "At desktop width report computed gridTemplateColumns and the children's bounding tops for .cs2-gallery.is-stack; paste raw output" --fallback "agy-sonnet" --in case.css --out <out-file> --task <task-id>`.
The site's intro veil + GSAP/Lenis scroll animation keep a fresh headless browser on a black screen, so full-page screenshots of the live site look empty even when the page is fine. Delegate the DOM layer to one read-only worker (the orchestrator never browses or screenshots): `delegate agy-med "On the live URL use headless Chrome --dump-dom to check the DOM layer only: element exists, React children mounted, copy text correct; report what --dump-dom cannot prove because the intro veil keeps full-page screenshots black; paste raw output; do not create files" --in <changed-file> --out <out-file> --task <task-id>`. Full visual QA stays with the user (UI Design QA).
---
4. The diff check is already part of the delegated edit and the read-only critique review: both run `git diff --stat -- <target>` and `git diff -- <target>` in the chained fix/diff/review call (`multi-model-pipeline/SKILL.md §8 "Bug triage" (Verification and Review)`). Read their pasted output instead of adding a third worker call. An empty diff means no edit landed, regardless of the summary.
6. After the edit lands, the uniqueness check for a moved or deduplicated rule is already part of the delegated edit and the read-only critique review: `grep -rn '<rule text>' <scope>`, counting actual rule definitions separately from headings and pointer lines (a heading and a pointer are not duplicates), per `multi-model-pipeline/SKILL.md §8 "Bug triage" (Verification and Review)`. Read their output; do not add a third worker call.
---
(no matches)
---
(no matches)
```

### Open items
- None for this step. Note: I did not run live `delegate` commands against these updated instructions, and no task log entry was added per the instruction to touch no other files.
