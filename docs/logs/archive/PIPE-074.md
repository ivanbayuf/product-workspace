# Task log: PIPE-074

## 2026-12-07 20:00 · dev · claude-opus-5-5 · gem-app fallback after agy
- Read: gemini-app2api repo (CLI code, hosts, auth storage), delegate/orca-kit-lib fallback code
- Did: new alias gem-app (gemini-app-cli, Gemini Neon, bot account): delegate adds it after the last agy model on read-only, non-★ steps with --in files and no web search; inputs attached (-f/-i), no tool loop, no web; one call at a time, 60s gap, 20/day cap (week one), 7-day block on account warnings, GEM_APP_OFF=1 kill switch; refused on --edit. SKILL.md: §1 row, §4 rule, data rule (Gemini Apps Activity off).
- Found: live delegate gem-app call OK (21s); fallback tests 391/0 (new case 69)
- Decided: Ivan: gem-app may take raw research like agy*; stealth over volume (no tools, no web)
- Next: Ivan reviews PR; raise GEM_APP_DAILY_CAP to 60 after a clean week (~2026-12-14)
- Status: in review

## 2026-12-07 21:00 · dev · claude-opus-5-5 · gem-app on Hermes too
- Did: Hermes VPS gets its own bot account (2nd family member): gemini-app-cli@0.1.4 installed and signed in by Ivan (login --remote --accept-terms), auth dir chmod 700; SKILL.md §1 + models.env note "one bot account per machine". No delegate change: it already uses gem-app wherever gemini-app is installed.
- Found: VPS `gemini-app quota` AI Pro; `ask` returned OK, exit 0
- Next: Ivan reviews PR; after merge Hermes pulls main
- Status: in review

## 2026-12-07 21:30 · dev · claude-opus-5-5 · review fixes
- Did: SKILL.md §6 #2 adds gem-app to the Gemini family (it is Neon, so it must not review agy-neon's work); AGENTS.md rule 7 data rule lists gem-app to match SKILL.md.
- Status: in review

## 2026-12-07 22:00 · dev · claude-opus-5-5 · conflict check
- Found: `critique` runs critics directly (not via delegate), so `critique --swap/--only gem-app` would skip pacing and the daily cap. swarm calls delegate per alias (no agy in list, so no gem); review-round fixer is --edit (no gem).
- Did: critique skips gem-app with a note; test-paperwork case added (32/0).
- Status: in review

## 2026-12-07 22:30 · dev · claude-opus-5-5 · web steps + cap 60
- Did: web steps (--web or "search the web") now get gem-app via one `gemini-app search` call, inputs piped as text (skipped with images or >60 KB inputs); daily cap 20 → 60 (Ivan: fallback only). SKILL.md §4 line updated.
- Found: fallback tests 393/0 (case 69: web step uses search, image web step skips); live `gemini-app search` with piped input returned 2 apps with source links.
- Status: in review

## 2026-12-07 23:00 · dev · claude-opus-5-5 · bug check
- Found: (1) `gemini-app search` prints its Sources list after ===END===, and orca-kit-clean cut it, so web steps lost their grounded sources; (2) gem_guard ran before the time-budget check, so a step already out of time used up a gem-app call and its 60s slot.
- Did: search output gets ===END=== moved to the very end (awk, only after a successful call); gem_guard moved after the budget check. Stub run: sources kept, marker ok.
- Status: in review

## 2026-12-07 23:30 · dev · claude-opus-5-5 · 3 bug rounds
- Found: (1) folder/link --in inputs were silently missing from gem-app's answer; (2) "browser" in a step matched the web-search check; (3) gemini-app's default 180s timeout cut long answers before delegate's limit; (4) live web step failed: the shared prompt says "read AGENTS.md / the task log" and gem-app cannot open files, so it gave up.
- Did: folder/link inputs skip gem-app; web check is "browse the web"; --timeout 600 on ask/search; gem-app system instruction (no files, skip read instructions, do the step with what is attached); SKILL.md + models.env setup note.
- Found: live delegate read step OK (23s); live web step OK after fix (38s, 2 apps with links); pacing refused a call 31s after the last one.
- Status: in review

## 2026-12-07 23:50 · dev · claude-opus-5-5 · 3 more bug rounds (no changes)
- Read: delegate fallback build, pool keys, --redacted, round marks, gem_guard order, lock release paths; Linux portability (date -j fallback, awk, wc, -L).
- Found: no new bugs. Live chain with a failing agy stub: agy-neon retried once → gem-app answered (23s); agy-sonnet skipped by its real pool block (until 2026-12-13).
- Status: in review

## 2026-12-07 23:55 · dev · claude-opus-5-5 · merged
- Did: PR #80 merged by Ivan's approval; Mac main pulled (bdd0c46). No souls.json/app-AGENTS.md change, so no soulgen.
- Next: Hermes picks it up on its next `git pull` of main (VPS bot account already signed in); raise nothing else.
- Status: done
