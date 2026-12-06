# SKILLAUDIT-001 review input

## Approved instructions

# SKILLAUDIT-001: exact edits (approved with adjustments)

Apply EXACTLY these replacements to the three absolute target files below. Change nothing else in any file. Do not create or delete files.

Capability probe result (already run, read-only): `agy-med` in `--mode plan` ran `curl -sI https://ivanbayu.my.id` (HTTP/2 200) and `google-chrome --headless --dump-dom` (real DOM/title). Interactive CDP calls were NOT separately proven, so browser prompts below say "headless Chrome via CDP or --dump-dom" instead of assuming a Hermes `cdp()` helper.

## FILE 1: /home/ubuntu/.hermes/skills/vps-web-hosting/SKILL.md

### Edit A, line 35. Replace the whole line.
OLD:
```
5. Verify locally: `curl -sk -o /dev/null -w '%{http_code}' --resolve <domain>:9443:127.0.0.1 https://<domain>:9443/` — 308 on :80 is the normal HTTP→HTTPS redirect.
```
NEW:
```
5. Delegate the local check (read-only): `delegate agy-med --fallback "agy-sonnet" "Run curl -sk -o /dev/null -w '%{http_code}' --resolve <domain>:9443:127.0.0.1 https://<domain>:9443/ and paste the raw output; 308 on :80 is the normal HTTP-to-HTTPS redirect" --in /etc/caddy/Caddyfile --out <out-file> --task <task-id>`. Read the --out file; do not run the check yourself.
```

### Edit B, line 44. Replace the whole line.
OLD:
```
- Local verification quirks: `curl --resolve <domain>:9443:127.0.0.1 https://<domain>:9443/` works but `ssl_verify_result` may read 20 due to chain fetch; confirm the real cert with `echo | openssl s_client -connect 127.0.0.1:9443 -servername <domain> | openssl x509 -noout -issuer -dates` (issuer = Let's Encrypt, CN like YE2/R11).
```
NEW:
```
- Local verification quirks (give these to the delegated worker, do not run them yourself): `curl --resolve <domain>:9443:127.0.0.1 https://<domain>:9443/` works but `ssl_verify_result` may read 20 due to chain fetch; have the worker confirm the real cert with `echo | openssl s_client -connect 127.0.0.1:9443 -servername <domain> | openssl x509 -noout -issuer -dates` (issuer = Let's Encrypt, CN like YE2/R11) via `delegate agy-med --fallback "agy-sonnet" "<this check, paste raw output>" --in /etc/caddy/Caddyfile --out <out-file> --task <task-id>` (no --edit).
```

### Edit C, line 45. Replace the whole line.
OLD:
```
- Hairpin NAT: curling `https://<public-ip-domain>` FROM the VPS itself times out even when the site is fine. Verify externally with `web_extract` on the URL before telling the user it is live.
```
NEW:
```
- Hairpin NAT: curling `https://<public-ip-domain>` FROM the VPS itself times out even when the site is fine. Before telling the user it is live, delegate the external check (read-only): `delegate agy-med --fallback "agy-sonnet" "Fetch <url> with web_extract (not curl from the VPS) and report status and the expected text" --in <changed-file> --out <out-file> --task <task-id>`. Read the --out file; do not run web_extract yourself.
```

### Edit D, line 48. Replace the whole line (curl probe passed, so this moves to the worker).
OLD:
```
- PR merged on GitHub → `sudo -u caddy git -C <repo> pull --ff-only origin main`, then curl the changed URL for 200. Static files under Caddy's root go live with no deploy step.
```
NEW:
```
- PR merged on GitHub → `sudo -u caddy git -C <repo> pull --ff-only origin main`, then delegate the live check (read-only): `delegate agy-med --fallback "agy-sonnet" "curl the changed URL <url> and report the HTTP status; expect 200; paste raw output" --in <changed-file> --out <out-file> --task <task-id>`. Read the --out file; do not curl it yourself. Static files under Caddy's root go live with no deploy step.
```
Keep the `git pull --ff-only` part verbatim. Do NOT edit lines 39 or 58 (Tier B is skipped).

### Edit E, line 52. Replace ONLY the final sentence `Verify the result with a grep/curl afterwards.`
OLD (sentence): `Verify the result with a grep/curl afterwards.`
NEW (sentence):
```
After the edit, delegate the check (read-only): `delegate agy-med --fallback "agy-sonnet" "grep the edited file for the new text and curl the affected URL; paste raw output" --in <edited-file> --out <out-file> --task <task-id>` (no --edit); do not grep or curl it yourself.
```
Keep every other character of line 52 unchanged.

### Edit F, line 55. Replace the whole line.
OLD:
```
- Visual verification of the live site: the intro veil and scroll animation make full-page headless screenshots come back black even when everything works. Verify with JS DOM checks on the live URL plus a standalone render of the same markup (see references/portfolio-site.md for the recipe).
```
NEW:
```
- Visual verification of the live site is a delegated read-only step, never run by the orchestrator. The intro veil and scroll animation make full-page headless screenshots come back black even when everything works, so tell the worker to use JS DOM checks on the live URL plus a standalone render of the same markup (recipe in references/portfolio-site.md): `delegate agy-med --fallback "agy-sonnet" "Verify <url> via JS DOM checks and a standalone render per references/portfolio-site.md; paste raw output; no edits" --in <changed-file> --out <out-file> --task <task-id>`.
```

## FILE 2: /home/ubuntu/.hermes/skills/vps-web-hosting/references/portfolio-site.md

### Edit G, line 20. Replace the whole line.
OLD:
```
- After any bundle edit, verify in a real browser with error listeners installed BEFORE the page scripts run: `cdp('Page.addScriptToEvaluateOnNewDocument', source='window.__errs=[]; window.onerror=(m,s,l)=>window.__errs.push(m+"@"+l)')`, reload, then read `window.__errs`. An `onerror` hook added after page load misses the crash entirely — an empty array is not proof the animation works; also check `[data-clip]` childElementCount.
```
NEW:
```
- After any bundle edit, delegate the browser check (read-only): `delegate agy-med --fallback "agy-sonnet" "In a real browser (headless Chrome via CDP or --dump-dom), install error listeners BEFORE page scripts run, reload, read window.__errs, and check [data-clip] childElementCount; an onerror hook added after page load misses the crash and an empty array alone is not proof; paste raw output" --in meeting-transcriber/assets/island.js --out <out-file> --task <task-id>`. The orchestrator does not run the browser check.
```

### Edit H, line 21. Replace the whole line.
OLD:
```
- The bundle is served live from `meeting-transcriber/assets/island.js` and is shared by the case-study page AND the homepage card; re-verify BOTH after every edit.
```
NEW:
```
- The bundle is served live from `meeting-transcriber/assets/island.js` and is shared by the case-study page AND the homepage card; the delegated check above must cover BOTH pages after every edit.
```

### Edit I, line 24. Replace ONLY the final sentence `Confirm at desktop width via computed \`gridTemplateColumns\` and the children's bounding tops before reporting done.`
NEW (sentence):
```
Before reporting done, delegate the check (read-only): `delegate agy-med --fallback "agy-sonnet" "At desktop width report computed gridTemplateColumns and the children's bounding tops for .cs2-gallery.is-stack; paste raw output" --in case.css --out <out-file> --task <task-id>`.
```
Keep every other character of line 24 unchanged.

### Edit J, line 27. Replace the whole line.
OLD:
```
The site's intro veil + GSAP/Lenis scroll animation keep a fresh headless browser on a black screen, so full-page screenshots of the live site look empty even when the page is fine. Verify in two layers instead: (a) JS DOM checks on the live URL (element exists, React children mounted, copy text correct), then (b) a standalone HTML page in scratch with the same markup + CSS + script, served over `python3 -m http.server` (file:// URLs are refused by the browser proxy) and screenshotted.
```
NEW:
```
The site's intro veil + GSAP/Lenis scroll animation keep a fresh headless browser on a black screen, so full-page screenshots of the live site look empty even when the page is fine. Delegate both layers to one read-only worker (the orchestrator never screenshots or browses): `delegate agy-med --fallback "agy-sonnet" "Verify in two layers: (a) JS DOM checks on the live URL (element exists, React children mounted, copy text correct), then (b) a standalone HTML page in scratch with the same markup + CSS + script, served over python3 -m http.server (file:// URLs are refused by the browser proxy) and screenshotted; paste raw output and screenshot paths" --in <changed-file> --out <out-file> --task <task-id>`.
```
Lines 28 and 29 stay unchanged.

## FILE 3: /home/ubuntu/.hermes/skills/delegated-doc-edit-verification/SKILL.md

### Edit K, line 26. Replace the whole line. No third worker call: point to the existing edit + critique review.
OLD:
```
4. Verify the diff yourself: `git diff --stat -- <target>` and `git diff -- <target>`. An empty diff means no edit landed, regardless of the summary.
```
NEW:
```
4. The diff check is already part of the delegated edit and the read-only critique review: both run `git diff --stat -- <target>` and `git diff -- <target>` in the chained fix/diff/review call (`multi-model-pipeline/SKILL.md:250`). Read their pasted output instead of adding a third worker call. An empty diff means no edit landed, regardless of the summary.
```

### Edit L, line 28. Replace the whole line. No third worker call: point to the existing edit + critique review.
OLD:
```
6. After the edit lands, run the uniqueness check for a moved or deduplicated rule: `grep -rn '<rule text>' <scope>`. Count actual rule definitions separately from headings and pointer lines; a heading and a pointer are not duplicates.
```
NEW:
```
6. After the edit lands, the uniqueness check for a moved or deduplicated rule is already part of the delegated edit and the read-only critique review: `grep -rn '<rule text>' <scope>`, counting actual rule definitions separately from headings and pointer lines (a heading and a pointer are not duplicates), per `multi-model-pipeline/SKILL.md:250`. Read their output; do not add a third worker call.
```

## Constraints and verification
- No em dashes in any NEW text (preserve the em dashes that appear only in quoted OLD text and untouched lines).
- Do not touch any other line, file, heading, or frontmatter.
- After editing, run read-back and paste raw output:
  `sed -n '35p;44p;45p;48p;52p;55p' /home/ubuntu/.hermes/skills/vps-web-hosting/SKILL.md`
  `sed -n '20p;21p;24p;27p' /home/ubuntu/.hermes/skills/vps-web-hosting/references/portfolio-site.md`
  `sed -n '26p;28p' /home/ubuntu/.hermes/skills/delegated-doc-edit-verification/SKILL.md`
  `grep -c 'delegate agy-med' /home/ubuntu/.hermes/skills/vps-web-hosting/SKILL.md` (expect 6)
  `grep -nE 'Verify the diff yourself|run the uniqueness check|Verify externally with .web_extract|Verify in two layers instead' <the three files>` (expect no output)
- Final answer: short summary, one line per file with line numbers changed, plus the pasted read-back. Add a last line containing exactly ===END===.


## Edit worker output (self-report + read-back)

Applied the exact edits from [SKILLAUDIT-001-edit-instructions.md](file:///home/ubuntu/product-workspace/docs/dev/SKILLAUDIT-001-edit-instructions.md) to the three skill files:

## Files changed
- [SKILL.md](file:///home/ubuntu/.hermes/skills/vps-web-hosting/SKILL.md) (lines 35, 44, 45, 48, 52, 55): delegated local curl/OpenSSL, external `web_extract`, post-pull curl, post-edit grep/curl, and live visual verification to read-only `delegate agy-med` workers.
- [portfolio-site.md](file:///home/ubuntu/.hermes/skills/vps-web-hosting/references/portfolio-site.md) (lines 20, 21, 24, 27): delegated bundle error/mount checks, desktop `.cs2-gallery.is-stack` layout checks, and two-layer visual verification to read-only `delegate agy-med` workers.
- [SKILL.md](file:///home/ubuntu/.hermes/skills/delegated-doc-edit-verification/SKILL.md) (lines 26, 28): pointed diff and uniqueness checks to the existing delegated edit and read-only critique review outputs instead of adding a third worker call.

## Verification
Ran the read-back `sed` and `grep` commands; raw output:

```
5. Delegate the local check (read-only): `delegate agy-med --fallback "agy-sonnet" "Run curl -sk -o /dev/null -w '%{http_code}' --resolve <domain>:9443:127.0.0.1 https://<domain>:9443/ and paste the raw output; 308 on :80 is the normal HTTP-to-HTTPS redirect" --in /etc/caddy/Caddyfile --out <out-file> --task <task-id>`. Read the --out file; do not run the check yourself.
- Local verification quirks (give these to the delegated worker, do not run them yourself): `curl --resolve <domain>:9443:127.0.0.1 https://<domain>:9443/` works but `ssl_verify_result` may read 20 due to chain fetch; have the worker confirm the real cert with `echo | openssl s_client -connect 127.0.0.1:9443 -servername <domain> | openssl x509 -noout -issuer -dates` (issuer = Let's Encrypt, CN like YE2/R11) via `delegate agy-med --fallback "agy-sonnet" "<this check, paste raw output>" --in /etc/caddy/Caddyfile --out <out-file> --task <task-id>` (no --edit).
- Hairpin NAT: curling `https://<public-ip-domain>` FROM the VPS itself times out even when the site is fine. Before telling the user it is live, delegate the external check (read-only): `delegate agy-med --fallback "agy-sonnet" "Fetch <url> with web_extract (not curl from the VPS) and report status and the expected text" --in <changed-file> --out <out-file> --task <task-id>`. Read the --out file; do not run web_extract yourself.
- PR merged on GitHub → `sudo -u caddy git -C <repo> pull --ff-only origin main`, then delegate the live check (read-only): `delegate agy-med --fallback "agy-sonnet" "curl the changed URL <url> and report the HTTP status; expect 200; paste raw output" --in <changed-file> --out <out-file> --task <task-id>`. Read the --out file; do not curl it yourself. Static files under Caddy's root go live with no deploy step.
- The `patch` tool fails with permission denied on caddy-owned dirs (it writes a temp file into the dir as ubuntu). Fix in place with sudo instead: `sudo python3 -c "s=open(p).read(); assert s.count(old)==1; open(p,'w').write(s.replace(old,new))"` with the strings JSON-quoted, or `sudo tee` for whole files. After the edit, delegate the check (read-only): `delegate agy-med --fallback "agy-sonnet" "grep the edited file for the new text and curl the affected URL; paste raw output" --in <edited-file> --out <out-file> --task <task-id>` (no --edit); do not grep or curl it yourself.
- Visual verification of the live site is a delegated read-only step, never run by the orchestrator. The intro veil and scroll animation make full-page headless screenshots come back black even when everything works, so tell the worker to use JS DOM checks on the live URL plus a standalone render of the same markup (recipe in references/portfolio-site.md): `delegate agy-med --fallback "agy-sonnet" "Verify <url> via JS DOM checks and a standalone render per references/portfolio-site.md; paste raw output; no edits" --in <changed-file> --out <out-file> --task <task-id>`.
=== portfolio-site.md ===
- After any bundle edit, delegate the browser check (read-only): `delegate agy-med --fallback "agy-sonnet" "In a real browser (headless Chrome via CDP or --dump-dom), install error listeners BEFORE page scripts run, reload, read window.__errs, and check [data-clip] childElementCount; an onerror hook added after page load misses the crash and an empty array alone is not proof; paste raw output" --in meeting-transcriber/assets/island.js --out <out-file> --task <task-id>`. The orchestrator does not run the browser check.
- The bundle is served live from `meeting-transcriber/assets/island.js` and is shared by the case-study page AND the homepage card; the delegated check above must cover BOTH pages after every edit.
`.cs2-gallery.is-pair` puts two figures side by side on tablet/desktop and only stacks at ≤809.98px (breakpoints live in `case.css`). To force one column at every width, add `is-stack` to the gallery div (`.cs2-gallery.is-stack{grid-template-columns:minmax(0,1fr)}`); keep `is-pair` for alignment. Before reporting done, delegate the check (read-only): `delegate agy-med --fallback "agy-sonnet" "At desktop width report computed gridTemplateColumns and the children's bounding tops for .cs2-gallery.is-stack; paste raw output" --in case.css --out <out-file> --task <task-id>`.
The site's intro veil + GSAP/Lenis scroll animation keep a fresh headless browser on a black screen, so full-page screenshots of the live site look empty even when the page is fine. Delegate both layers to one read-only worker (the orchestrator never screenshots or browses): `delegate agy-med --fallback "agy-sonnet" "Verify in two layers: (a) JS DOM checks on the live URL (element exists, React children mounted, copy text correct), then (b) a standalone HTML page in scratch with the same markup + CSS + script, served over python3 -m http.server (file:// URLs are refused by the browser proxy) and screenshotted; paste raw output and screenshot paths" --in <changed-file> --out <out-file> --task <task-id>`.
=== delegated-doc-edit-verification/SKILL.md ===
4. The diff check is already part of the delegated edit and the read-only critique review: both run `git diff --stat -- <target>` and `git diff -- <target>` in the chained fix/diff/review call (`multi-model-pipeline/SKILL.md:250`). Read their pasted output instead of adding a third worker call. An empty diff means no edit landed, regardless of the summary.
6. After the edit lands, the uniqueness check for a moved or deduplicated rule is already part of the delegated edit and the read-only critique review: `grep -rn '<rule text>' <scope>`, counting actual rule definitions separately from headings and pointer lines (a heading and a pointer are not duplicates), per `multi-model-pipeline/SKILL.md:250`. Read their output; do not add a third worker call.
=== grep -c ===
6
=== grep -nE ===
(no matches, exit 1)
```

## Left open
- None for this edit step (task log update and review remain with the dev worker).

Skipped running `git diff` or testing the updated `delegate` invocations live; no code-execution risk, though the edited files live outside the `product-workspace` repo under `~/.hermes/skills/`.
