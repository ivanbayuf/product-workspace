Now let me read the test script.
All inputs read. Now let me read the remaining sections of repo-guard I haven't seen yet (constants, origin helpers).
I have the full picture. Let me set up a todo list and run the baseline suite before editing.
Baseline is green (36 cases, 0 failed). Now the repo-guard edits, starting with F1.
F1 done. Now F2a (redact_url) and F2b (strip_userinfo).
Now F2c: redact every `github_repo` value at the output paths.
F2c done. Now F3: render_entry_block, split_yaml_comment, yaml_format, parse_scalar.
All repo-guard edits are in. Quick unit-level probe of the changed helpers before updating tests:
All helper probes pass. Now the test script: stub mode for F1, fix vacuous cases 35/36, add cases 37-41.
Now run the full suite and compile check.
41/41 green. Now the brief requires case 35 to be proven non-vacuous against the previous behaviour (depth 2 was not detected and exited 3). Let me prove both revised cases fail against the pre-fix behaviour, using scratch copies (no repo edits).
Case 35 proof done (old: exit 3, new case asserts 5). Now the case 36 non-vacuity proof:
Both proofs hold: case 35 old exit 3 vs new assert 5; case 36 old exit 2 vs new assert 0. Let me clean up the scratch probes and do a final sweep for any remaining unredacted `github_repo` output paths.
All output paths are covered. Quick em-dash check and a look at the task registry to follow the logging/lock rules:
Files claimed. Final verification run:
Suite green. Now the task log entry, then lock release:
## Files changed
- `global/bin/repo-guard`: F1 narrowed `GH_NOT_FOUND_WORDS` (dropped bare `"not found"`; kept `"could not resolve to a repository"`, `"http 404"`; added `"repository not found"`, `"not found: repository"`), so DNS/exec `not found` errors exit 6, not 7. F2a/F2b anchored the SCP userinfo regex on the last `@` in `redact_url` and `strip_userinfo`, and `strip_userinfo` now strips only when userinfo contains a colon or the scheme is https, so `git@host:owner/repo` is stored intact. F2c routes every printed `github_repo` through `redact_url` in `do_check`, `available_entries`, `show` (human + JSON) and `status`. F3: `render_entry_block` re-renders unknown per-slug keys after the fixed fields, `split_yaml_comment` enters quote mode only at index 0, `yaml_format` quotes `- `/`? `/`:` prefixes, and `parse_scalar` keeps leading-zero values as strings.
- `global/bin/tests/test-repo-guard.sh`: F4 fixed vacuous cases 35/36 and added cases 37-41 plus a `hostnotfound` stub mode.
- `docs/logs/REPO-001.md`: step log entry (required by AGENTS.md rule 4). Files were claimed and released via `tasklock.py` (task REPO-001).

## How I verified
- `bash global/bin/tests/test-repo-guard.sh`: `41 cases, 0 failed`, exit 0; `python3 -m py_compile global/bin/repo-guard`: exit 0. New-case output:

```text
ok 35 - workdir two levels above the repo exits 5 as enclosing
ok 36 - all-numeric slug with numeric active resolves and checks clean
ok 37 - gh 'dial tcp: host not found' exits 6, not 7
ok 38 - bind with an @ inside the password stores no token and check exits 0
ok 39 - bind keeps git@ on an SCP repo URL and check still exits 0
ok 40 - pre-existing credentialed github_repo never leaks into check stdout or JSON
ok 41 - 4-space re-render keeps an unknown extra per-slug key

41 cases, 0 failed
```

- Non-vacuity probes on scratch copies (deleted after): case 35 fixture against the previous depth behaviour (`max_depth=2`) exits 3 `not a git checkout` while the new case asserts 5 `encloses git checkout`; case 36 fixture without numeric-`active` coercion exits 2 `ambiguous project` while the new case asserts 0 with `bound: 123 https://github.com/acme/app.git -> ...`.
- 17 direct helper assertions on `redact_url`, `strip_userinfo`, `split_yaml_comment`, `yaml_format`, `parse_scalar` all passed; grep confirms no em dashes in either edited file.

## Left open
- Per review2 item 8, cases 29/30 still cover round-1 gaps rather than fix1 changes (out of scope for this brief). Reviewer items on inline comments attached to `projects:`/slug lines were noted in review2 but are not in the brief's fix list. No commit or push, per instructions; `repo-guard` and the test script remain untracked in the working tree.
