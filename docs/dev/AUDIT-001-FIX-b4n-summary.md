Running the `git diff` and `test-delegate-fallback.sh` verification; waiting for the test run to finish.
### Files changed
- [bug-fix-pipeline.md](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/skills/multi-model-pipeline/references/bug-fix-pipeline.md#L50) — Split Stage 5 `High, Dev` reviewer into brand-new code (`agy-neon`) and existing-file fixes by `agy` (`agy-sonnet` on the diff, or park & ask — `codex` when reset — if `agy-sonnet` authored or is blocked) to match `SKILL.md` §8 and `AGENTS.md`.
- [critique](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/bin/critique#L50) — Added `dev:agy-sonnet` to the `"security, code quality, patterns, defects"` focus case before the `dev:agy*` catch-all.
- [documentation.md](file:///Users/ivanbayu/code/product-workspace-audit-fix/global/standards/documentation.md#L6) — Scoped Notion as canonical only for Product and UX docs (PRD and Product/UX phase docs), with Git canonical for everything else, matching `app-AGENTS.md`.

### Git diff (three target files, against HEAD)
global/bin/critique:
@@ -11,11 +11,11 @@
-    --task)  id="$2"; shift 2 ;;
-    --role)  r="$2"; shift 2 ;;
-    --swap)  swap="$2"; shift 2 ;;
+    --task)  [ $# -ge 2 ] || die "$1 requires a value"; id="$2"; shift 2 ;;
+    --role)  [ $# -ge 2 ] || die "$1 requires a value"; r="$2"; shift 2 ;;
+    --swap)  [ $# -ge 2 ] || die "$1 requires a value"; swap="$2"; shift 2 ;;
     --extra) die "--extra was removed: max 2 critics. Use --swap <alias> to replace one." ;;
-    --only)  only="$2"; shift 2 ;;
+    --only)  [ $# -ge 2 ] || die "$1 requires a value"; only="$2"; shift 2 ;;
@@ -30,8 +30,12 @@
-critics_var="CRITICS_$(echo "$r" | tr '[:lower:]' '[:upper:]')"
-eval "critics=\${$critics_var}"
+case "$r" in
+  product) critics="$CRITICS_PRODUCT" ;;
+  ux)      critics="$CRITICS_UX" ;;
+  dev)     critics="$CRITICS_DEV" ;;
+  *)       die "unknown role '$r' (expected product|ux|dev)" ;;
+esac
@@ -43,7 +47,7 @@
-    dev:codex|dev:agy-neon) echo "security, code quality, patterns, defects" ;;
+    dev:codex|dev:agy-neon|dev:agy-sonnet) echo "security, code quality, patterns, defects" ;;
@@ -53,7 +57,7 @@
-pids=""; outs=""; t0=$(date +%s)
+pids=""; outs=(); t0=$(date +%s)
@@ -77,7 +81,7 @@
-  pids="$pids $!"; outs="$outs $c=$out"
+  pids="$pids $!"; outs+=("$c=$out")
@@ -85,8 +89,8 @@
+  pair="${outs[$i]}"; c="${pair%%=*}"; out="${pair#*=}"
   i=$((i+1))
-  pair="$(echo $outs | cut -d' ' -f$i)"; c="${pair%%=*}"; out="${pair#*=}"

global/skills/multi-model-pipeline/references/bug-fix-pipeline.md:
@@ -45,9 +45,9 @@
-| Medium | `agy-sonnet`, on the diff only, when the fix touched more than one file or any shared component |
+| Medium | `agy-sonnet`, on the diff only, on every Medium fix (if `agy-sonnet` authored the fix or is blocked, park & ask — `codex` when reset) |
 | High, UI | `agy`, on the diff, checking against the pilot or approved artifact (a first pass; the user's Design QA is the real review) |
-| High, Dev | Dev Step 3 review by `agy-neon`, security plus acceptance criteria |
+| High, Dev | Brand-new code: Dev Step 3 review by `agy-neon`, security plus acceptance criteria; existing-file fixes by `agy`: `agy-sonnet` on the diff (park & ask — `codex` when reset — if `agy-sonnet` authored or is blocked) |

global/standards/documentation.md:
@@ -3,7 +3,7 @@
-- **Notion is canonical for each project's PRD and phase docs** (Product → UX → UI → Dev), which live in that project's own Notion space, linked from its root page (the single entry point); git drafts under `<app>/docs/` are working copies, and Notion is canonical once pushed. Phase-doc Notion updates are synced (including the root-page link update) on user's `"push"` after review per `global/standards/app-AGENTS.md` (never auto-pushed or auto-edited before review); merges to the repo's default branch and public portfolio releases still require user approval.
+- **Notion is canonical only for Product and UX docs** (each project's PRD and Product/UX phase docs), which live in that project's own Notion space, linked from its root page (the single entry point); git drafts under `<app>/docs/` are working copies, and Notion is canonical once pushed. Git is canonical for everything else (UI, Dev, code, and decisions). Phase-doc Notion updates are synced (including the root-page link update) on user's `"push"` after review per `global/standards/app-AGENTS.md` (never auto-pushed or auto-edited before review); merges to the repo's default branch and public portfolio releases still require user approval.
@@ -22,4 +22,4 @@
-3. Merging does not trigger portfolio release. If manual Notion edits conflict with Git, Git wins and the conflict is raised to the user (open item: exact conflict policy).
+3. Merging does not trigger portfolio release. On conflict, live Notion wins for Product/UX content and Git wins for everything else (per `global/standards/app-AGENTS.md`); unresolved conflicts are raised to the user.

### Verification
- Ran `bash global/bin/tests/test-delegate-fallback.sh`: `checks passed: 188, failed: 0` / `ALL CASES PASS` (exit 0).

### Open / Not checked
- Skipped items #3, #5, and #6 from [2026-12-04-agy-neon-9.md](file:///Users/ivanbayu/code/product-workspace-audit-fix/docs/dev/critiques/2026-12-04-agy-neon-9.md) as out of scope for this narrow batch, and did not add a dedicated unit test asserting `focus()` output for `dev:agy-sonnet` in `critique` (risk: future edits to `focus()` are not directly covered for `dev:agy-sonnet`).
