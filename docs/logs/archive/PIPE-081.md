# Task log: PIPE-081

## 2026-12-08 · dev · claude-opus-5-5 · gem-app always uses `ask`
- Found: `gemini-app search` refuses prompts over 16 KB (PIPE-079). Three live tests showed `gemini-app ask` searches the web by itself, with real, current source links, including with a 30 KB attachment and delegate's "cannot run tools" note. `ask` takes up to 4 MB and images. Its answers carry `[span_N](start_span)` markers.
- Did: delegate always runs `gemini-app ask` for gem-app. Removed the search branch (stdin piping, 16 KB check, no-images-on-web rule, ===END=== reordering). Web steps still need no `--in` files, and Product/UX web steps still need `--redacted`. Span markers are stripped from the answer. SKILL.md gem-app line and test case 69 updated.
- Decided: Ivan: "go" (2026-12-08).
- Status: in review

## 2026-12-08 · dev · claude-opus-5-5 · merged
- Did: PR #87 merged on Ivan's "merge"; Mac main pulled. No souls/app-AGENTS/skills-vendor change, so no soulgen or skills-link. Hermes pulls itself.
- Status: done
