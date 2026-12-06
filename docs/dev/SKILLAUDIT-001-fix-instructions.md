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
