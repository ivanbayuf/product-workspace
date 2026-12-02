# REPO-001 fix 6 summary

Branch: `ivanbayuf/feat-repo-001-repo-guard`, base HEAD `81573b7`.
Scope: the required and recommended items from round-5 review (`docs/dev/REPO-001-review5.md`).

## Fixes

1. BLOCKER, token leak in the printed bind command. `needs_bind_text()` in
   `global/bin/delegate` now runs the checkout origin through `strip_userinfo_print()`,
   a print-time copy of `repo-guard`'s `strip_userinfo` rule: for scheme URLs it drops
   everything before the last `@` in the authority when the userinfo has a colon or the
   scheme is http/https; for SCP-style `user@host:path` it strips only when the part
   before the last `@` has a colon, so `git@github.com:acme/app.git` survives unchanged.
   Git config and the remote are not touched.
2. SCP slug derivation. The fallback slug no longer uses the last `/` only. It drops any
   scheme and userinfo, strips a trailing `/`, takes the last `:` or `/` segment, removes
   a trailing `.git`, lowercases, and maps anything outside `[a-z0-9._-]` to `-`.
   Verified: `https://github.com/acme/Needs-Bind.git` -> `needs-bind`,
   `git@github.com:acme/app.git` -> `app`,
   `ssh://git@github.com:22/acme/My_Repo.git` -> `my_repo`,
   `https://user:tok@github.com/acme/leak-test.git` -> `leak-test`.
3. Quoted printed values. The bind line now prints
   `--profile '<p>' --project '<s>' --repo '<r>' --workdir '<w>'` on one line, so a
   workdir with spaces round-trips.
4. Wording alignment. The delegate header comment no longer says "no file touched"; it
   states that no model ran, only the task log line was written, the `--out` directory may
   be created and the prompt file is written. The same overstatement in
   `docs/dev/REPO-001-fix5-summary.md` was corrected. In `docs/dev/REPO-001-brief.md` the
   first-session example now matches delegate's actual sentence ("so this edit step did
   not run"), the example command is quoted, and the placeholder sentence now describes
   reality (placeholders stay, fill them in) instead of claiming the bot explains them.
   `SKILL.md` rule 10's "the same one-sentence message" still holds for the bot and
   delegate paths.

## Tests added (`global/bin/tests/test-delegate-fallback.sh`)

Existing cases were kept and not renumbered. G3 and G10 assertions were updated for the
quoted output (they are the same cases, not new ones). New cases appended:

- G12 (case 32): credentialed `https://user:tok@github.com/acme/leak-test.git` origin and
  no binding. Asserts exit 9, no model, the command prints
  `--repo 'https://github.com/acme/leak-test.git'`, slug `leak-test`, and no `user:tok@`.
- G13 (case 33): SCP origin `git@github.com:acme/app.git`. Asserts slug `app`, no
  `git-github.com-acme-app`, and the plain `git@` URL kept verbatim.
- G14 (case 34): workdir containing a space. Asserts the workdir is single-quoted and the
  quoted value re-parses to the real path.

Case count is now 35 (0-34).

## Suite output (verbatim)

`bash global/bin/tests/test-repo-guard.sh`:

```
48 cases, 0 failed
```

`bash global/bin/tests/test-delegate-fallback.sh`:

```
checks passed: 155, failed: 0
ALL CASES PASS
```

`bash -n global/bin/delegate` and `bash -n global/bin/tests/test-delegate-fallback.sh` are
clean. `global/bin/repo-guard` was not modified.

## Printed command from the credentialed-origin case

```
needs binding: profile 'nobind' has no verified repo bound for this checkout, so this edit step did not run.
Run: repo-guard bind --profile 'nobind' --project 'leak-test' --repo 'https://github.com/acme/leak-test.git' --workdir '/home/ubuntu/.hermes/cache/scratch/opencode/cred.7S3lR2/wd'
nothing was edited; waiting for the binding (no model ran)
```
