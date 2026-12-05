## Files changed

- [AGENTS.md](file:///home/ubuntu/code/worktrees/pipe-048-trim-rules/AGENTS.md) — tightened phrasing in Intro, Layout, and Rules 2, 4, 5, 9, 10, 11 (816 → 757 words) while preserving all 36 rules from [PIPE-048-rules.md](file:///home/ubuntu/code/worktrees/pipe-048-trim-rules/docs/dev/PIPE-048-rules.md), Rules 1–12 numbering, branch/worktree/Dev-triage rules, merge one-step rule, and To-Do Bot exception.
- [app-AGENTS.md](file:///home/ubuntu/code/worktrees/pipe-048-trim-rules/global/standards/app-AGENTS.md) — tightened phrasing in Header, Notion prose rules, Every step 1/4, and Never bullets (1410 → 1347 words) while preserving all 65 rules (items 37–101), byte-identical `Orchestrator scope:` line (960 chars, 3 leading spaces), Notion tree/rules, merge one-step rule, and Context & tokens.

## Verification

1. Word counts (`wc -w AGENTS.md global/standards/app-AGENTS.md`, exit 0):
   `757 AGENTS.md`
   `1347 global/standards/app-AGENTS.md`
   `2104 total`
2. Orca SOUL check (`python3 global/scripts/soulgen.py --platform orca --check`, exit 1):
   Reported `DRIFT` on `/home/ubuntu/.orca/bots/*/SOUL.md` — identical pre-existing VPS vs. local `~/.orca/bots` drift already present on untouched HEAD before any edit (exit 1 baseline), not caused by this change; canonical `Orchestrator scope:` line in `app-AGENTS.md` verified byte-identical (960 chars, 3 leading spaces) to `.orig-app-AGENTS.md`.
3. Hermes SOUL render (`python3 global/scripts/soulgen.py --platform hermes --out-dir /tmp/soulgen-048-render`, exit 0):
   Wrote all 8 Hermes `SOUL.md` files (`default`, `general`, `portfolio`, `dadjoke`, `heartbreak`, `ielts`, `meeting-transcriber`, `todo`); `diff -rq` against baseline `/tmp/soulgen-048-baseline` confirmed `HERMES DIFF: IDENTICAL`.
4. Test suite (`python3 -m pytest global/scripts -q`, exit 1):
   `Pytest: 61 passed, 1 failed in 2.56s` — `TasklockDefaultStoreTest.test_nongit_fallback_creates_tasklocks_json` (`global/scripts/test_tasklock.py:275`, `AssertionError: False is not true`), identical pre-existing failure also present on untouched HEAD (`61 passed, 1 failed in 2.80s`).
5. Bad-input check (`python3 global/scripts/soulgen.py --platform bogus`, exit 2):
   `usage: soulgen.py [-h] [--platform {all,orca,hermes}] [--check] [--out-dir OUT_DIR]`
   `soulgen.py: error: argument --platform: invalid choice: 'bogus' (choose from 'all', 'orca', 'hermes')`

## Open items & scope notes

- Did not reach the aspirational ~450 / ~700 word targets because keeping all 101 mandatory rules in [PIPE-048-rules.md](file:///home/ubuntu/code/worktrees/pipe-048-trim-rules/docs/dev/PIPE-048-rules.md) without dropping paths, flags, model names, or changing meaning leaves ~757 / ~1347 words as the lossless floor.
- Skipped modifying any files outside the two targets (so the pre-existing `test_tasklock.py` failure and `~/.orca/bots` drift remain untouched), and left changes uncommitted on `dev/pipe-048-trim-rules` for review.
