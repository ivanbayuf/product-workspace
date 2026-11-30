## Verdict

FIX-FIRST: B1, B3, and B5 are fixed, but four small defects remain before merge (over-broad `"not found"` classifier in `gh_repo_view`, credential leakage on pre-existing `project.yaml` values and `@`-in-password SCP URLs, 4-space re-render dropping extra keys, and two vacuous new tests in cases 35 and 36).

## Findings table

| id | item | status | file:line | severity |
|---|---|---|---|---|
| 1 | B1 push-URL bypass (`--all`, `--push --all`, shared helpers across check/bind/duplicates) | VERIFIED FIXED | `global/bin/repo-guard:406-443, 473, 749-751, 1036-1037` | none |
| 2 | B2 `gh_repo_view` (host, slug regex, `nameWithOwner`, JSON check, 6 vs 7 error classification) | PARTLY FIXED | `global/bin/repo-guard:950-1014` | should-fix |
| 3 | Credentials stripped from stored `github_repo` and absent from `project.yaml`, stdout/JSON, and duplicate listing | PARTLY FIXED | `global/bin/repo-guard:318-346, 687, 754-780, 798, 1231` | should-fix |
| 4 | `git_branch` on unborn HEAD and cross-project branch warning | VERIFIED FIXED | `global/bin/repo-guard:368-377, 577-592` | none |
| 5 | YAML inline comments, 4-space normalization, numeric quoting, all-numeric `active` | PARTLY FIXED | `global/bin/repo-guard:85-138, 169-193, 252-253, 851-885` | should-fix |
| 6a | `bind --pending` refuses existing verified slug without `--force` | VERIFIED FIXED | `global/bin/repo-guard:1207-1213` | none |
| 6b | `cmd_bind` returns post-write `do_check` exit code | VERIFIED FIXED | `global/bin/repo-guard:1268-1270` | none |
| 6c | `show --json` emits JSON error object on unknown `--project` | VERIFIED FIXED | `global/bin/repo-guard:1384-1398` | none |
| 6d | `expanduser` in `gather_warnings` and `find_workdir_conflict` | VERIFIED FIXED | `global/bin/repo-guard:615, 1057` | none |
| 6e | Enclosing workdir at depth 2+ returns exit 5 | VERIFIED FIXED | `global/bin/repo-guard:380-398, 722-728` | none |
| 6f | Single `all_bound_projects()` call in `gather_warnings` | VERIFIED FIXED | `global/bin/repo-guard:580, 584, 609` | none |
| 6g | No second `project.yaml` read in `cmd_check` | VERIFIED FIXED | `global/bin/repo-guard:682-684, 1079-1123` | none |
| 7 | Regression hunt (host guard, `gh` classifier, 2-space re-render, YAML edge cases, `resolve_project`, exit codes) | PARTLY FIXED | `global/bin/repo-guard:101, 127, 252-253, 327, 343, 875, 881-885, 953` | should-fix |
| 8 | Test quality (14 new cases, keyed `gh` stub, stdout-only `assert_has`, committed `make_repo`, vacuous cases) | PARTLY FIXED | `global/bin/tests/test-repo-guard.sh:45, 85-90, 152, 699-745, 835-853` | should-fix |

Notes on verified items:
- Item 1: `origin_urls` (`406-415`) collects `--all` and `--push --all`; `origin_mismatch` (`418-433`) is shared by `do_check` (`751`) and `validate_bind_workdir` (`1037`), and `origin_has_canon` (`436-443`) is used by `scan_duplicates` (`473`). All three call sites share `origin_urls` and cannot drift.
- Item 2: Host check (`966-970`), pre-`gh` slug regex (`955, 972-973`), case-insensitive `nameWithOwner` (`1008-1014`), and non-JSON / non-dict JSON on exit 0 (`1002-1007`) all work. However, `"not found"` in `GH_NOT_FOUND_WORDS` (`953`) is too broad and turns non-repo failures (`dial tcp: host not found`, `executable file not found in $PATH`) into exit 7 instead of exit 6.
- Item 3: Standard HTTPS/SSH URLs passed to `bind` have userinfo stripped before storage (`1231`), and `.git/config` `origin` URLs are redacted in `do_check` (`750, 757`). Two gaps remain: (a) `do_check` (`687, 754, 773, 780, 798`) never redacts `repo` read from `project.yaml`, so a pre-existing or hand-edited credentialed `github_repo` leaks into `check` stdout/JSON and the duplicate listing; (b) the SCP regex `r"^(?:[^@/]+@)([^:/]+):(.+)$"` in `redact_url` (`327`) and `strip_userinfo` (`343`) stops at the first `@` while `[^:/]+` accepts `@`, so `user:p@ssSECRET@github.com:acme/app.git` persists and prints `ssSECRET@github.com:acme/app.git`.
- Item 4: `git_branch` (`368-377`) calls `git symbolic-ref --short -q HEAD` before `rev-parse --verify -q HEAD`, fixing unborn HEAD reporting and firing the cross-project branch warning (`584-592`).
- Item 5: Standard unquoted inline comments, quoted `#`, 4-space normalization of the 6 `ENTRY_FIELDS`, numeric quoting, and multi-project `active: 123` work. Edge-case gaps: mid-string quotes in `split_yaml_comment` (`101`), inline comments on `projects:` or slug lines (`169-193`), dropped extra keys/comments on 4-space re-render (`252-253, 881-885`), unquoted `"- foo"` (`875`), and unquoted leading-zero `active: 0123` (`127, 138`).
- Item 6: All seven sub-items verified. Note `find_child_repo` (`380-398`) checks `depth >= max_depth` before testing `.git`, so `max_depth=6` catches depths 1 through 5 (depth 6 exits 3).
- Item 8: `gh` stub keys on `$3` (`test-repo-guard.sh:45`), `assert_has` checks `$OUT` only (`85-90`), and `make_repo` commits an initial empty commit (`152`). New cases that pass against the OLD code:
  - Case 35 (`test-repo-guard.sh:835-844`): creates `repo="$base/wd/level/app"` and binds `"$base/wd/level"` (depth 1, not depth 2; `"$base/wd"` would be depth 2). Vacuous for depth 2+.
  - Case 36 (`test-repo-guard.sh:846-853`): writes only one slug (`123`). Even when old `active: 123` failed `active in projects` as `int(123)`, `resolve_project` fell through to `len(projects) == 1` and exited 0. Vacuous for numeric `active` resolution.
  - Cases 29 and 30 (`test-repo-guard.sh:699-745`): all 9 normalization forms and both `check` negatives (`app-extra`, `gitlab.com`) already passed against the old code (they close round-1 coverage gaps rather than testing fix1 code changes; neither tests the `rsplit("@")` change or `bind` rejecting `gitlab.com`).

## Evidence

### Existing suite

Command:
```bash
bash /home/ubuntu/product-workspace/global/bin/tests/test-repo-guard.sh
```
Output (tail):
```text
ok 23 - mismatched remote.origin.pushurl exits 3 and names the push URL
ok 24 - pushInsteadOf rewriting the push URL to another repo exits 3
ok 25 - bind with a token in --repo stores no userinfo and check still exits 0
ok 26 - gh stub returning a mismatched nameWithOwner makes bind exit 7 and write nothing
ok 27 - gh network failure exits 6, not 7
ok 28 - gh printing garbage JSON on exit 0 makes bind exit 6
ok 29 - URL normalization matrix all match a https binding
ok 30 - similar repo name and foreign host must not match a https binding
ok 31 - inline comments on unquoted scalars parse and check exits 0
ok 32 - binding a second slug into a 4-space file normalizes it and both check clean
ok 33 - --pending over an existing verified slug refuses without --force
ok 34 - unborn duplicate repo reports its real branch name
ok 35 - workdir two levels above the repo exits 5 as enclosing
ok 36 - all-numeric slug with numeric active resolves and checks clean

36 cases, 0 failed
```

### Adversarial verification probes (mktemp fixtures)

Ran read-only Python probe scripts against `/home/ubuntu/product-workspace/global/bin/repo-guard` using isolated `HOME`, `HERMES_HOME`, `GIT_CONFIG_NOSYSTEM=1`, and a sentinel-writing stub `gh` under `mktemp -d`. Real outputs:

Item 1 (pushurl, pushInsteadOf, multi-fetch/multi-push, bind, duplicate via pushurl):
```text
1a check pushurl: 3 repo-guard: origin push URL does not match bound repo: expected https://github.com/acme/app.git, actual https://github.com/acme/evil.git
1b bind pushurl: 3 repo-guard: workdir origin push URL is https://github.com/acme/evil.git, expected github.com/acme/app
1c check pushInsteadOf: 3 repo-guard: origin push URL does not match bound repo: expected https://github.com/acme/app.git, actual https://github.com/evil/app.git
1c bind pushInsteadOf: 3 repo-guard: workdir origin push URL is https://github.com/evil/app.git, expected github.com/acme/app
1d check multi-fetch: 3 repo-guard: origin fetch URL does not match bound repo: expected https://github.com/acme/app.git, actual https://github.com/evil/app.git
1e check multi-push: 3 repo-guard: origin push URL does not match bound repo: expected https://github.com/acme/app.git, actual https://github.com/evil/app.git
1f dup via pushurl: 4 repo-guard: duplicate clone of https://github.com/acme/app.git at .../b1_duproot/sneaky (branch main)
```

Item 2 (host check, flag injection, `nameWithOwner`, JSON, `gh` error classification):
```text
2a non-github host: 6 gh_called= False repo-guard: bind validates github.com repositories only; host is gitlab.com
2b slug 'https://github.com/-R/evil.git': 6 gh_called= False repo-guard: invalid GitHub repository slug: -R/evil
2b slug 'https://github.com/--help/foo.git': 6 gh_called= False repo-guard: invalid GitHub repository slug: --help/foo
2b slug 'https://github.com/acme/app/tree/main': 6 gh_called= False repo-guard: invalid GitHub repository slug: acme/app/tree/main
2d case-insensitive match: 0 repo-guard: wrote .../p2d/project.yaml
bound: app https://github.com/acme/app.git -> .../b2_repo
2 mode=mismatch: rc=7 stderr=repo-guard: gh repo view returned 'acme/other' for acme/app, expected the bound repository
2 mode=nullname: rc=7 stderr=repo-guard: gh repo view returned '(none)' for acme/app, expected the bound repository
2 mode=listjson: rc=6 stderr=repo-guard: gh returned invalid JSON for acme/app
2 mode=badjson: rc=6 stderr=repo-guard: gh returned invalid JSON for acme/app
2 mode=http500: rc=6 stderr=repo-guard: gh repo view failed for acme/app: HTTP 500: Internal Server Error
2 mode=auth: rc=6 stderr=repo-guard: gh is not authenticated; run gh auth login
2 mode=notfound_real: rc=7 stderr=repo-guard: gh cannot see repository acme/app
2 mode=hostnotfound: rc=7 stderr=repo-guard: gh cannot see repository acme/app
2 mode=execnotfound: rc=7 stderr=repo-guard: gh cannot see repository acme/app
```

Item 3 (credentials stripping, redaction, pre-existing `project.yaml`, SCP `@` in password, `git@`):
```text
3a bind rc: 0 ... leaks_in_yaml: False
3b check --json: 0 leaks: False {"ok": true, "code": 0, ..., "repo": "https://github.com/acme/app.git", ..., "origin": "https://github.com/acme/app.git", ...}
3b2 mismatch cred w/@: 3 leaks: False {"ok": false, "code": 3, ..., "origin": "https://github.com/acme/evil.git", ..., "message": "origin fetch URL does not match bound repo: expected https://github.com/acme/app.git, actual https://github.com/acme/evil.git"}
3c preexisting check: 0 leaks: True bound: app https://carol:ghp_OLDSECRET@github.com/acme/app.git -> .../b3_dup_scan/app
3c preexisting dup: 4 leaks: True repo-guard: duplicate clone of https://carol:ghp_OLDSECRET@github.com/acme/app.git at .../b3_dup_scan/app2 (branch main)
Probe A (SCP @ in pass): rc= 0
  stdout: repo-guard: wrote .../pa/project.yaml
bound: app ssSECRET@github.com:acme/app.git -> .../scp_at
  yaml github_repo: ['    github_repo: ssSECRET@github.com:acme/app.git']
Probe B (SCP @ in .git/config): rc= 3 leaks= True {"ok": false, "code": 3, ..., "origin": "ssSECRET@github.com:acme/evil.git", ...}
Probe F (bind git@): bind_rc= 0 check_rc= 0
  yaml: ['    github_repo: github.com:acme/app.git']
```

Item 4 (unborn cross-project branch warning and detached HEAD):
```text
4a unborn cross-project warn: 0 "repo-guard: warning: current branch 'proj-b' matches bound project 'proj-b' on profile 'p4'\nbound: proj-a https://github.com/acme/proj-a.git -> .../b4_a\n"
4b detached warn: 0 'repo-guard: warning: workdir is on a detached HEAD\nbound: det https://github.com/acme/det.git -> .../b4_det\n'
```

Item 5 and 7 (YAML comments, 4-space re-render, CRLF, numeric `active`, `yaml_format`):
```text
5a quoted/comments: 0 feat#1 # keep "it's # fine"
5d apostrophe unquoted: 0 "Ivan's script # comment"
5e1 comment on projects:: 6 repo-guard: unreadable binding .../p5e1/project.yaml at line 3
5e2 comment on slug:: 6 repo-guard: unreadable binding .../p5e2/project.yaml at line 3
5g 4-space rerender rc: 0 (quoted values and default_branch: "" preserved; "# top comment", "# block comment", and "notes: keep-this-extra-key" dropped)
5h CRLF check/bind/recheck: 0 0 0 has_crlf_after= False
5i numeric active (2 projects): 0 bound: 123 https://github.com/acme/n1.git -> .../b5i_1
5i0 leading-zero active (2 projects): 2 repo-guard: ambiguous project, pass --project <slug>
Probe C (numeric bind): rc= 0 -> active: "123", default_branch: "456"
Probe D (dash-space branch): rc= 0 -> line: ['    default_branch: - foo'], PyYAML safe_load FAILED: sequence entries are not allowed here
```

Item 6 and 7 (`cmd_bind` rc, `show --json`, `expanduser`, depth 1-6 enclosing, `resolve_project` precedence):
```text
6b bind w/ dup in ~/apps: 4 'repo-guard: wrote .../p6b/project.yaml\nrepo-guard: duplicate clone of https://github.com/acme/dupapp.git at .../home/apps/dup-app-copy (branch main)\n'
6c show --json unknown: 2 {"ok": false, "code": 2, "profile": "p5i", "binding": ".../p5i/project.yaml", "message": "unknown project 'missing'", "available": ["123", "other"]}
6d find_workdir_conflict tilde: 8 repo-guard: workdir .../home/myrepo is already bound to project 't1' on profile 'p6d_a'; use --force
6d gather_warnings tilde: 0 "...\nrepo-guard: warning: workdir .../home/myrepo is also bound to project 't1' on profile 'p6d_a'\nbound: t2 ..."
6e enclosing depth=2: rc=5 out=repo-guard: workdir .../d2 encloses git checkout .../d2/l0/l1; bind the checkout root
6e enclosing depth=5: rc=5 out=repo-guard: workdir .../d5 encloses git checkout .../d5/l0/l1/l2/l3/l4; bind the checkout root
6e enclosing depth=6: rc=3 out=repo-guard: workdir .../d6 is not a git checkout
7 prec active>cwd: 0 bound: pa ...
7 prec env>active: 0 bound: pb ...
7 prec flag>env: 0 bound: pc ...
```

## Regression risks found

- `global/bin/repo-guard:950-954, 992-993` (`GH_NOT_FOUND_WORDS` over-broad `"not found"`): Any non-repo `gh` error containing `"not found"` (for example `dial tcp: host not found` or `exec: "ssh": executable file not found in $PATH`) exits 7 (`EXIT_GH_REPO`) instead of 6 (`EXIT_ENV`).
- `global/bin/repo-guard:327-329, 343-345` (SCP regex in `redact_url` and `strip_userinfo`): `^(?:[^@/]+@)([^:/]+):(.+)$` strips only up to the first `@`, leaking the remainder of userinfo (`ssSECRET@github.com:acme/app.git`) into `project.yaml`, stdout, and JSON when an SCP URL contains `@` in the userinfo.
- `global/bin/repo-guard:687, 754-780, 798, 485-487, 1419, 1442, 1466` (unredacted `repo` from `project.yaml`): `entry.get("github_repo")` is never passed through `redact_url` before output, so a pre-existing or hand-edited credentialed `github_repo` leaks raw tokens in `check` stdout/JSON, duplicate listings, `show`, and `status`.
- `global/bin/repo-guard:343-345` (`strip_userinfo` strips `git@` on SSH binds): `bind --repo git@github.com:acme/app.git` stores `github_repo: github.com:acme/app.git` (and `ssh://git@...` stores `ssh://github.com/...`). `repo-guard check` still exits 0, but the stored value is no longer a valid GitHub SSH clone URL because `git@` is required by GitHub SSH.
- `global/bin/repo-guard:252-253, 881-885` (4-space re-render data loss): Re-rendering a non-2-space binding calls `render_entry_block`, which emits only `ENTRY_FIELDS`, silently dropping any extra per-slug keys (e.g. `notes:`) and block/inline comments. (Quoted values, `default_branch: ""`, and CRLF files survive cleanly.)
- `global/bin/repo-guard:101-102, 169-193` (inline comment edge cases): `split_yaml_comment` enters quote mode on a mid-string quote (`verified_by: Ivan's script # comment` keeps `# comment`), and `parse_binding` raises exit 6 on inline comments attached to `projects: # ...` or `  app: # ...`.
- `global/bin/repo-guard:875` (`yaml_format` indicator prefix): Checks `text in ("-", "?", ":")` instead of `text.startswith(("- ", "? ", ": "))`, so `--default-branch "- foo"` emits unquoted `default_branch: - foo`, which fails `yaml.safe_load`.
- `global/bin/repo-guard:127, 138` (leading-zero numeric `active`): Hand-written unquoted `active: 0123` parses via `int("0123") -> 123` and `_slug_text` returns `"123"`, failing lookup against slug `"0123"` (bindings written by `bind` are unaffected because `yaml_format` quotes `"0123"`).
- `resolve_project` precedence (`500-534`) and non-zero exit code propagation (`1123, 1270, 1498`): no regressions found.

## Remaining gaps

1. `global/bin/tests/test-repo-guard.sh:835-853`: Fix vacuous cases 35 and 36 so they actually fail on the pre-fix code (case 35 must bind `"$base/wd"` two levels above `"$base/wd/level/app"`; case 36 must include at least two slugs so `active: 123` resolution is exercised instead of single-slug fallback).
2. `global/bin/repo-guard:953`: Remove bare `"not found"` from `GH_NOT_FOUND_WORDS` (use specific repo-missing signatures such as `"could not resolve to a repository"`, `"http 404"`, `"repository not found"`) so DNS/system `"not found"` errors exit 6.
3. `global/bin/repo-guard:327, 343, 687`: Anchor the SCP userinfo regex to the last `@` (`^.+@([^@:/]+):(.+)$`) in `redact_url` and `strip_userinfo`, and apply `redact_url` when printing `repo` in `do_check` (including duplicate listings) so pre-existing credentialed bindings cannot leak tokens to stdout or JSON.
4. `global/bin/repo-guard:881-885, 101`: Preserve unknown extra keys when `render_entry_block` re-renders a non-2-space binding, and start quote mode in `split_yaml_comment` only when the quote is at index 0.
