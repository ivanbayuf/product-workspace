# SKILLAUDIT-001 round 3: final consistency fixes

Two exact changes only. No other lines, files, headings or frontmatter. No em dashes in NEW text.

## FIX A: /home/ubuntu/.hermes/skills/vps-web-hosting/SKILL.md line 55, replace the whole line
OLD:
```
- Visual verification of the live site is a delegated read-only step, never run by the orchestrator. The intro veil and scroll animation make full-page headless screenshots come back black even when everything works, so tell the worker to use JS DOM checks on the live URL plus a standalone render of the same markup (recipe in references/portfolio-site.md): `delegate agy-med "Verify <url> via JS DOM checks and a standalone render per references/portfolio-site.md; paste raw output; no edits" --fallback "agy-sonnet" --in <changed-file> --out <out-file> --task <task-id>`.
```
NEW:
```
- Visual verification of the live site is a delegated read-only step, never run by the orchestrator. The intro veil and scroll animation make full-page headless screenshots come back black even when everything works, so delegate only the DOM-layer check with headless Chrome --dump-dom (recipe in references/portfolio-site.md): `delegate agy-med "On the live URL use headless Chrome --dump-dom to check the DOM layer only: element exists, React children mounted, copy text correct; report what --dump-dom cannot prove because the intro veil keeps full-page screenshots black; paste raw output; do not create files" --fallback "agy-sonnet" --in <changed-file> --out <out-file> --task <task-id>`. Full visual QA stays with the user (UI Design QA).
```

## FIX B: /home/ubuntu/.hermes/skills/vps-web-hosting/references/portfolio-site.md lines 20 and 27
Insert `--fallback "agy-sonnet"` immediately after the quoted instruction and before `--in`, in BOTH lines. Exact fragments:

Line 20 OLD fragment: `paste raw output; no file writes" --in meeting-transcriber/assets/island.js`
Line 20 NEW fragment: `paste raw output; no file writes" --fallback "agy-sonnet" --in meeting-transcriber/assets/island.js`

Line 27 OLD fragment: `paste raw output; do not create files" --in <changed-file>`
Line 27 NEW fragment: `paste raw output; do not create files" --fallback "agy-sonnet" --in <changed-file>`

Change nothing else in either line.

## Verification
Paste raw output of:
`sed -n '55p' /home/ubuntu/.hermes/skills/vps-web-hosting/SKILL.md`
`sed -n '20p;27p' /home/ubuntu/.hermes/skills/vps-web-hosting/references/portfolio-site.md`
`grep -c -- '--fallback "agy-sonnet"' /home/ubuntu/.hermes/skills/vps-web-hosting/SKILL.md` (expect 5)
`grep -c -- '--fallback "agy-sonnet"' /home/ubuntu/.hermes/skills/vps-web-hosting/references/portfolio-site.md` (expect 3)
`grep -n 'standalone render\|standalone HTML page' /home/ubuntu/.hermes/skills/vps-web-hosting/SKILL.md /home/ubuntu/.hermes/skills/vps-web-hosting/references/portfolio-site.md` (expect no output)
Finish with a short summary and a last line containing exactly ===END===.
