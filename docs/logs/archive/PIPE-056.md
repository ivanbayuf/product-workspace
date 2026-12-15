# Task log: PIPE-056

## 2026-12-06 09:20 · Antigravity (user override: "okay fix it yourself") · Require ≥600s shell-tool timeout for delegate/critique
- Read: `global/standards/app-AGENTS.md`, `global/config/models.env`, `global/bin/orca-kit-lib.sh`
- Did: edited `global/standards/app-AGENTS.md` line 34 in `/Users/ivanbayu/code/.wt-pipe-056` (`dev/pipe-056-shell-timeout` off `main` `74ead96`) to require setting a `≥600s` shell-tool timeout when running `delegate` or `critique` in foreground (matching `DELEGATE_TIMEOUT=600` so Orca's 120s shell default does not kill long runs with `ChildProcess.kill`). Canonical `Orchestrator scope:` line left untouched.
- Checks: `soulgen.py --out-dir /tmp/soulgen-pipe056 --check` 14/14 OK; `/Users/ivanbayu/Library/Python/3.9/bin/pytest global/scripts -q` 63 passed in 7.89s; `git diff -- global/standards/app-AGENTS.md` shows only line 34 changed.
- Decided: open PR for user merge approval (no self-merge).
- Next: user reviews PR and says `merge` to merge to `main` (then run `soulgen.py --platform orca` + `--check`).
- Status: ready for merge

## 2026-12-06 09:20 · Antigravity · close
- PR #56 merged to main with user approval (`global/standards/app-AGENTS.md:34` `≥600s` shell-tool timeout).
- Checks on Mac main: `soulgen.py --platform orca` regenerated 5 role SOULs + `~/.config/opencode/AGENTS.md`; `--check` 6/6 OK; `pytest global/scripts -q` 63 passed.
- Status: done
