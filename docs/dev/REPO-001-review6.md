Now the §1 shape enumeration — extracting `strip_userinfo_print` from the HEAD delegate and running it against every requested shape:
Cross-checking the bash print-time copy against repo-guard's own `strip_userinfo` on the same shapes:
§2 — reading the full `needs_bind_text` to see where `nb_repo` comes from, then running the four slug derivations:
Running the exact derivation code from `needs_bind_text` (delegate lines 222-226) on the four requested origins:
Now §4 — what `repo-guard bind` does with the literal `<slug>`/`<url>` placeholders, plus the one-segment edge:
§3 — real needs-bind run with a space in the workdir, using the worktree's actual `delegate` + `repo-guard`:
Now the single-quote edge — running the printed line verbatim for a path containing `'`:
§5 non-vacuity — running the current test script against the 81573b7 delegate:
My scratch copy is missing support files the delegate needs. Building a fuller probe tree from `git archive`:
§6 — docs vs code. Checking the bot files, SKILL.md rule 10, brief, fix5-summary, and delegate header for stale claims:
Verifying the ambiguous-hint placeholder path (§4 companion):
# REPO-001 — review round 6 (fix commit 7e9fb23)

Date: 2026-11-30 · Reviewer: reviewer pipeline (read-only step) · Verdict at bottom.

## Scope

- Repo: `/home/ubuntu/wt-repo-001`, branch `ivanbayuf/feat-repo-001-repo-guard`.
- HEAD confirmed: `7e9fb23781387477e8ac7c85dffe30fa9fb8adae` (`git rev-parse HEAD`), latest commit `7e9fb23 [REPO-001] fix6: no token in printed bind command; correct slug; quoted values`, parent `81573b7 [REPO-001] No binding never blocks; repo work without one waits`.
- Review diff: `git diff 81573b7..7e9fb23` — 5 files: `docs/dev/REPO-001-brief.md` (6 lines), `docs/dev/REPO-001-fix5-summary.md` (3), `docs/logs/REPO-001.md` (31 appended lines), `global/bin/delegate` (65 added/~2 removed), `global/bin/tests/test-delegate-fallback.sh` (59 added/~6 modified). Read the full diff; all hunks inspected.
- Tree state: branch is ahead of origin by 1. The five diff files in the worktree are byte-identical to 7e9fb23 (delegate md5 `6b54d7fe…`, test script md5 `ce4bd229…`). Uncommitted: `docs/logs/REPO-001.md` has appended log entries, and `docs/dev/REPO-001-fix6-report.md`, `REPO-001-fix6-summary.md`, `REPO-001-review4.md`, `REPO-001-review5.md` are untracked. Nothing in the review scope differs between worktree and HEAD.
- Only `/home/ubuntu/wt-repo-001` was read; `/home/ubuntu/product-workspace` was not touched.

## §1 Is the strip airtight?

`strip_userinfo_print()` is at `global/bin/delegate:168-210`. Arms: scheme arm (`*://*`, delegate:172-189) splits on the first `://`, takes the authority up to the first `/`, and strips the userinfo before the last `@` when it contains a colon (delegate:180-181) or when the lowercased scheme is `http`/`https` (delegate:182-185); SCP arm (`*:@*` without scheme, delegate:191-206) prints only `host:path` when the part before the last `@` contains a colon (delegate:201-203) and the host part is clean (delegate:198-199); otherwise prints unchanged.

Required outputs, from real runs of the function extracted from the 7e9fb23 delegate:

| Input | Printed output |
|---|---|
| `https://user:tok@github.com/acme/app.git` | `https://github.com/acme/app.git` |
| `https://tok@github.com/acme/app.git` | `https://github.com/acme/app.git` |
| `git@github.com:acme/app.git` | `git@github.com:acme/app.git` (unchanged) |
| `ssh://git@github.com:22/acme/app.git` | `ssh://git@github.com:22/acme/app.git` (unchanged) |
| no scheme, no userinfo (`plain/path/no/scheme`) | unchanged |

On `ssh://git@github.com:22/...`: userinfo `git` has no colon and scheme is not http/https, so the userinfo is **retained**. That is fine: `git@` on `ssh://` is a username, not a secret. Same for SCP `user@github.com:acme/app.git` → unchanged (username only). The print-time copy was compared against repo-guard's own `strip_userinfo` (`global/bin/repo-guard:358-383`) on 22 shapes; the outputs are byte-identical (`diff` clean), including port-carrying hosts (`https://user:tok@github.com:8443/...` → `https://github.com:8443/...`), uppercase scheme, and multi-`@` heads.

Secret-bearing inputs, run empirically:

- PAT as password `https://user:tok@…` → stripped.
- PAT as bare username on https, no colon `https://tok@…` → stripped (scheme rule; lowercase comparison catches `HTTPS://user:tok@…` and `HTTPS://tok@…` too — scheme is printed as-is, only compared lowercased).
- `oauth2:` prefix `https://oauth2:tok@…` → stripped (colon rule).
- `ssh://user:tok@github.com:22/…` → stripped (`ssh://github.com:22/acme/app.git`).
- SCP with token `user:tok@host.example:repo.git` → stripped (`host.example:repo.git`); `git:tok@github.com:acme/app.git` → stripped (`github.com:acme/app.git`).
- `ftp://u:p@host/x.git` → stripped (colon rule, scheme-independent).

Remaining retained shapes (all NON-BLOCKING, all identical to the approved repo-guard rule):

- **NON-BLOCKING** — `delegate:183-185`: userinfo without a colon on a non-http/https scheme is retained (`ssh://tok@github.com:22/…` stays). A bare `ssh://` username is conventionally not a secret and GitHub SSH usernames are `git`; identical to repo-guard (`repo-guard:374`). No known leak path.
- **NON-BLOCKING** — `delegate:201-203`: SCP userinfo without a colon is retained (`user@github.com:acme/app.git`). Username only, not a secret; identical to `repo-guard:378-383`.
- **NON-BLOCKING** — `delegate:179-181`: in a multi-`@` authority where an earlier segment has a colon but the final segment does not (`https://user:tok@u2:t2@host/x`), the final no-colon segment survives (`https://t2/x`). Byte-identical to `repo-guard:373-376`; theoretical, no known real shape.

Conclusion: no known secret-bearing shape (PAT as password, PAT as bare https username, `oauth2:` prefix, uppercase scheme, token-in-SCP) reaches the printed line. The strip is airtight for the shapes git actually produces on GitHub.

## §2 Slug correctness

Derivation code run verbatim from `delegate:222-227` (drop `://` scheme, drop userinfo through the last `@`, drop one trailing `/`, split on the last `:` or `/`, strip `.git`, lowercase, other chars → `-`):

| Origin | Derived slug |
|---|---|
| `https://user:tok@github.com/acme/Leak-Test.git` | `leak-test` |
| `git@github.com:acme/app.git` | `app` |
| `ssh://git@github.com:22/acme/My_Repo.git` | `my_repo` |
| `https://github.com/acme/repo/` | `repo` |

Cross-check against repo-guard: `bind` validates `--project` against `SLUG_RE = ^[a-z0-9][a-z0-9._-]*$` (`repo-guard:30`, enforced at `repo-guard:1259-1261`). All four slugs match. The slug is a project label, not the GitHub owner/repo path, so `GH_SLUG_RE` (`repo-guard:1011`) does not apply to it. Proof of accept-and-store: the §3 round-trip run derived `space-repo` from `https://github.com/acme/space-repo.git`, and the real `repo-guard bind` accepted it and stored `active: space-repo` / `projects: space-repo:` with `status: verified`.

Known shape limits (NON-BLOCKING): a one-segment origin (`https://github.com/app.git`) derives a valid slug but `bind` rejects the repo (`repo-guard: cannot parse repo URL: https://github.com/app.git`, exit 6 — run and quoted); a repo name starting with a non-alphanumeric (`.hidden`) derives a slug that `bind` rejects (`repo-guard: invalid project slug: .hidden`, exit 6 — run and quoted). Both fail loudly at bind, never silently.

## §3 Quoting round-trip (real run, G14 fixture shape)

Real needs-bind run with the worktree's own `delegate` + `repo-guard`, workdir `/tmp/q3/wd space` (contains a space), origin `https://github.com/acme/space-repo.git`, profile `nobind` with no binding: exit **9**, stdout:

```
needs binding: profile 'nobind' has no verified repo bound for this checkout, so this edit step did not run.
Run: repo-guard bind --profile 'nobind' --project 'space-repo' --repo 'https://github.com/acme/space-repo.git' --workdir '/tmp/q3/wd space'
nothing was edited; waiting for the binding (no model ran)
```

Model stub was never called (empty calls file). The `Run:` line was then pasted verbatim through `bash -c` (with `repo-guard` on PATH): exit 0, `repo-guard: wrote /tmp/q3/hermes/profiles/nobind/project.yaml` and `bound: space-repo https://github.com/acme/space-repo.git -> /tmp/q3/wd space`. Stored binding has `workdir: /tmp/q3/wd space`, `status: verified`; a follow-up `repo-guard check --profile nobind --workdir '/tmp/q3/wd space'` exits 0. The quoted line parses and round-trips.

Single quote in the path (reported, not demanded): origin workdir `/tmp/q3/wd'quote` prints `--workdir '/tmp/q3/wd'quote'`. Run verbatim: bash errors `unexpected EOF while looking for matching '` — **nothing binds** (no silent wrong workdir; confirmed no `project.yaml` written). A path with two embedded quotes (`/tmp/q3/wd'x'y` → `--workdir '/tmp/q3/wd'x'y'`) makes the shell concatenate to `/tmp/q3/wdxy`; in my probe `repo-guard` then rejected it before binding (`repo-guard: workdir /tmp/q3/wdxy is not a directory`, exit 3). A silent wrong bind would require the concatenated path to be an existing checkout of the same repo — theoretical. Cosmetic; no fix demanded.

## §4 Placeholder path

When slug or URL is empty, `delegate:231-232` prints `<slug>`/`<url>`. Pasting that command cannot create a garbage binding — the guard rejects it (real runs against the 7e9fb23 `repo-guard`):

- `bind --project '<slug>' --repo '<url>' …` → `repo-guard: invalid project slug: <slug>`, exit 6.
- `bind --project app --repo '<url>' …` → `repo-guard: cannot parse repo URL: <url>`, exit 6.
- `check --project '<slug>' …` → `repo-guard: unknown project '<slug>'` plus the `available:` list, exit 2.

The ambiguous-hint line (`delegate:236`) still prints unquoted placeholders by design; same rejections apply. No silent binding is possible.

## §5 Tests

Both suites run at 7e9fb23 in this review:

- `bash global/bin/tests/test-repo-guard.sh` → exit 0; summary line: `48 cases, 0 failed`.
- `bash global/bin/tests/test-delegate-fallback.sh` → exit 0; summary lines: `checks passed: 155, failed: 0` and `ALL CASES PASS` (35 cases).
- `bash -n global/bin/delegate` clean; `python3 -m py_compile global/bin/repo-guard` ok.

Non-vacuity: the current `test-delegate-fallback.sh` was run against the **81573b7** delegate (probe tree built from `git archive 7e9fb23 global` with the 81573b7 delegate swapped in; `orca-kit-lib.sh` and `repo-guard` identical by md5). Result: exit 1, `checks passed: 142, failed: 13`, `FAILURES PRESENT` — and the failures are exactly cases 23 (G3), 30 (G10), 32 (G12), 33 (G13), 34 (G14). All other cases, including all non-guard PIPE-007 cases, pass on 81573b7, consistent with rounds 1-5 approval. The old printed lines quoted from the probe:

- c23 (G3): `Run: repo-guard bind --profile nobind --project wrong-origin --repo https://github.com/acme/wrong-origin.git --workdir …/repo`
- c30 (G10): `Run: repo-guard bind --profile nobind --project needs-bind --repo https://github.com/acme/Needs-Bind.git --workdir …/guard/wd3`
- c32 (G12): `Run: repo-guard bind --profile nobind --project leak-test --repo https://user:tok@github.com/acme/leak-test.git --workdir …/guard/wd4` — the token is in the printed line on 81573b7.
- c33 (G13): `Run: repo-guard bind --profile nobind --project app --repo git@github.com:acme/app.git --workdir …/guard/wd5`
- c34 (G14): `Run: repo-guard bind --profile nobind --project space-repo --repo https://github.com/acme/space-repo.git --workdir …/guard/wd space` (unquoted, so the shell splits it)

Would each fail on 81573b7?

- **G3 (case 23): yes.** Exit-9, sentence, and waiting-line checks still pass; the two updated quoted-value checks (`--profile 'nobind'`, `--workdir '…'`) fail because 81573b7 prints unquoted values.
- **G10 (case 30): yes.** Same reason — the three quoted-value assertions fail against the unquoted 81573b7 output.
- **G12 (case 32): yes.** `token-free repo URL printed` fails (81573b7 prints the credentialed URL), and `no userinfo credentials` fails with `found 'user:tok@'` — the round-5 blocker reproduced. Slug and bind-command checks also fail (unquoted output).
- **G13 (case 33): yes** — but note why. For this fixture (which contains `acme/`), the old derivation already yielded `app` (the old rule split on the last `/`), so the `ck_no "no garbage slug"` check passes even on 81573b7; the case fails on the quoting assertions (`--project 'app'`, `--repo 'git@…'`). The slug fix itself matters for slash-less SCP origins (e.g. `git@github.com:app.git`: old rule → `git-github.com-app`, new rule → `app`; verified by running both derivations). The test is still non-vacuous (fails on 81573b7), but the fixture exercises the quoting change, not the slug change.
- **G14 (case 34): yes.** `workdir is single-quoted` fails (unquoted on 81573b7) and the round-trip check fails (the unquoted value would word-split).

`test-repo-guard.sh` is untouched by this diff and repo-guard is byte-identical (see §7), so no non-vacuity question applies to it.

## §6 Docs match code

Checked all five targets. No BLOCKER.

- `global/bin/delegate:156-164` header: no longer says "no file touched"; now says no model ran, only the task log line was written, the `--out` directory may be created and the prompt file is written. Matches the code (guard block appends one `append_log` entry, writes the prompt, creates `--out` dir, then `exit 9` before any model).
- `docs/dev/REPO-001-fix5-summary.md:30-32`: same correction applied. Matches.
- `docs/dev/REPO-001-brief.md:143-150`: example sentence "so this edit step did not run" matches `delegate:239` verbatim; the sample command is quoted in the same shape the code prints; the placeholder sentence now says "so fill them in before running the command" instead of claiming the bot explains placeholders. The description "the last path segment of the checkout's origin" (brief:150) is a slight simplification of the actual rule (split on the last `:` or `/`, `delegate:226`) for slash-less SCP origins — the delegate comment is exact. Cosmetic, not demanding a change.
- SKILL.md rule 10 (`global/skills/multi-model-pipeline/SKILL.md:162`): "exit 2 becomes exit 9 with the same one-sentence message and bind command (no model runs)" — holds; the first `needs binding:` line is the same sentence shape the bots use, and no model runs before `exit 9`.
- Four bot files (`global/bots/{dev,ui,product,ux}.md:7-8`): "never blocks reading, research, planning or talk" / "stop repo work" wording matches the code (guard only runs for `--edit`, `delegate:246`; exit 2 → 9; 3/4/5 pass through at `delegate:292`). Their `bind --profile <p> --project <slug> --repo <url> --workdir <path>` is an unquoted placeholder template, not a printed command — see NON-BLOCKING note below.
- Grep for `no file touched`, `no files touched`, `file touched`, `blocks the step`, `blocks edits`, `guard blocks` across delegate, the four bots, SKILL.md, the brief and fix5-summary: **no matches**. No remaining overstatement found.

## §7 Regression

- `global/bin/repo-guard` is **byte-identical** at 81573b7, 7e9fb23, and in the worktree: md5 `104fb94ebac9dcd03d34c2ae2391f866` for `git show 81573b7:global/bin/repo-guard`, `git show 7e9fb23:global/bin/repo-guard`, and the worktree file.
- Guard block logic unchanged between 81573b7 and 7e9fb23: the diff touches only the header comment, the new `strip_userinfo_print`, and `needs_bind_text`'s slug derivation and printf. `--no-guard` bypass, profile resolution tuple, fail-closed missing guard (exit 3), the `no binding for profile` filter, exit-0 warning passthrough, `exit 9`, and `exit "$guard_st"` (3/4/5 mismatch pass-through) are all present verbatim at 7e9fb23 (`delegate:246-293`). Suite cases covering 3/4/5 and the exit-2→9 mapping all pass at HEAD.
- Read-only steps never call the guard: the guard block is gated by `if [ "$mode" = edit ]` (`delegate:246`), and G9 (case 29, read-only step outside any git repo) passes at HEAD asserting no `repo-guard` output at all.

## §8 Anything lost?

The diff is additive. Every removed line is a wrong statement being replaced ("no file touched" comment wording, the unquoted printf, the old first-session sentence in the brief, the old placeholder sentence, the old unquoted G3/G10 assertions — tightened, not dropped). No hunk drops a warning, log line, or check that existed at 81573b7: the ambiguous-hint line, the waiting line, the `no binding for profile` filter, and the warning passthrough all remain, and the case count grew 32 → 35 (140 → 155 checks).

## Findings summary

BLOCKER: none.

NON-BLOCKING (no change demanded for this merge):

1. `delegate:183-185` — userinfo without a colon on a non-http/https scheme (`ssh://tok@…`) is retained; not a known secret channel; byte-identical to the approved repo-guard rule (`repo-guard:374`).
2. `delegate:201-203` — SCP userinfo without a colon (`user@host:path`) is retained; username only; identical to `repo-guard:378-383`.
3. `delegate:179-181` — multi-`@` authority with a colon-bearing earlier segment keeps the final no-colon segment; theoretical, identical to `repo-guard:373-376`.
4. `delegate:240-241` — the printed bind line does not quote embedded single quotes in the workdir: one `'` → shell parse error, nothing binds; two `'` → shell concatenation to a different path, which repo-guard then validates and rejects (observed exit 3, `workdir /tmp/q3/wdxy is not a directory`). A silent wrong bind is theoretically possible only if the concatenated path is an existing matching checkout. Cosmetic.
5. `docs/dev/REPO-001-brief.md:150` — "last path segment of the checkout's origin" is a simplification of the actual `last ':' or '/'` split for slash-less SCP origins; the delegate comment (`delegate:222-224`) is exact.
6. `delegate:236` — the ambiguous-hint line still prints unquoted `<slug>` placeholders (deliberate per fix6); pasting is rejected by the guard (`unknown project '<slug>'`, exit 2), so no garbage.
7. `global/bots/*.md:7-8`, SKILL.md:162 — the bind-command template uses unquoted `<p>/<slug>/<url>/<path>` placeholders; it is a template, carries no credentials, and the code that actually prints a command quotes it.

## Verdict

**MERGE 7e9fb23.**

All five round-5 demands are met and verified by execution, not just by reading: the strip is airtight for every secret-bearing shape git produces and byte-identical to repo-guard's rule, the slug derivation is correct and accepted by `bind`, the printed command is single-quoted and round-trips through a real shell into a verified binding, the docs no longer overstate what happens, and all five new/updated test cases fail on 81573b7 (142/13 on the old delegate vs 155/0 on the new). `repo-guard` is frozen and byte-identical; exit-9/3/4/5 semantics and the read-only bypass are unchanged; the diff is purely additive. No numbered change list required.
