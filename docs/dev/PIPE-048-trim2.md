## Files changed

- [global/standards/app-AGENTS.md](file:///home/ubuntu/code/worktrees/pipe-048-trim-rules/global/standards/app-AGENTS.md) — compressed Loop-1 prose across Header, Roles, Notion structure, Every step, Never, and Context and tokens (`1410` orig → `1347` Loop-1 → `1238` words) while preserving items 37–101, literal `delegate`/`critique` rules, Notion page names/log/traceability/template rules, merge one-step rule, and byte-identical `Orchestrator scope:` line.
- [AGENTS.md](file:///home/ubuntu/code/worktrees/pipe-048-trim-rules/AGENTS.md) — compressed Intro, Layout (converted ASCII tree to compact bullets), Branches, Checkout and worktrees, Changing product-workspace, and Rules 1–12 (`816` orig → `757` Loop-1 → `705` words) while preserving items 1–36, Rules 1–12 numbering, item 12 meaning, To-Do Bot exception, and merge one-step rule.

## Verification

1. **Word counts (`wc -w .orig-app-AGENTS.md global/standards/app-AGENTS.md .orig-AGENTS.md AGENTS.md`, exit 0):**
   ```text
   1410 .orig-app-AGENTS.md
   1238 global/standards/app-AGENTS.md
   816 .orig-AGENTS.md
   705 AGENTS.md
   ```
2. **Canonical `Orchestrator scope:` line sha256 check (exit 0):**
   `scope_sha256: 0f4a1a7f9efc2e90fac11827012b4f7c1aff8d9b86b06abf076eeaa5afae1d4a` (matches expected hash byte-identically, including leading spaces and trailing newline).
3. **Hermes SOUL render (`python3 global/scripts/soulgen.py --platform hermes --out-dir /tmp/soulgen-048-render2`, exit 0):**
   Wrote all 8 files under `/tmp/soulgen-048-render2/hermes/{default,general,portfolio,dadjoke,heartbreak,ielts,meeting-transcriber,todo}/SOUL.md`.
4. **Test suite (`python3 -m pytest global/scripts -q`, exit 1):**
   `Pytest: 61 passed, 1 failed in 2.74s` — pre-existing failure in `TasklockDefaultStoreTest.test_nongit_fallback_creates_tasklocks_json` (`global/scripts/test_tasklock.py:275`, `AssertionError: False is not true`), identical to the Loop-1 baseline.
5. **Orca SOUL drift check (`python3 global/scripts/soulgen.py --platform orca --check`, exit 1):**
   Reported pre-existing `DRIFT` on `/home/ubuntu/.orca/bots/*/SOUL.md` relative to the repo templates/manifest (identical baseline drift).
6. **Bad-input checks:**
   - `soulgen.extract_canon_scope_line(Path("/dev/null"))` raised `ValueError: /dev/null: expected exactly 1 line starting with 'Orchestrator scope:', found 0`.
   - `python3 global/scripts/soulgen.py --platform invalid` exited `2` with `soulgen.py: error: argument --platform: invalid choice: 'invalid' (choose from 'all', 'orca', 'hermes')`.

## Open items

- Only `AGENTS.md` and `global/standards/app-AGENTS.md` were modified; changes are uncommitted on `dev/pipe-048-trim-rules` for review and behavior testing.
- Pre-existing `test_nongit_fallback_creates_tasklocks_json` failure and `/home/ubuntu/.orca/bots/` drift were left untouched per task scope.
