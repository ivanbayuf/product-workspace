#!/usr/bin/env bash
# Offline tests for Stage 2 — Framework Refinement (frozen proposal v1.1).
# Covers: models.env metadata + the single availability-aware cross-provider resolver, metadata-driven G3,
# delegate passive telemetry, swarm default profile / replacement / slot-preserving resume / muse-app sequential
# guard, and post-fallback G6 author tracking in critique and delegate --review-of.
# Zero live model calls, zero network, zero quota consumption (DELEGATE_TEST_RUN stubs and a fake delegate).
#
# Run: bash global/bin/tests/test-stage2-pipeline.sh
set -u

HERE="$(cd "$(dirname "$0")" && pwd)"
WT="$(cd "$HERE/../../.." && pwd)"
LIB="$WT/global/bin/orca-kit-lib.sh"
DELEGATE="$WT/global/bin/delegate"
CRITIQUE="$WT/global/bin/critique"
SWARM="$WT/global/bin/swarm"
SB="$WT/.scratch/stage2-tests"

HOLD_PIDS=""
cleanup() { for hp in $HOLD_PIDS; do kill "$hp" 2>/dev/null; done; rm -rf "$SB"; }
trap cleanup EXIT; [ -n "${KEEP_SB:-}" ] && trap - EXIT
trap 'exit 130' INT TERM HUP
hold_start() { sleep 300 & HOLD=$!; HOLD_PIDS="$HOLD_PIDS $HOLD"; }   # a live PID to hold a lock
hold_stop()  { kill "$HOLD" 2>/dev/null; wait "$HOLD" 2>/dev/null; }

PASS=0; FAIL=0
say()  { printf '%s\n' "$*"; }
fail() { FAIL=$((FAIL + 1)); say "  FAIL: $*"; }
ck()   { if [ "$2" = "$3" ]; then PASS=$((PASS + 1)); say "  ok   $1"
         else fail "$1 (expected [$2], actual [$3])"; fi; }
ck_has() { case "$3" in *"$2"*) PASS=$((PASS + 1)); say "  ok   $1" ;;
           *) fail "$1 (missing '$2')" ;; esac; }
ck_no()  { case "$3" in *"$2"*) fail "$1 (unexpected '$2')" ;;
           *) PASS=$((PASS + 1)); say "  ok   $1" ;; esac; }

rm -rf "$SB"; mkdir -p "$SB/repo/docs/logs" "$SB/repo/docs/ux" "$SB/repo/docs/dev" "$SB/repo/out" "$SB/bin"
( cd "$SB/repo" && git init -q -b feat/test-branch && git config user.email t@t.test && git config user.name t && echo init > README.md && git add -A && git commit -qm init )
NOW=1800000000

# lib probe: runs a snippet with the lib loaded, subscriptions profile, test KIT_HOME.
lib_sh() { # <kit> <snippet> [VAR=value ...]
  k="$1"; sn="$2"; shift 2
  env -u ORCA_KIT_HOME -u MODEL_PROFILE ORCA_KIT_PROFILE="${PROFILE:-subscriptions}" KIT_HOME="$k" DELEGATE_TEST_RUN=1 \
    DELEGATE_NOW_EPOCH="$NOW" "$@" bash -c '. "$1"; '"$sn" _ "$LIB"
}

# Stub model for delegate (DELEGATE_TEST_RUN): plan file per alias = ok | quota:<msg> | temp:<msg>.
STUB="$SB/stub.sh"
cat > "$STUB" <<'EOS'
#!/usr/bin/env bash
alias_name="$1"; out="$2"
printf '%s\n' "$alias_name" >> "$STUB_CALLS"
mode="ok"
[ -f "$STUB_PLAN/$alias_name" ] && IFS= read -r mode < "$STUB_PLAN/$alias_name"
case "$mode" in
  ok)      printf '# done\n\nThe step was completed by %s.\n\n===END===\n' "$alias_name" > "$out" ;;
  pass)    printf '## Issues\nNone.\n## Confidence\nHigh.\nVERDICT: pass\n===END===\n' > "$out" ;;
  quota:*) printf '%s\n' "${mode#quota:}" >&2; exit 1 ;;
  temp:*)  printf '%s\n' "${mode#temp:}" >&2; exit 1 ;;
  setup:*) printf '%s\n' "${mode#setup:}" >&2; exit 78 ;;
  list:*)  printf '%b\n' "${mode#list:}" > "$out" ;;
  *)       printf 'stub: bad mode %s\n' "$mode" >&2; exit 2 ;;
esac
EOS
chmod +x "$STUB"

new_case() { d="$SB/c$1"; rm -rf "$d"; mkdir -p "$d/plan" "$d/kit"; : > "$d/calls"; printf '%s\n' "$d"; }
plan()  { printf '%s\n' "$2" > "$1/plan/$3"; }          # <dir> <mode> <alias>
note()  { printf '%s=%s|%s\n' "$3" "$2" "$4" >> "$1/kit/model-blocks.env"; }  # <dir> <epoch> <pool> <taker>
calls_of() { tr '\n' ' ' < "$1/calls" | sed 's/ *$//'; }
run_d() { # <dir> <delegate args...>  (subscriptions profile unless PROFILE is set)
  d="$1"; shift
  ( cd "$SB/repo" &&
    env -u ORCA_KIT_HOME -u MODEL_PROFILE -u HERMES_PROFILE -u REPO_GUARD_PROJECT -u ORCA_AGENT_SESSION_ID \
        ORCA_KIT_PROFILE="${PROFILE:-subscriptions}" KIT_HOME="$d/kit" DELEGATE_TEST_RUN="$STUB" \
        DELEGATE_TIMEOUT=30 DELEGATE_NOW_EPOCH="$NOW" STUB_CALLS="$d/calls" STUB_PLAN="$d/plan" \
        HERMES_HOME="$SB/isolated-hermes" PATH="$SB/bin:$PATH" \
        "$DELEGATE" "$@" ) > "$d/stdout" 2> "$d/stderr"
}
Q429='quota:429 Too Many Requests; resets in 20m'

say "=== Stage 2 Framework Refinement Tests (offline) ==="

# ---------------------------------------------------------------------------
say ""
say "1. models.env metadata"
# ---------------------------------------------------------------------------
meta_env="$(env -u ORCA_KIT_HOME KIT_HOME="$SB/k0" bash -c '. "$1"; printf "%s\n" "$MODEL_META"' _ "$LIB" | awk 'NF >= 8 && $1 !~ /^#/' | tr -s ' ')"
ck "orca-kit-lib.sh has no duplicate MODEL_META_DEFAULT table" "0" "$(grep -c '^MODEL_META_DEFAULT=' "$LIB" || true)"
ck "every alias has exactly one metadata row" "$(lib_sh "$SB/k0" 'for a in $ALIASES; do echo $a; done | sort | tr "\n" " "')" \
  "$(printf '%s\n' "$meta_env" | awk '{ print $1 }' | sort | tr '\n' ' ')"
ck "capability/effort/security read from metadata (agy-neon)" "gemini 3 high full" \
  "$(lib_sh "$SB/k0" 'echo $(model_meta agy-neon family) $(model_meta agy-neon cap) $(model_meta agy-neon effort) $(model_meta agy-neon sec)')"
ck "family() comes from metadata (Muse is its own family)" "claude gemini gpt muse" \
  "$(lib_sh "$SB/k0" 'echo $(family agy-opus) $(family gem-app) $(family codex) $(family muse-app)')"
ck "unknown alias has no metadata (exit 1)" 1 "$(lib_sh "$SB/k0" 'model_meta nope cap >/dev/null; echo $?')"
cons="$(lib_sh "$SB/k0" '
  bad=""
  for t in product ux ui dev; do
    for md in READ EDIT; do
      v="TIER_$(printf %s "$t" | tr a-z- A-Z_)_$md"
      for m in $(eval "echo \${$v}"); do model_meta "$m" cap >/dev/null || bad="$bad $v:$m"; done
    done
  done
  for m in $TIER_STAR_READ $TIER_STAR_EDIT; do model_g3_eligible "$m" || bad="$bad star:$m"; done
  echo "${bad:-none}"')"
ck "every subscriptions tier member is qualified by its metadata (cap >= tier need; star = G3)" "none" "$cons"

# ---------------------------------------------------------------------------
say ""
say "2. Single availability-aware cross-provider resolver"
# ---------------------------------------------------------------------------
ck "product read: preference order + one model for the uncovered agy-claude pool" "gem-app agy-neon claude codex agy-sonnet" "$(lib_sh "$SB/k0" 'resolve_chain product read')"
ck "ux read: preference order + one model for the uncovered agy-claude pool" "gem-app-hydrogen agy claude codex agy-sonnet" "$(lib_sh "$SB/k0" 'resolve_chain ux read')"
ck "dev read: preference order + one model for the uncovered agy-claude pool" "muse-app gem-app agy-neon claude codex agy-sonnet" "$(lib_sh "$SB/k0" 'resolve_chain dev read')"
ck "star: only G3-eligible models, nothing else added" "agy-opus claude-opus agy-neon" "$(lib_sh "$SB/k0" 'resolve_chain star read')"
ck "dev edit includes controlled/tool-enabled models + cross-provider backup" "muse-app gem-app agy-neon claude codex agy-sonnet" "$(lib_sh "$SB/k0" 'resolve_chain dev edit')"
ck "named-only models (gem-app, muse-app) are never auto-added" "" "$(lib_sh "$SB/k0" 'for t in ux ui star; do resolve_chain $t read; done | tr " " "\n" | grep -E "^(gem-app|muse-app)$"')"
mkdir -p "$SB/k2a"; printf 'agy-claude=%s|none\n' "$((NOW + 900))" > "$SB/k2a/model-blocks.env"
ck "a blocked pool is never the one added" "gem-app agy-neon claude codex" "$(lib_sh "$SB/k2a" 'resolve_chain product read')"
mkdir -p "$SB/k2b"; printf 'codex=%s|none\nclaude=%s|none\nagy-gemini=%s|none\n' "$((NOW + 900))" "$((NOW + 900))" "$((NOW + 900))" > "$SB/k2b/model-blocks.env"
ck "codex, claude and agy-gemini pools exhausted: ux fails over to another provider pool" "agy-sonnet" "$(lib_sh "$SB/k2b" 'GEM_APP_OFF=1 resolve_chain ux read --available')"
ck "the same exhaustion on star leaves only agy-opus (G3 kept)" "agy-opus" "$(lib_sh "$SB/k2b" 'resolve_chain star read --available')"
mkdir -p "$SB/k2c"; printf 'claude=%s|none\n' "$((NOW - 10))" > "$SB/k2c/model-blocks.env"
ck "an expired block does not hide a model" "muse-app gem-app agy-neon claude codex agy-sonnet" "$(lib_sh "$SB/k2c" 'resolve_chain dev read --available')"
ck "ORCA_RESOLVE_EXTEND=0 keeps the preference order only" "gem-app-hydrogen agy claude codex" "$(lib_sh "$SB/k0" 'resolve_chain ux read' ORCA_RESOLVE_EXTEND=0)"
ck "the old OpenCode profile is refused" "|2" "$(PROFILE=legacy lib_sh "$SB/k0" 'resolve_chain product read' 2>/dev/null; echo "|$?")"
ck "missing CLI counts as unavailable for every chain model" "" \
  "$(env -u ORCA_KIT_HOME -u MODEL_PROFILE -u DELEGATE_TEST_RUN ORCA_KIT_PROFILE=subscriptions KIT_HOME="$SB/k0" DELEGATE_CODEX_EXEC=/nonexistent/codex PATH=/usr/bin:/bin bash -c '. "$1"; resolve_chain ux read --available' _ "$LIB")"

# ---------------------------------------------------------------------------
say ""
say "3. delegate uses the resolver (dynamic cross-provider fallback)"
# ---------------------------------------------------------------------------
d3a="$(new_case 3a)"; plan "$d3a" "$Q429" agy-neon; plan "$d3a" "$Q429" claude; plan "$d3a" "$Q429" codex
GEM_APP_OFF=1 run_d "$d3a" --tier product "extract the list" --out out/c3a.md --task C3A; st=$?
ck "product: three pools exhausted -> agy-sonnet (another provider) finishes" "0|agy-neon claude codex agy-sonnet" "$st|$(calls_of "$d3a")"
ck_has "fallback line names the cross-provider switch" "fallback: codex -> agy-sonnet (quota" "$(cat "$d3a/stdout")"
ck "all three pools noted as blocked" 3 "$(grep -c '=' "$d3a/kit/model-blocks.env" | tr -d ' ')"
d3b="$(new_case 3b)"; note "$d3b" "$((NOW + 900))" agy-gemini none; note "$d3b" "$((NOW + 900))" claude none; note "$d3b" "$((NOW + 900))" codex none
GEM_APP_OFF=1 run_d "$d3b" --tier product "merge" --out out/c3b.md --task C3B; st=$?
ck "product: blocked agy-gemini/claude/codex pools skipped before any call; agy-sonnet runs" "0|agy-sonnet" "$st|$(calls_of "$d3b")"
d3c="$(new_case 3c)"; plan "$d3c" "$Q429" agy-neon; plan "$d3c" "$Q429" claude; plan "$d3c" "$Q429" codex
GEM_APP_OFF=1 ORCA_RESOLVE_EXTEND=0 run_d "$d3c" --tier product "extract the list" --out out/c3c.md --task C3C; st=$?
ck "ORCA_RESOLVE_EXTEND=0: same failures park (old behavior)" "1|agy-neon claude codex" "$st|$(calls_of "$d3c")"
d3d="$(new_case 3d)"
PROFILE=legacy run_d "$d3d" --tier product "extract the list" --out out/c3d.md --task C3D; st=$?
ck "delegate refuses the old OpenCode profile before any call" "2|" "$st|$(calls_of "$d3d")"

# ---------------------------------------------------------------------------
say ""
say "4. Passive telemetry"
# ---------------------------------------------------------------------------
tl="$(tail -n1 "$d3a/kit/telemetry.jsonl" 2>/dev/null)"
ck "telemetry line is valid JSON" ok "$(printf '%s' "$tl" | python3 -c 'import json,sys; json.loads(sys.stdin.read()); print("ok")' 2>/dev/null)"
tj() { printf '%s' "$1" | python3 -c 'import json,sys; d=json.loads(sys.stdin.read()); print(d.get(sys.argv[1]))' "$2" 2>/dev/null; }
ck "final = post-fallback model" "agy-sonnet" "$(tj "$tl" final)"
ck "final_family = post-fallback family" "claude" "$(tj "$tl" final_family)"
ck "requested = first model of the chain" "agy-neon" "$(tj "$tl" requested)"
ck "fallback hops counted" "3" "$(tj "$tl" fallback_hops)"
ck "observed quota exhaustion recorded by pool" "exhausted:agy-gemini,claude,codex" "$(tj "$tl" quota_status)"
ck "status done, tier product, mode read" "done product read" "$(tj "$tl" status) $(tj "$tl" tier) $(tj "$tl" mode)"
ck "latency is a whole number of seconds" "int" "$(printf '%s' "$tl" | python3 -c 'import json,sys; print(type(json.loads(sys.stdin.read())["latency_secs"]).__name__)')"
ck "first pass: rework_rounds 0" "0" "$(tj "$tl" rework_rounds)"
tl3b="$(tail -n1 "$d3b/kit/telemetry.jsonl" 2>/dev/null)"
ck "pre-call blocked pools recorded (chain order)" "blocked:agy-gemini,claude,codex" "$(tj "$tl3b" quota_status)"
d4a="$(new_case 4a)"
run_d "$d4a" codex "first pass" --edit --no-guard --out out/c4a.md --task C4A
run_d "$d4a" codex "rework" --edit --no-guard --out out/c4a2.md --task C4A
tl4="$(tail -n1 "$d4a/kit/telemetry.jsonl")"
ck "quota status unknown when nothing was observed" "unknown" "$(tj "$tl4" quota_status)"
ck "second round on the same task: rework_rounds 1" "1" "$(tj "$tl4" rework_rounds)"
ck "no hops on a single model" "0" "$(tj "$tl4" fallback_hops)"
tl3c="$(tail -n1 "$d3c/kit/telemetry.jsonl")"
ck "a parked run is recorded with no final model" "parked None" "$(tj "$tl3c" status) $(tj "$tl3c" final)"
d4b="$(new_case 4b)"
ORCA_TELEMETRY=0 run_d "$d4b" codex "no telemetry" --out out/c4b.md --task C4B
ck "ORCA_TELEMETRY=0 writes nothing" "no" "$([ -e "$d4b/kit/telemetry.jsonl" ] && echo yes || echo no)"
ck "telemetry never lands in the repo" "" "$(cd "$SB/repo" && git status --porcelain --ignored 2>/dev/null | grep telemetry)"
# Only the telemetry target is unwritable (its folder is a plain file), so this holds for root too; KIT_HOME stays
# writable for delegate's own prompt and run files.
d4c="$(new_case 4c)"; : > "$d4c/not-a-folder"
ORCA_TELEMETRY_FILE="$d4c/not-a-folder/telemetry.jsonl" run_d "$d4c" codex "unwritable telemetry" --out out/c4c.md --task C4C; st=$?
ck "an unwritable telemetry file never fails the step" "0|codex" "$st|$(calls_of "$d4c")"
ck "nothing was written for the unwritable telemetry target" "no" "$([ -e "$d4c/not-a-folder/telemetry.jsonl" ] && echo yes || echo no)"

# ---------------------------------------------------------------------------
say ""
say "5. Metadata-driven G3 (★)"
# ---------------------------------------------------------------------------
ck "G3-eligible set comes from metadata" "agy-neon agy-opus claude-opus" "$(lib_sh "$SB/k0" 'echo $(g3_models)')"
ck "g3=1 alone is not enough (cap 2 / sec bot refused)" "no no yes" "$(lib_sh "$SB/k0" '
  MODEL_META="x1 gpt 2 high full 1 1 any
x2 gpt 3 high bot 1 1 any
x3 gpt 3 high full 1 1 any"
  for a in x1 x2 x3; do model_g3_eligible $a && printf "yes " || printf "no "; done' | sed 's/ $//')"
d5a="$(new_case 5a)"; plan "$d5a" "$Q429" agy-opus; plan "$d5a" "$Q429" claude-opus
run_d "$d5a" --tier star "polish" --out out/c5a.md --task C5A; st=$?
ck "★: agy-opus -> claude-opus -> agy-neon (metadata G3)" "0|agy-opus claude-opus agy-neon" "$st|$(calls_of "$d5a")"
ck_has "★ fallback below Opus is tagged" "★ fallback below Opus" "$(cat "$d5a/stdout")"
d5b="$(new_case 5b)"; plan "$d5b" "$Q429" agy-opus; plan "$d5b" "$Q429" claude-opus
cat > "$d5b/kit/models.env" <<'EOF'
MODEL_META="
agy-med      gemini     1   medium full     0  1    any
agy          gemini     2   high   full     0  1    any
codex        gpt        3   medium full     0  1    any
claude       claude     3   medium full     0  1    any
agy-sonnet   claude     3   medium full     0  1    any
agy-neon     gemini     3   high   full     0  1    any
agy-opus     claude     3   medium full     1  star star
claude-opus  claude     3   high   full     1  1    star
gem-app      gemini     2   high   bot      0  0    named
muse-app     unverified 2   medium personal 0  0    named
"
EOF
run_d "$d5b" --tier star "polish" --out out/c5b.md --task C5B; st=$?
ck "metadata g3=0 on agy-neon: ★ parks instead of using it" "1|agy-opus claude-opus" "$st|$(calls_of "$d5b")"
ck_has "skip names the metadata rule" "★ step allows only G3-eligible models: agy-opus claude-opus" "$(cat "$d5b/stdout")"
d5c="$(new_case 5c)"; plan "$d5c" "$Q429" agy-opus; note "$d5c" "$((NOW + 900))" claude none
sed 's/^codex        gpt        3   medium full     0/codex        gpt        3   medium full     1/' "$d5b/kit/models.env" > "$d5c/kit/models.env"
run_d "$d5c" agy-opus "polish" --fallback "codex" --star --out out/c5c.md --task C5C; st=$?
ck "metadata g3=1 on codex (cap 3, full): ★ may fall back to it, no code change" "0|agy-opus codex" "$st|$(calls_of "$d5c")"
d5d="$(new_case 5d)"
run_d "$d5d" agy-opus "edit" --edit --out out/c5d.md --task C5D --no-guard; st=$?
ck_has "edit=star metadata: agy-opus --edit needs --star" "agy-opus may --edit only on ★ steps" "$(cat "$d5d/stderr")"
d5e="$(new_case 5e)"; : > "$SB/repo/docs/ux/in5e.md"
DELEGATE_GEM_TOOLS=0 run_d "$d5e" gem-app "edit" --edit --out out/c5e.md --task C5E --no-guard --in docs/ux/in5e.md
ck_has "DELEGATE_GEM_TOOLS=0: gem-app refused on --edit" "gem-app can only run read-only steps" "$(cat "$d5e/stderr")"
d5f="$(new_case 5f)"; sed 's/^gem-app      gemini     2   high   bot      0  1 /gem-app      gemini     2   high   bot      0  1 /' "$d5b/kit/models.env" > "$d5f/kit/models.env"
DELEGATE_GEM_TOOLS=0 run_d "$d5f" gem-app "edit" --edit --out out/c5f.md --task C5F --no-guard --in docs/ux/in5e.md
ck_has "DELEGATE_GEM_TOOLS=0 keeps gem-app read-only even with edit=1" "gem-app can only run read-only steps" "$(cat "$d5f/stderr")"
# Controlled edits: on by default for gem-app (Ivan, 2026-12-12), still off by default for muse-app.
d5h="$(new_case 5h)"; ( unset CONSUMER_EDIT_ENABLED; run_d "$d5h" gem-app "fix" --edit --edit-files docs/ux/in5e.md --edit-test t.test.mjs --task C5H --out out/c5h.json )
ck "gem-app controlled edit passes the opt-in gate by default" "no" "$(grep -q 'Controlled consumer editing is disabled' "$d5h/stderr" && echo yes || echo no)"
d5i="$(new_case 5i)"; CONSUMER_EDIT_ENABLED=0 run_d "$d5i" gem-app "fix" --edit --edit-files docs/ux/in5e.md --edit-test t.test.mjs --task C5I --out out/c5i.json
ck_has "CONSUMER_EDIT_ENABLED=0 turns gem-app controlled edits off" "Controlled consumer editing is disabled" "$(cat "$d5i/stderr")"
d5j="$(new_case 5j)"; ( unset CONSUMER_EDIT_ENABLED; run_d "$d5j" muse-app "fix" --edit --edit-files docs/ux/in5e.md --edit-test t.test.mjs --task C5J --out out/c5j.json )
ck_has "muse-app controlled edits stay opt-in" "Controlled consumer editing is disabled" "$(cat "$d5j/stderr")"
d5g="$(new_case 5g)"; sed 's/^claude       claude     3   medium full     0  1 /claude       claude     3   medium full     0  yes /' "$d5b/kit/models.env" > "$d5g/kit/models.env"
run_d "$d5g" claude "edit" --edit --out out/c5g.md --task C5G --no-guard; st=$?
ck "invalid edit value: --edit refused (fails closed), no model call" "1|" "$st|$(calls_of "$d5g")"
ck_has "invalid edit value is named" "claude has no valid edit rights in MODEL_META" "$(cat "$d5g/stderr")"
d5h="$(new_case 5h)"; grep -v '^codex ' "$d5b/kit/models.env" > "$d5h/kit/models.env"
run_d "$d5h" codex "edit" --edit --out out/c5h.md --task C5H --no-guard; st=$?
ck "missing metadata row: --edit refused, no model call" "1|" "$st|$(calls_of "$d5h")"
d5i="$(new_case 5i)"
run_d "$d5i" claude "edit" --edit --out out/c5i.md --task C5I --no-guard; st=$?
ck "edit=1 still edits" "0|claude" "$st|$(calls_of "$d5i")"

# ---------------------------------------------------------------------------
say ""
say "6. Post-fallback G6 in critique and delegate --review-of"
# ---------------------------------------------------------------------------
# A UX step asked for claude; claude hit its quota and agy-neon (Gemini) actually wrote the draft.
d6="$(new_case 6)"; plan "$d6" "$Q429" claude
run_d "$d6" claude "draft the flow" --edit --no-guard --fallback "agy-neon" --task S2X --role ux --out docs/ux/flow.md; st=$?
ck "author step fell back claude -> agy-neon" "0|claude agy-neon" "$st|$(calls_of "$d6")"
ck "task log marks the post-fallback author" "agy-neon" "$(awk '/^- Round: edit / { a = $4 } END { print a }' "$SB/repo/docs/logs/S2X.md")"
crit() { # <dir> <critique args...>
  d="$1"; shift
  ( cd "$SB/repo" && env -u ORCA_KIT_HOME -u MODEL_PROFILE -u ORCA_AGENT_SESSION_ID ORCA_KIT_PROFILE="${PROFILE:-subscriptions}" \
      KIT_HOME="$d/kit" DELEGATE_TEST_RUN="$STUB" DELEGATE_NOW_EPOCH="$NOW" DELEGATE_TIMEOUT=30 \
      STUB_CALLS="$d/calls" STUB_PLAN="$d/plan" PATH="$SB/bin:$PATH" GEM_APP_OFF=0 "$CRITIQUE" "$@" ) > "$d/out" 2>&1
}
d6a="$(new_case 6a)"; for a in claude agy-neon codex gem-app gem-app-hydrogen agy-sonnet muse-app; do plan "$d6a" pass "$a"; done
MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1 crit "$d6a" docs/ux/flow.md --role dev --task S2X --review-of claude; st=$?
ck "dev critique of a claude-requested, agy-neon-written draft: claude and Gemini families skipped, Muse checks" "0|muse-app" "$st|$(calls_of "$d6a")"
d6a2="$(new_case 6a2)"; for a in claude agy-neon codex gem-app gem-app-hydrogen agy-sonnet; do plan "$d6a2" pass "$a"; done
crit "$d6a2" docs/ux/flow.md --role dev --task S2X --review-of claude; st=$?
ck "same draft with Muse off: codex (GPT family) checks" "0|codex" "$st|$(calls_of "$d6a2")"
ck_has "critique says why (post-fallback author)" "last edit by agy-neon" "$(cat "$d6a/out")"
d6b="$(new_case 6b)"; plan "$d6b" pass gem-app
printf '#!/bin/sh\nexit 0\n' > "$SB/bin/gemini-app"; chmod +x "$SB/bin/gemini-app"
crit "$d6b" docs/ux/flow.md --role ux --task S2X --review-of claude --only gem-app; st=$?
ck "gem-app cannot critique a draft whose post-fallback author is Gemini" "1|" "$st|$(calls_of "$d6b")"
ck_has "gem-app skip names the same family" "same family (gemini)" "$(cat "$d6b/out")"
d6c="$(new_case 6c)"; for a in claude agy-neon codex agy-sonnet; do plan "$d6c" ok "$a"; done
GEM_APP_OFF=1 run_d "$d6c" --tier dev "review the flow" --review-of claude --task S2X --role dev --out out/c6c.md; st=$?
ck "delegate --review-of drops the post-fallback author family too" "0|codex" "$st|$(calls_of "$d6c")"
ck_has "delegate says why" "last edit by agy-neon (after fallback)" "$(cat "$d6c/stdout")"
# No fallback: the requested author is the real author, so only that family is excluded (no over-blocking).
d6d="$(new_case 6d)"
run_d "$d6d" claude "draft 2" --edit --no-guard --task S2Y --role ux --out docs/ux/flow2.md
d6e="$(new_case 6e)"; for a in claude agy-neon codex gem-app-hydrogen agy-sonnet; do plan "$d6e" pass "$a"; done
crit "$d6e" docs/ux/flow2.md --role dev --task S2Y --review-of claude; st=$?
ck "no fallback: hydrogen checks claude's draft first" "0|gem-app-hydrogen" "$st|$(calls_of "$d6e")"
d6g="$(new_case 6g)"
run_d "$d6g" codex "summarise the research" --edit --no-guard --task S2X --role ux --out out/c6g.md
ck "a later step by codex is logged on the same task" "codex" "$(awk '/^- Round: edit / { a = $4 } END { print a }' "$SB/repo/docs/logs/S2X.md")"
d6h="$(new_case 6h)"; for a in claude agy-neon codex gem-app gem-app-hydrogen agy-sonnet muse-app; do plan "$d6h" pass "$a"; done
MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1 crit "$d6h" docs/ux/flow.md --role dev --task S2X --review-of claude; st=$?
ck "G6 follows the file under review, not the log's latest line: Gemini still excluded" "0|muse-app" "$st|$(calls_of "$d6h")"
ck_has "round mark records the file written" "- Round: edit agy-neon -> docs/ux/flow.md" "$(cat "$SB/repo/docs/logs/S2X.md")"
d6i="$(new_case 6i)"; for a in claude agy-neon codex agy-sonnet; do plan "$d6i" ok "$a"; done
GEM_APP_OFF=1 run_d "$d6i" --tier dev "review the flow" --review-of claude --task S2X --role dev --in docs/ux/flow.md --out out/c6i.md; st=$?
ck "delegate --review-of with --in also matches the file's real author" "0|codex" "$st|$(calls_of "$d6i")"
d6j="$(new_case 6j)"; for a in claude agy-neon codex agy-sonnet; do plan "$d6j" pass "$a"; done
crit "$d6j" docs/ux/flow.md --role dev --task S2X --review-of muse-app; st=$?
ck "critique of a Muse-requested, agy-neon-written draft: Muse and Gemini skipped, Claude family checks" "0|agy-sonnet" "$st|$(calls_of "$d6j")"
ck_no "Muse is no longer refused as an author" "Muse cannot participate" "$(cat "$d6j/out")"
printf -- '- Round: edit muse-app -> docs/ux/flow3.md\n' >> "$SB/repo/docs/logs/S2X.md"; : > "$SB/repo/docs/ux/flow3.md"
d6k="$(new_case 6k)"; for a in claude agy-neon codex gem-app-hydrogen; do plan "$d6k" pass "$a"; done
crit "$d6k" docs/ux/flow3.md --role dev --task S2X --review-of claude; st=$?
ck "post-fallback author muse-app: Muse and claude skipped, hydrogen checks" "0|gem-app-hydrogen" "$st|$(calls_of "$d6k")"
d6l="$(new_case 6l)"; plan "$d6l" pass muse-app
MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1 crit "$d6l" docs/ux/flow3.md --role dev --task S2X --review-of claude --only muse-app; st=$?
ck "Muse never checks a draft Muse last wrote" "1|" "$st|$(calls_of "$d6l")"
ck_has "the skip names the muse family and the real author" "same family (muse) as the author: claude, last edit by muse-app" "$(cat "$d6l/out")"

# ---------------------------------------------------------------------------
say ""
say "7. swarm: default profile, replacement, slot-preserving resume, muse-app guard"
# ---------------------------------------------------------------------------
# swarm runs a fake delegate beside a copy of the lib (no models.env beside it: the lib's defaults apply).
SWB="$SB/swbin"; mkdir -p "$SWB"; cp "$SWARM" "$LIB" "$SWB/"
cat > "$SWB/delegate" <<'EOS'
#!/usr/bin/env bash
a="$1"; shift; shift; out=""
while [ $# -gt 0 ]; do case "$1" in --out) out="$2"; shift 2 ;; --web) echo "$a" >> "$FD_CALLS.web"; shift ;; *) shift ;; esac; done
printf '%s\n' "$a" >> "$FD_CALLS"
mkdir -p "$FD_RUN"
running="$(ls "$FD_RUN" 2>/dev/null | tr '\n' ' ')"
if [ "$a" = muse-app ] && [ -n "$running" ]; then echo "muse-app started while: $running" >> "$FD_CALLS.overlap"; fi
if [ "$a" != muse-app ] && [ -e "$FD_RUN/muse-app" ]; then echo "$a started while muse-app ran" >> "$FD_CALLS.overlap"; fi
: > "$FD_RUN/$a"; t0="$(date +%s.%N)"; sleep "${FD_SLEEP:-0}"; rm -f "$FD_RUN/$a"
printf '%s %s %s\n' "$a" "$t0" "$(date +%s.%N)" >> "$FD_CALLS.times"
mode="$(cat "$FD_PLAN/$a" 2>/dev/null || echo ok)"
[ "$mode" = fail ] && { echo "✗ $a failed after 0s: stub failure"; exit 1; }
if [ -e "$out" ]; then n=2; while [ -e "${out%.md}-v$n.md" ]; do n=$((n + 1)); done; out="${out%.md}-v$n.md"; fi
mkdir -p "$(dirname "$out")"; printf 'answer from %s (%s)\n' "$a" "${FD_TAG:-run}" > "$out"
echo "✓ $a done in 0s → $out   [model: fake-$a]"
EOS
chmod +x "$SWB/delegate"
sw() { # <case dir> <swarm args...>
  d="$1"; shift
  [ -f "$d/kit/models.env" ] || printf 'SWARM_WORKERS=2\nSWARM_PREFERENCE="gem-app muse-app codex"\nSWARM_MAX_WORKERS="${SWARM_MAX_WORKERS:-2}"\n' > "$d/kit/models.env"
  ( cd "$SB/repo" && env -u ORCA_KIT_HOME -u MODEL_PROFILE -u MUSE_APP_ENABLED -u MUSE_USAGE_SCOPE -u MUSE_NO_THIRD_PARTY_DATA \
      ORCA_KIT_PROFILE=subscriptions KIT_HOME="$d/kit" DELEGATE_TEST_RUN=1 DELEGATE_NOW_EPOCH="$NOW" \
      FD_CALLS="$d/calls" FD_PLAN="$d/plan" FD_RUN="$d/running" "$@" ) > "$d/out" 2>&1
}
srcs() { grep '^## Source:' "$SB/repo/$1" 2>/dev/null | sed 's/^## Source: //' | tr '\n' ' ' | sed 's/ $//'; }
printf 'interview notes\n' > "$SB/repo/docs/ux/notes.md"

d7a="$(new_case 7a)"
sw "$d7a" "$SWB/swarm" "brainstorm" --out docs/ux/s7a.md --task S7A; st=$?
ck "default, no --in: gem-app needs files, muse-app not opted in -> codex + a Gemini worker" "0|codex agy" "$st|$(srcs docs/ux/s7a.md)"
ck_has "unusable defaults are named" "gem-app unavailable for this swarm (gem-app needs --in files)" "$(cat "$d7a/out")"
ck "default worker count is 2" 2 "$(wc -l < "$d7a/calls" | tr -d ' ')"

d7b="$(new_case 7b)"
sw "$d7b" "$SWB/swarm" "extract" --out docs/ux/s7b.md --task S7B --in docs/ux/notes.md; st=$?
ck "default with --in: preference gem-app + codex (distinct families)" "0|gem-app codex" "$st|$(srcs docs/ux/s7b.md)"

d7c="$(new_case 7c)"; plan "$d7c" fail gem-app
sw "$d7c" "$SWB/swarm" "extract" --out docs/ux/s7c.md --task S7C --in docs/ux/notes.md; st=$?
ck "failed worker is replaced in its own slot, preferring a family the swarm lacks" "0|claude codex" "$st|$(srcs docs/ux/s7c.md)"
ck_has "replacement is reported" "replace: gem-app -> claude (slot 1)" "$(cat "$d7c/out")"

d7d="$(new_case 7d)"; note "$d7d" "$((NOW + 900))" codex none
sw "$d7d" "$SWB/swarm" "extract" --out docs/ux/s7d.md --task S7D --in docs/ux/notes.md; st=$?
ck "blocked pool: codex never called, another family fills the slot" "0|gem-app claude" "$st|$(srcs docs/ux/s7d.md)"
ck_no "blocked codex was never launched" "codex" "$(calls_of "$d7d")"

d7e="$(new_case 7e)"
sw "$d7e" env MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1 FD_SLEEP=1 \
  "$SWB/swarm" "extract" --out docs/ux/s7e.md --task S7E --in docs/ux/notes.md; st=$?
ck "opted-in muse-app joins the default pair" "0|gem-app muse-app" "$st|$(srcs docs/ux/s7e.md)"
ck "muse-app runs alongside the other workers (SPEED-001)" "yes" \
  "$(awk '{s[$1]=$2; e[$1]=$3} END {print (("muse-app" in s) && ("gem-app" in s) && s["muse-app"] < e["gem-app"] && s["gem-app"] < e["muse-app"]) ? "yes" : "no"}' "$d7e/calls.times" 2>/dev/null)"
ck_no "no sequential note any more" "muse-app runs alone" "$(cat "$d7e/out")"
ck "no Muse lock left behind" "no" "$([ -L "$d7e/kit/locks/muse-app.lock" ] && echo yes || echo no)"

d7w="$(new_case 7w)"
sw "$d7w" "$SWB/swarm" "research with sources" --out docs/ux/s7w.md --task S7W --aliases "gem-app-hydrogen codex" --web; st=$?
ck "UX research: hydrogen + luna side by side with --web, no --in files needed" "0|gem-app-hydrogen codex" "$st|$(srcs docs/ux/s7w.md)"
ck "both workers got --web" "codex gem-app-hydrogen" "$(sort "$d7w/calls.web" 2>/dev/null | tr '\n' ' ' | sed 's/ $//')"

d7f="$(new_case 7f)"; mkdir -p "$d7f/kit/locks"; hold_start; ln -s "$HOLD" "$d7f/kit/locks/muse-app.lock"
sw "$d7f" env MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1 MUSE_MAX_CONCURRENT=1 \
  "$SWB/swarm" "extract" --out docs/ux/s7f.md --task S7F --in docs/ux/notes.md; st=$?
hold_stop
ck "muse-app busy elsewhere: not started, slot goes to the next candidate" "0|gem-app codex" "$st|$(srcs docs/ux/s7f.md)"
ck_has "busy muse-app is named" "muse-app unavailable for this swarm (busy" "$(cat "$d7f/out")"

d7g="$(new_case 7g)"; plan "$d7g" fail claude
sw "$d7g" env FD_TAG=run1 "$SWB/swarm" "extract" --aliases "codex claude" --out docs/ux/s7g.md --task S7G; st=$?
ck "explicit list stays caller-exact: failed claude not replaced" "1|claude codex" "$st|$(sort "$d7g/calls" | tr '\n' ' ' | sed 's/ $//')"
rm -f "$d7g/plan/claude"; : > "$d7g/calls"
sw "$d7g" env FD_TAG=run2 "$SWB/swarm" "extract" --aliases "codex claude" --out docs/ux/s7g.md --task S7G; st=$?
ck "rerun runs only the missing slot" "0|claude" "$st|$(calls_of "$d7g")"
ck_has "resume is announced" "kept 1 finished slot" "$(cat "$d7g/out")"
m7g="$(cat "$SB/repo/docs/ux/s7g.md")"
ck_has "merged file keeps the finished slot's first answer" "answer from codex (run1)" "$m7g"
ck_has "merged file adds the rerun slot" "answer from claude (run2)" "$m7g"
ck "merged sources in slot order" "codex claude" "$(srcs docs/ux/s7g.md)"
: > "$d7g/calls"
sw "$d7g" env FD_TAG=run3 "$SWB/swarm" "extract" --aliases "codex claude" --out docs/ux/s7g.md --task S7G; st=$?
ck "a complete swarm reruns nothing" "0|" "$st|$(calls_of "$d7g")"
: > "$d7g/calls"
sw "$d7g" env FD_TAG=run4 "$SWB/swarm" "extract" --aliases "codex claude" --out docs/ux/s7g.md --task S7G --fresh; st=$?
ck "--fresh runs every slot again" "0|claude codex" "$st|$(sort "$d7g/calls" | tr '\n' ' ' | sed 's/ $//')"

d7h="$(new_case 7h)"
sw "$d7h" "$SWB/swarm" "extract" --out docs/ux/s7h.md --task S7H --in docs/ux/notes.md; : > "$d7h/calls"
printf 'interview notes, revised\n' > "$SB/repo/docs/ux/notes.md"
sw "$d7h" "$SWB/swarm" "extract" --out docs/ux/s7h.md --task S7H --in docs/ux/notes.md; st=$?
ck "changed input: finished slots are not reused" "0|codex gem-app" "$st|$(sort "$d7h/calls" | tr '\n' ' ' | sed 's/ $//')"

d7i="$(new_case 7i)"; plan "$d7i" fail claude
sw "$d7i" "$SWB/swarm" "extract" --aliases "codex claude" --replace --out docs/ux/s7i.md --task S7I; st=$?
ck "explicit list with --replace: failed claude replaced by another family" "0|codex agy" "$st|$(srcs docs/ux/s7i.md)"

d7l="$(new_case 7l)"; note "$d7l" "$((NOW + 900))" codex none; note "$d7l" "$((NOW + 900))" agy-gemini none
sw "$d7l" "$SWB/swarm" "extract" --aliases "codex claude" --replace --out docs/ux/s7l.md --task S7L --in docs/ux/notes.md; st=$?
ck "explicit --replace never runs one model in two slots" "0|agy-sonnet claude" "$st|$(srcs docs/ux/s7l.md)"
ck_no "gem-app (named-only) is not pulled into an explicit swarm" "gem-app" "$(calls_of "$d7l")"
d7m="$(new_case 7m)"
sw "$d7m" "$SWB/swarm" "extract" --aliases "codex codex" --out docs/ux/s7m.md --task S7M; st=$?
ck "a repeated alias fills one slot only (list deduplicated)" "0|codex" "$st|$(calls_of "$d7m")"
d7n="$(new_case 7n)"; plan "$d7n" fail codex
sw "$d7n" "$SWB/swarm" "extract" --aliases "codex claude" --replace --out docs/ux/s7n.md --task S7N; : > "$d7n/calls"; rm -f "$d7n/plan/codex"
# Rerun after a replacement: the explicit aliases stay reserved, so no model is run twice.
sw "$d7n" "$SWB/swarm" "extract" --aliases "codex claude" --replace --out docs/ux/s7n.md --task S7N; st=$?
ck_no "resume never duplicates a kept replacement" "already runs in slot" "$(cat "$d7n/out")"
ck "first run: codex replaced by a third model, claude kept in its own slot" "agy claude" "$(srcs docs/ux/s7n.md)"
d7j="$(new_case 7j)"
sw "$d7j" env SWARM_MAX_WORKERS=3 "$SWB/swarm" "extract" --workers 5 --out docs/ux/s7j.md --task S7J --in docs/ux/notes.md; st=$?
ck "workers capped at SWARM_MAX_WORKERS; third worker a new family" "0|gem-app codex claude" "$st|$(srcs docs/ux/s7j.md)"
ck_has "cap is announced" "above SWARM_MAX_WORKERS=3" "$(cat "$d7j/out")"

d7k="$(new_case 7k)"; for a in gem-app codex claude agy agy-sonnet agy-med agy-neon; do plan "$d7k" fail "$a"; done
sw "$d7k" "$SWB/swarm" "extract" --out docs/ux/s7k.md --task S7K --in docs/ux/notes.md; st=$?
ck "every candidate fails: swarm stops (exit 1) instead of looping" 1 "$st"
ck_has "failure line offers the resume" "Rerun the same command to retry only the missing slots" "$(cat "$d7k/out")"
ck "swarm state stays out of the repo" "" "$(cd "$SB/repo" && git status --porcelain 2>/dev/null | grep -E 'slots|swarm/')"
tlsw="$(tail -n1 "$d7c/kit/telemetry.jsonl" 2>/dev/null)"
ck "swarm records telemetry (workers, ok, replaced)" "2 2 1" "$(tj "$tlsw" workers) $(tj "$tlsw" ok) $(tj "$tlsw" replaced)"

# Real delegate behind swarm (integration, stub model): default 2 workers + --workers 3 override + role-based defaults.
ck "shipped SWARM_WORKERS is 2" "2" "$(sed -n 's/^SWARM_WORKERS="\([^"]*\)".*/\1/p' "$WT/global/config/models.env")"
ck "shipped SWARM_MAX_WORKERS is 3" "3" "$(sed -n 's/^SWARM_MAX_WORKERS="\([^"]*\)".*/\1/p' "$WT/global/config/models.env")"
ck "shipped SWARM_PREFERENCE is muse-app gem-app codex" "muse-app gem-app codex" "$(sed -n 's/^SWARM_PREFERENCE="\([^"]*\)".*/\1/p' "$WT/global/config/models.env")"
ck "shipped SWARM_PREFERENCE_UI is gem-app-hydrogen codex" "gem-app-hydrogen codex" "$(sed -n 's/^SWARM_PREFERENCE_UI="\([^"]*\)".*/\1/p' "$WT/global/config/models.env")"
ck "shipped SWARM_PREFERENCE_PRODUCT is gem-app codex" "gem-app codex" "$(sed -n 's/^SWARM_PREFERENCE_PRODUCT="\([^"]*\)".*/\1/p' "$WT/global/config/models.env")"
ck "shipped M_SWARM_CODEX is gpt-6-luna" "gpt-6-luna" "$(sed -n 's/^M_SWARM_CODEX="\([^"]*\)".*/\1/p' "$WT/global/config/models.env")"
d7z="$(new_case 7z)"
( cd "$SB/repo" && env -u ORCA_KIT_HOME -u MODEL_PROFILE -u ORCA_AGENT_SESSION_ID ORCA_KIT_PROFILE=subscriptions KIT_HOME="$d7z/kit" \
    DELEGATE_TEST_RUN="$STUB" DELEGATE_NOW_EPOCH="$NOW" STUB_CALLS="$d7z/calls" STUB_PLAN="$d7z/plan" PATH="$SB/bin:$PATH" \
    MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1 \
    "$SWARM" "extract" --out docs/ux/s7z.md --task S7Z --in docs/ux/notes.md ) > "$d7z/out" 2>&1; st=$?
ck "real delegate: default swarm merges 2 answers (muse-app + gem-app)" "0|muse-app gem-app" "$st|$(srcs docs/ux/s7z.md)"

d7z3="$(new_case 7z3)"
( cd "$SB/repo" && env -u ORCA_KIT_HOME -u MODEL_PROFILE -u ORCA_AGENT_SESSION_ID ORCA_KIT_PROFILE=subscriptions KIT_HOME="$d7z3/kit" \
    DELEGATE_TEST_RUN="$STUB" DELEGATE_NOW_EPOCH="$NOW" STUB_CALLS="$d7z3/calls" STUB_PLAN="$d7z3/plan" PATH="$SB/bin:$PATH" \
    MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1 \
    "$SWARM" "extract" --workers 3 --out docs/ux/s7z3.md --task S7Z3 --in docs/ux/notes.md ) > "$d7z3/out" 2>&1; st=$?
ck "real delegate: --workers 3 merges 3 answers (muse-app + gem-app + codex)" "0|muse-app gem-app codex" "$st|$(srcs docs/ux/s7z3.md)"

d7ui="$(new_case 7ui)"
( cd "$SB/repo" && env -u ORCA_KIT_HOME -u MODEL_PROFILE -u ORCA_AGENT_SESSION_ID ORCA_KIT_PROFILE=subscriptions KIT_HOME="$d7ui/kit" \
    DELEGATE_TEST_RUN="$STUB" DELEGATE_NOW_EPOCH="$NOW" STUB_CALLS="$d7ui/calls" STUB_PLAN="$d7ui/plan" PATH="$SB/bin:$PATH" \
    MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1 \
    "$SWARM" "ui explore" --role ui --out docs/ux/s7ui.md --task S7UI --in docs/ux/notes.md ) > "$d7ui/out" 2>&1; st=$?
ck "role ui default uses gem-app-hydrogen + codex (Muse excluded even when opted in)" "0|gem-app-hydrogen codex" "$st|$(srcs docs/ux/s7ui.md)"

d7ui3="$(new_case 7ui3)"
( cd "$SB/repo" && env -u ORCA_KIT_HOME -u MODEL_PROFILE -u ORCA_AGENT_SESSION_ID ORCA_KIT_PROFILE=subscriptions KIT_HOME="$d7ui3/kit" \
    DELEGATE_TEST_RUN="$STUB" DELEGATE_NOW_EPOCH="$NOW" STUB_CALLS="$d7ui3/calls" STUB_PLAN="$d7ui3/plan" PATH="$SB/bin:$PATH" \
    MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1 \
    "$SWARM" "ui explore" --role ui --workers 3 --out docs/ux/s7ui3.md --task S7UI3 --in docs/ux/notes.md ) > "$d7ui3/out" 2>&1; st=$?
ck "role ui --workers 3 adds distinct eligible perspective via resolver without Muse" "0|gem-app-hydrogen codex claude" "$st|$(srcs docs/ux/s7ui3.md)"

d7pr="$(new_case 7pr)"
( cd "$SB/repo" && env -u ORCA_KIT_HOME -u MODEL_PROFILE -u ORCA_AGENT_SESSION_ID ORCA_KIT_PROFILE=subscriptions KIT_HOME="$d7pr/kit" \
    DELEGATE_TEST_RUN="$STUB" DELEGATE_NOW_EPOCH="$NOW" STUB_CALLS="$d7pr/calls" STUB_PLAN="$d7pr/plan" PATH="$SB/bin:$PATH" \
    MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1 \
    "$SWARM" "product brainstorm" --role product --out docs/ux/s7pr.md --task S7PR --in docs/ux/notes.md ) > "$d7pr/out" 2>&1; st=$?
ck "role product default uses gem-app + codex (Muse excluded even when opted in)" "0|gem-app codex" "$st|$(srcs docs/ux/s7pr.md)"

d7pr3="$(new_case 7pr3)"
( cd "$SB/repo" && env -u ORCA_KIT_HOME -u MODEL_PROFILE -u ORCA_AGENT_SESSION_ID ORCA_KIT_PROFILE=subscriptions KIT_HOME="$d7pr3/kit" \
    DELEGATE_TEST_RUN="$STUB" DELEGATE_NOW_EPOCH="$NOW" STUB_CALLS="$d7pr3/calls" STUB_PLAN="$d7pr3/plan" PATH="$SB/bin:$PATH" \
    MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1 \
    "$SWARM" "product brainstorm" --role product --workers 3 --out docs/ux/s7pr3.md --task S7PR3 --in docs/ux/notes.md ) > "$d7pr3/out" 2>&1; st=$?
ck "role product --workers 3 adds distinct eligible perspective via resolver without Muse" "0|gem-app codex claude" "$st|$(srcs docs/ux/s7pr3.md)"

d7ov="$(new_case 7ov)"
( cd "$SB/repo" && env -u ORCA_KIT_HOME -u MODEL_PROFILE -u ORCA_AGENT_SESSION_ID ORCA_KIT_PROFILE=subscriptions KIT_HOME="$d7ov/kit" \
    DELEGATE_TEST_RUN="$STUB" DELEGATE_NOW_EPOCH="$NOW" STUB_CALLS="$d7ov/calls" STUB_PLAN="$d7ov/plan" PATH="$SB/bin:$PATH" \
    MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1 \
    "$SWARM" "explicit override" --role ui --aliases "muse-app gem-app" --out docs/ux/s7ov.md --task S7OV --in docs/ux/notes.md ) > "$d7ov/out" 2>&1; st=$?
ck "explicit --aliases overrides --role ui defaults" "0|muse-app gem-app" "$st|$(srcs docs/ux/s7ov.md)"

d7ur="$(new_case 7ur)"; plan "$d7ur" "$Q429" codex
( cd "$SB/repo" && env -u ORCA_KIT_HOME -u MODEL_PROFILE -u ORCA_AGENT_SESSION_ID ORCA_KIT_PROFILE=subscriptions KIT_HOME="$d7ur/kit" \
    DELEGATE_TEST_RUN="$STUB" DELEGATE_NOW_EPOCH="$NOW" STUB_CALLS="$d7ur/calls" STUB_PLAN="$d7ur/plan" PATH="$SB/bin:$PATH" \
    MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1 \
    "$SWARM" "ui fallback" --role ui --out docs/ux/s7ur.md --task S7UR --in docs/ux/notes.md ) > "$d7ur/out" 2>&1; st=$?
ck "role ui replacement respects exclusions (never reintroduces Muse)" "0|gem-app-hydrogen claude" "$st|$(srcs docs/ux/s7ur.md)"

# Audit regression checks: structured contract, hardened resume, and privacy vs. explicit suitability overrides.
ck_has "swarm appends structured response contract to worker prompts" "Strongest counterargument" "$(cat "$d7z"/kit/prompts/* 2>/dev/null)"

d7rc="$(new_case 7rc)"
sw "$d7rc" "$SWB/swarm" "ui explore" --role ui --out docs/ux/s7rc.md --task S7RC --in docs/ux/notes.md; : > "$d7rc/calls"
printf 'SWARM_PREFERENCE_UI="codex claude"\n' >> "$d7rc/kit/models.env"
sw "$d7rc" "$SWB/swarm" "ui explore" --role ui --out docs/ux/s7rc.md --task S7RC --in docs/ux/notes.md; st=$?
ck "changed routing config invalidates resume and runs the new pair" "0|claude codex" "$st|$(sort "$d7rc/calls" | tr '\n' ' ' | sed 's/ $//')"

d7rm="$(new_case 7rm)"
sw "$d7rm" "$SWB/swarm" "extract" --aliases "codex claude" --out docs/ux/s7rm.md --task S7RM; : > "$d7rm/calls"
printf 'tampered\n' >> "$SB/repo/docs/ux/s7rm-codex.md"
sw "$d7rm" "$SWB/swarm" "extract" --aliases "codex claude" --out docs/ux/s7rm.md --task S7RM; st=$?
ck "modified slot output file invalidates only that slot on resume" "0|codex" "$st|$(calls_of "$d7rm")"
ck_has "unchanged slot is still kept on resume" "kept 1 finished slot" "$(cat "$d7rm/out")"

d7re="$(new_case 7re)"
sw "$d7re" env MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1 \
  "$SWB/swarm" "extract" --aliases "muse-app codex" --out docs/ux/s7re.md --task S7RE --in docs/ux/notes.md; : > "$d7re/calls"
sw "$d7re" env MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1 MUSE_SENSITIVE_DATA=1 \
  "$SWB/swarm" "extract" --aliases "muse-app codex" --out docs/ux/s7re.md --task S7RE --in docs/ux/notes.md; st=$?
ck "resume rechecks eligibility: MUSE_SENSITIVE_DATA=1 invalidates cached muse-app slot" "1|" "$st|$(calls_of "$d7re")"
ck_has "ineligible cached slot is skipped with privacy reason" "Muse is prohibited when MUSE_SENSITIVE_DATA=1" "$(cat "$d7re/out")"

d7pv="$(new_case 7pv)"
( cd "$SB/repo" && env -u ORCA_KIT_HOME -u MODEL_PROFILE -u ORCA_AGENT_SESSION_ID ORCA_KIT_PROFILE=subscriptions KIT_HOME="$d7pv/kit" \
    DELEGATE_TEST_RUN="$STUB" DELEGATE_NOW_EPOCH="$NOW" STUB_CALLS="$d7pv/calls" STUB_PLAN="$d7pv/plan" PATH="$SB/bin:$PATH" \
    MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1 MUSE_SENSITIVE_DATA=1 \
    "$SWARM" "explicit privacy" --role ui --aliases "muse-app gem-app" --out docs/ux/s7pv.md --task S7PV --in docs/ux/notes.md ) > "$d7pv/out" 2>&1; st=$?
ck "explicit --aliases overrides role suitability but never privacy (MUSE_SENSITIVE_DATA=1 blocks Muse)" "1|gem-app" "$st|$(calls_of "$d7pv")"
ck_has "privacy block is reported on explicit --aliases" "Muse is prohibited when MUSE_SENSITIVE_DATA=1" "$(cat "$d7pv/out")"

# ---------------------------------------------------------------------------
say ""
say "9. Muse lock (one call at a time, every caller) and swarm output safety"
# ---------------------------------------------------------------------------
lk() { # <kit> <snippet> [VAR=value ...]
  k="$1"; sn="$2"; shift 2
  env -u ORCA_KIT_HOME KIT_HOME="$k" "$@" bash -c '. "$1"; '"$sn" _ "$LIB"
}
K9="$SB/k9"; mkdir -p "$K9"
ck "take a free lock" "0" "$(lk "$K9" 'kit_lock_take muse-app; echo $?' KIT_LOCK_PID=4242424)"
ck "the lock names its holder the moment it exists (no PID-less window)" "4242424" "$(readlink "$K9/locks/muse-app.lock")"
hold_start; rm -f "$K9/locks/muse-app.lock"; ln -s "$HOLD" "$K9/locks/muse-app.lock"
ck "a live holder keeps it busy" "busy 1" "$(lk "$K9" 'kit_lock_busy muse-app && printf "busy "; kit_lock_take muse-app; echo $?')"
ck "release never removes another holder's lock" "$HOLD" "$(lk "$K9" 'kit_lock_release muse-app'; readlink "$K9/locks/muse-app.lock")"
hold_stop
ck "a dead holder's lock is reclaimed" "0 7777777" "$(lk "$K9" 'kit_lock_take muse-app; echo $? $(readlink "$KIT_HOME/locks/muse-app.lock")' KIT_LOCK_PID=7777777)"
hold_start; ln -s "$HOLD" "$K9/locks/muse-app.lock.clean"; rm -f "$K9/locks/muse-app.lock"; ln -s 1 "$K9/locks/muse-app.lock.x"; rm -f "$K9/locks/muse-app.lock.x"
ln -s 999999 "$K9/locks/muse-app.lock"
ck "while another caller is clearing a stale lock, nobody else clears it" "1 999999" "$(lk "$K9" 'kit_lock_take muse-app; echo $? $(readlink "$KIT_HOME/locks/muse-app.lock")' KIT_LOCK_PID=5555555)"
hold_stop; rm -f "$K9/locks/muse-app.lock.clean"
ck "release by the holder frees it" "free" "$(lk "$K9" 'kit_lock_take muse-app; kit_lock_release muse-app; kit_lock_busy muse-app && echo busy || echo free')"

# Direct delegate muse-app (stub model): uses the same lock as swarm.
: > "$SB/repo/docs/ux/m.md"
d9a="$(new_case 9a)"; mkdir -p "$d9a/kit/locks"; hold_start; ln -s "$HOLD" "$d9a/kit/locks/muse-app.lock"
( export MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1 MUSE_MAX_CONCURRENT=1; run_d "$d9a" muse-app "summarise" --in docs/ux/m.md --fallback codex --out out/c9b.md --task C9A ); st=$?
hold_stop
ck "direct delegate muse-app with the lock busy: no Muse call, the step moves to the next model" "0|codex" "$st|$(calls_of "$d9a")"
ck_has "busy Muse is named" "muse-app busy (one Muse call at a time)" "$(cat "$d9a/stdout")"
# A failed Muse call is never retried: the step moves to the next model (Muse > Gem app > luna).
m_env() { export MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1 MUSE_MAX_CONCURRENT=1; }
d9m="$(new_case 9m)"; plan "$d9m" "temp:502 Bad Gateway from muse gateway" muse-app
( m_env; run_d "$d9m" muse-app "summarise" --in docs/ux/m.md --fallback codex --out out/c9m.md --task C9M ); st=$?
ck "Muse fails: one Muse call, no retry, the next model finishes the step" "0|muse-app codex" "$st|$(calls_of "$d9m")"
ck "a passing Muse failure blocks nothing" "no" "$(grep -q '^muse-app=' "$d9m/kit/model-blocks.env" 2>/dev/null && echo yes || echo no)"
d9n="$(new_case 9n)"; plan "$d9n" "$Q429" muse-app
( m_env; run_d "$d9n" muse-app "summarise" --in docs/ux/m.md --fallback codex --out out/c9n.md --task C9N ); st=$?
ck "Muse quota: one Muse call, the next model finishes the step" "0|muse-app codex" "$st|$(calls_of "$d9n")"
ck "Muse quota blocks Muse until the reset" "yes" "$(grep -q '^muse-app=' "$d9n/kit/model-blocks.env" 2>/dev/null && echo yes || echo no)"
: > "$d9n/calls"
( m_env; run_d "$d9n" muse-app "summarise" --in docs/ux/m.md --fallback codex --out out/c9n2.md --task C9N2 ); st=$?
ck "while blocked, Muse is skipped and not called" "0|codex" "$st|$(calls_of "$d9n")"
d9o="$(new_case 9o)"; plan "$d9o" "setup:Muse live access requires the configured credential owner" muse-app
( m_env; run_d "$d9o" muse-app "summarise" --in docs/ux/m.md --fallback codex --out out/c9o.md --task C9O ); st=$?
ck "Muse setup problem: the next model finishes, Muse is not blocked" "0|muse-app codex|no" \
  "$st|$(calls_of "$d9o")|$(grep -q '^muse-app=' "$d9o/kit/model-blocks.env" 2>/dev/null && echo yes || echo no)"
ck_has "a setup problem is named for Ivan" "muse-app is not set up on this machine" "$(cat "$d9o/stderr")"
d9p="$(new_case 9p)"; plan "$d9p" "temp:502 Bad Gateway from muse gateway" muse-app
( m_env; run_d "$d9p" muse-app "summarise" --in docs/ux/m.md --out out/c9p.md --task C9P ); st=$?
ck "Muse as the only model: one call, then the step stops" "1|muse-app" "$st|$(calls_of "$d9p")"
# Two at once (MUSE_MAX_CONCURRENT=2): slot 1 held -> Muse runs in slot 2 and frees it; both held -> named as busy.
d9b="$(new_case 9b)"; mkdir -p "$d9b/kit/locks"; hold_start; ln -s "$HOLD" "$d9b/kit/locks/muse-app.lock"
( export MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1 MUSE_MAX_CONCURRENT=2; run_d "$d9b" muse-app "summarise" --in docs/ux/m.md --out out/c9b2.md --task C9B ); st=$?
ck "two at once: Muse runs beside a busy one, slot 2 freed, slot 1 kept" "0|muse-app|no|$HOLD" \
  "$st|$(calls_of "$d9b")|$([ -L "$d9b/kit/locks/muse-app.2.lock" ] && echo yes || echo no)|$(readlink "$d9b/kit/locks/muse-app.lock")"
ln -s "$HOLD" "$d9b/kit/locks/muse-app.2.lock"; : > "$d9b/calls"
( export MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1 MUSE_MAX_CONCURRENT=2; run_d "$d9b" muse-app "summarise" --in docs/ux/m.md --out out/c9b3.md --task C9B3 ); st=$?
hold_stop
ck "two at once: both slots busy, no third Muse call" "1|" "$st|$(calls_of "$d9b")"
ck_has "two at once: the busy message says two" "muse-app busy (two Muse calls at a time)" "$(cat "$d9b/stdout")"
# Three at once (MUSE_MAX_CONCURRENT=3 on Orca): slots 1+2 held -> Muse runs in slot 3 and frees it; all 3 held -> busy.
# On Hermes Linux, HERMES_MAX_PARALLEL=2 caps Muse slots at 2 even when MUSE_MAX_CONCURRENT=3.
d9b3="$(new_case 9b3)"; mkdir -p "$d9b3/kit/locks"; hold_start; ln -s "$HOLD" "$d9b3/kit/locks/muse-app.lock"; ln -s "$HOLD" "$d9b3/kit/locks/muse-app.2.lock"
( export MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1 MUSE_MAX_CONCURRENT=3 DELEGATE_FORCE_ORCA=1; run_d "$d9b3" muse-app "summarise" --in docs/ux/m.md --out out/c9b3a.md --task C9B3A ); st=$?
ck "three at once: Muse runs in slot 3 beside two busy ones and frees slot 3" "0|muse-app|no" \
  "$st|$(calls_of "$d9b3")|$([ -L "$d9b3/kit/locks/muse-app.3.lock" ] && echo yes || echo no)"
: > "$d9b3/calls"
( export MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1 MUSE_MAX_CONCURRENT=3 DELEGATE_FORCE_HERMES=1; run_d "$d9b3" muse-app "summarise" --in docs/ux/m.md --out out/c9b3h.md --task C9B3H ); st=$?
ck "Hermes caps MUSE_MAX_CONCURRENT=3 at 2 slots (slots 1+2 busy -> no 3rd call)" "1|" "$st|$(calls_of "$d9b3")"
ln -s "$HOLD" "$d9b3/kit/locks/muse-app.3.lock"; : > "$d9b3/calls"
( export MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1 MUSE_MAX_CONCURRENT=3 DELEGATE_FORCE_ORCA=1; run_d "$d9b3" muse-app "summarise" --in docs/ux/m.md --out out/c9b3b.md --task C9B3B ); st=$?
hold_stop
ck "three at once: all three slots busy, no fourth Muse call" "1|" "$st|$(calls_of "$d9b3")"
ck_has "three at once: the busy message says three" "muse-app busy (three Muse calls at a time)" "$(cat "$d9b3/stdout")"
d9c="$(new_case 9c)"
( export MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1; run_d "$d9c" muse-app "summarise" --in docs/ux/m.md --out out/c9c.md --task C9C ); st=$?
ck "free lock: muse-app runs and the lock is released afterwards" "0|muse-app|no" "$st|$(calls_of "$d9c")|$([ -L "$d9c/kit/locks/muse-app.lock" ] && echo yes || echo no)"
d9w="$(new_case 9w)"
( export MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1; run_d "$d9w" muse-app "summarise" --web --inline --in docs/ux/m.md --out out/c9w.md --task C9W ); st=$?
ck "muse-app --web runs (MUSE-LINKS-001)" "0|muse-app" "$st|$(calls_of "$d9w")"
ck_has "Muse web header allows web search" "using the text below and web search" "$(cat "$d9w"/kit/prompts/*muse-app*.muse 2>/dev/null)"
d9d="$(new_case 9d)"; plan "$d9d" "$Q429" codex
cat > "$d9d/stub2.sh" <<EOS2
#!/usr/bin/env bash
[ "\$1" = muse-app ] && readlink "$d9d/kit/locks/muse-app.lock" > "$d9d/held"
exec bash "$STUB" "\$@"
EOS2
( export MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1
  cd "$SB/repo" && env -u ORCA_KIT_HOME ORCA_KIT_PROFILE=subscriptions KIT_HOME="$d9d/kit" DELEGATE_TEST_RUN="$d9d/stub2.sh" \
    DELEGATE_NOW_EPOCH="$NOW" STUB_CALLS="$d9d/calls" STUB_PLAN="$d9d/plan" PATH="$SB/bin:$PATH" \
    "$DELEGATE" muse-app "summarise" --in docs/ux/m.md --out out/c9d.md --task C9D ) > "$d9d/stdout" 2>&1
ck "the lock is held while Muse runs" "yes" "$([ -s "$d9d/held" ] && echo yes || echo no)"

# Swarm --out guard and write-only-on-success.
d9e="$(new_case 9e)"
for bad in "docs/logs/x.md" "../escape.md" "/tmp/stage2-outside.md" ".git/x.md" "docs/ux/not-md.txt"; do
  sw "$d9e" "$SWB/swarm" "extract" --aliases "codex claude" --out "$bad" --task S9E; st=$?
  ck "swarm refuses --out $bad before any worker runs" "1|" "$st|$(calls_of "$d9e")"
done
ln -s ../../README.md "$SB/repo/docs/ux/link.md"
sw "$d9e" "$SWB/swarm" "extract" --aliases "codex claude" --out docs/ux/link.md --task S9E; st=$?
ck "swarm refuses a symlinked --out" "1|" "$st|$(calls_of "$d9e")"
ck "the symlink target was not touched" "init" "$(cat "$SB/repo/README.md")"
printf 'keep me\n' > "$SB/repo/docs/ux/s9f.md"
d9f="$(new_case 9f)"; plan "$d9f" fail claude
sw "$d9f" "$SWB/swarm" "extract" --aliases "codex claude" --out docs/ux/s9f.md --task S9F; st=$?
ck "failed swarm leaves an existing --out untouched" "1|keep me" "$st|$(cat "$SB/repo/docs/ux/s9f.md")"
ck_has "failure says the file was not changed" "docs/ux/s9f.md was not changed" "$(cat "$d9f/out")"
rm -f "$d9f/plan/claude"
sw "$d9f" "$SWB/swarm" "extract" --aliases "codex claude" --out docs/ux/s9f.md --task S9F; st=$?
ck "a file the swarm did not write is never replaced; the merge goes to -v2" "0|keep me|codex claude" "$st|$(cat "$SB/repo/docs/ux/s9f.md")|$(srcs docs/ux/s9f-v2.md)"
: > "$d9f/calls"
sw "$d9f" "$SWB/swarm" "extract" --aliases "codex claude" --out docs/ux/s9f.md --task S9F --fresh; st=$?
ck "a later run updates its own -v2 file, not a new copy" "0|no" "$st|$([ -e "$SB/repo/docs/ux/s9f-v3.md" ] && echo yes || echo no)"
d9g="$(new_case 9g)"; for a in codex claude; do plan "$d9g" fail "$a"; done
sw "$d9g" "$SWB/swarm" "extract" --aliases "codex claude" --out docs/ux/s9g.md --task S9G; st=$?
ck "failed swarm with no earlier file creates none" "1|no" "$st|$([ -e "$SB/repo/docs/ux/s9g.md" ] && echo yes || echo no)"

# ---------------------------------------------------------------------------
say ""
say "10. Second G6 pass fixes: --out checked before any folder is made, edit rights, lock cleanup, repo path, unverified note"
# ---------------------------------------------------------------------------
d10="$(new_case 10)"
ln -s ../logs "$SB/repo/docs/ux/logslink"
O10="$(mktemp -d)"; ln -s "$O10" "$SB/repo/docs/ux/outlink"
for bad in "docs/logs/new10/deep/x.md" "Docs/Logs/new10c/x.md" "docs/ux/.md" ".md" "docs/./logs/y.md" \
           "docs/ux/logslink/new10/z.md" "docs/ux/outlink/a10/b.md"; do
  sw "$d10" "$SWB/swarm" "extract" --aliases "codex claude" --out "$bad" --task S10; st=$?
  ck "swarm refuses --out $bad before any worker runs" "1|" "$st|$(calls_of "$d10")"
done
ck "refused nested paths created no folder (protected area, case variant, via symlink, outside the repo)" "no|no|no" \
  "$([ -e "$SB/repo/docs/logs/new10" ] && echo yes || echo no)|$({ [ -e "$SB/repo/docs/logs/new10c" ] || [ -e "$SB/repo/Docs/Logs/new10c" ]; } && echo yes || echo no)|$([ -e "$O10/a10" ] && echo yes || echo no)"
ck_has "empty file name is named" "--out needs a file name before .md" "$(sw "$d10" "$SWB/swarm" "extract" --aliases "codex claude" --out docs/ux/.md --task S10; cat "$d10/out")"
rm -f "$SB/repo/docs/ux/logslink" "$SB/repo/docs/ux/outlink"; rm -rf "$O10"
d10b="$(new_case 10b)"
sw "$d10b" "$SWB/swarm" "extract" --aliases "codex claude" --out docs/ux/new10/deep/s10b.md --task S10B; st=$?
ck "a new nested --out inside the repo is still created after it passes" "0|yes" "$st|$([ -s "$SB/repo/docs/ux/new10/deep/s10b.md" ] && echo yes || echo no)"

# Edit rights (delegate's check now lives in edit_rights). The controlled-edit path can't reach an invalid value today
# (it needs gem-app or muse-app, which are forced read-only), so the function is tested directly: it must fail closed.
ck "edit_rights: an invalid edit value refuses even inside a controlled edit" \
  "1|claude has no valid edit rights in MODEL_META (edit column: 1, 0 or star), so it may not --edit" \
  "$(lib_sh "$d5g/kit" 'm="$(edit_rights claude 0 1)"; echo "$?|$m"')"
ck "edit_rights: a missing metadata row refuses even inside a controlled edit" "1" "$(lib_sh "$d5h/kit" 'edit_rights codex 0 1 >/dev/null; echo $?')"
ck "edit_rights: edit=0 is allowed only inside a controlled edit (muse-app)" "1 0" "$(lib_sh "$d5i/kit" 'edit_rights muse-app 0 0 >/dev/null; a=$?; edit_rights muse-app 0 1; echo "$a $?"')"
ck "edit_rights: star needs a star step; edit=1 always edits" "1 0 0" "$(lib_sh "$d5i/kit" 'edit_rights agy-opus 0 0 >/dev/null; a=$?; edit_rights agy-opus 1 0; b=$?; edit_rights claude 0 0; echo "$a $b $?"')"

# Lock cleanup: a guard left by a dead caller is cleared, and the guard is removed only by its owner.
K10="$SB/k10"; mkdir -p "$K10/locks"; ln -s 999998 "$K10/locks/muse-app.lock.clean"; ln -s 999997 "$K10/locks/muse-app.lock"
ck "a dead caller's guard and stale lock are reclaimed, then the guard is removed" "0 6666666 no" \
  "$(lk "$K10" 'kit_lock_take muse-app; echo $? $(readlink "$KIT_HOME/locks/muse-app.lock") $([ -L "$KIT_HOME/locks/muse-app.lock.clean" ] && echo yes || echo no)' KIT_LOCK_PID=6666666)"
hold_start; rm -f "$K10/locks/muse-app.lock"; ln -s 999997 "$K10/locks/muse-app.lock"; ln -s "$HOLD" "$K10/locks/muse-app.lock.clean"
ck "a live caller's guard is left alone (not removed, lock untouched)" "1 $HOLD 999997" \
  "$(lk "$K10" 'kit_lock_take muse-app; echo $? $(readlink "$KIT_HOME/locks/muse-app.lock.clean") $(readlink "$KIT_HOME/locks/muse-app.lock")' KIT_LOCK_PID=6666666)"
hold_stop; rm -f "$K10/locks/muse-app.lock.clean" "$K10/locks/muse-app.lock"
tr_rel="$(awk '/kit_lock_release "\$muse_lock"; muse_lock=""/ { r = NR } /^  trap - TERM INT HUP/ { t = NR } END { print (r && t > r) ? "after" : "before" }' "$DELEGATE")"
ck "delegate keeps its kill trap until the Muse lock is released" "after" "$tr_rel"

# repo_rel through a symlinked path to the repo (like macOS /tmp -> /private/tmp).
T10="$(mktemp -d)"; mkdir -p "$T10/real/sub"; : > "$T10/real/sub/f.md"; ln -s real "$T10/lnk"
ck "repo_rel matches a file when the repo is reached through a symlink" "sub/f.md" \
  "$(cd "$T10/lnk" && env -u ORCA_KIT_HOME KIT_HOME="$K10" GIT_CEILING_DIRECTORIES="$T10" bash -c '. "$1"; repo_rel "$2"' _ "$LIB" "$T10/lnk/sub/f.md")"
rm -rf "$T10"

# delegate --review-of when the file's real author is Muse (its own family): Muse is excluded.
d10u="$(new_case 10u)"; for a in claude agy-neon codex agy-sonnet; do plan "$d10u" ok "$a"; done
GEM_APP_OFF=1 run_d "$d10u" --tier dev "review the flow" --review-of claude --task S2X --role dev --in docs/ux/flow3.md --out out/c10u.md; st=$?
ck "delegate --review-of with a Muse-written file still runs (Phase 3 controlled review)" "0" "$st"
ck_has "it says G6 excludes the muse family" "so G6 also excludes the muse family" "$(cat "$d10u/stdout")"
ck_no "it no longer calls Muse unverified" "whose model family is unverified" "$(cat "$d10u/stdout")"

# ---------------------------------------------------------------------------
say ""
say "11. Third G6 pass fixes: glob characters in the repo path, symlinks and case in G6 matching, dash names"
# ---------------------------------------------------------------------------
R11="$SB/r[1]"; mkdir -p "$R11/docs/logs" "$R11/docs/ux"
( cd "$R11" && git init -q && git config user.email t@t.test && git config user.name t && echo init > README.md && git add -A && git commit -qm init )
sw11() { # <case dir> <swarm args...>: like sw, but in the repo whose path has [1]
  d="$1"; shift
  ( cd "$R11" && env -u ORCA_KIT_HOME -u MODEL_PROFILE -u MUSE_APP_ENABLED -u MUSE_USAGE_SCOPE -u MUSE_NO_THIRD_PARTY_DATA \
      ORCA_KIT_PROFILE=subscriptions KIT_HOME="$d/kit" DELEGATE_TEST_RUN=1 DELEGATE_NOW_EPOCH="$NOW" \
      FD_CALLS="$d/calls" FD_PLAN="$d/plan" FD_RUN="$d/running" "$@" ) > "$d/out" 2>&1
}
d11="$(new_case 11)"
for bad in "docs/logs/x.md" "docs/logs/new11/x.md" ".git/x.md"; do
  sw11 "$d11" "$SWB/swarm" "extract" --aliases "codex claude" --out "$bad" --task S11; st=$?
  ck "repo path with [1]: swarm still refuses --out $bad" "1|" "$st|$(calls_of "$d11")"
done
ck "repo path with [1]: no protected folder was created" "no" "$([ -e "$R11/docs/logs/new11" ] && echo yes || echo no)"
d11b="$(new_case 11b)"
sw11 "$d11b" "$SWB/swarm" "extract" --aliases "codex claude" --out docs/ux/s11.md --task S11B; st=$?
ck "repo path with [1]: a normal --out is still written" "0|yes" "$st|$([ -s "$R11/docs/ux/s11.md" ] && echo yes || echo no)"
: > "$R11/docs/ux/f.md"
ck "repo path with [1]: repo_rel gives the path inside the repo" "docs/ux/f.md" \
  "$(cd "$R11" && env -u ORCA_KIT_HOME KIT_HOME="$K10" bash -c '. "$1"; repo_rel "$2"' _ "$LIB" "$R11/docs/ux/f.md")"
rq="$(grep -nE '\$\{[A-Za-z_]+#\$(root|sw_root|rr_r)/\}' "$LIB" "$DELEGATE" "$SWARM" "$CRITIQUE")"
ck "no unquoted repo-root prefix strips left in the Stage 2 scripts" "" "$rq"

# G6 matching: an in-repo symlink or a case variant must still find the real author.
ln -s flow3.md "$SB/repo/docs/ux/alias3.md"
ck "repo_rel follows a final symlink to the real file" "docs/ux/flow3.md" \
  "$(cd "$SB/repo" && env -u ORCA_KIT_HOME KIT_HOME="$K10" bash -c '. "$1"; repo_rel docs/ux/alias3.md' _ "$LIB")"
d11u="$(new_case 11u)"; for a in claude agy-neon codex agy-sonnet; do plan "$d11u" ok "$a"; done
GEM_APP_OFF=1 run_d "$d11u" --tier dev "review the flow" --review-of claude --task S2X --role dev --in docs/ux/alias3.md --out out/c11u.md; st=$?
ck_has "--in through a symlink to a Muse-written file still finds Muse as the author" "G6 also excludes the muse family" "$(cat "$d11u/stdout")"
rm -f "$SB/repo/docs/ux/alias3.md"
: > "$SB/repo/docs/ux/CaseFile.md"
if [ -e "$SB/repo/docs/ux/casefile.md" ]; then
  ck "case-insensitive disk: repo_rel returns the file name as stored" "docs/ux/CaseFile.md" \
    "$(cd "$SB/repo" && env -u ORCA_KIT_HOME KIT_HOME="$K10" bash -c '. "$1"; repo_rel docs/ux/casefile.md' _ "$LIB")"
else
  say "  skip repo_rel case-variant check: this disk is case-sensitive (runs on a default macOS disk)"
fi
d11d="$(new_case 11d)"
sw "$d11d" "$SWB/swarm" "extract" --aliases "codex claude" --out -dash11.md --task S11D; st=$?
ck "an --out name starting with '-' works (basename/dirname use --)" "0|yes" "$st|$([ -s "$SB/repo/-dash11.md" ] && echo yes || echo no)"
ck "repo_rel handles a name starting with '-'" "-dash11.md" \
  "$(cd "$SB/repo" && env -u ORCA_KIT_HOME KIT_HOME="$K10" bash -c '. "$1"; repo_rel -dash11.md' _ "$LIB")"
ck_has "the protected-path check folds case with LC_ALL=C" "LC_ALL=C tr" "$(cat "$SWARM")"
ck_has "delegate's kill trap also removes the gem-app lock" 'trap '"'"'kill -TERM "$ar_pid" 2>/dev/null; wait "$ar_pid" 2>/dev/null; [ -n "$gem_lock" ] && rm -rf "$gem_lock"' "$(cat "$DELEGATE")"

# ---------------------------------------------------------------------------
say ""
say "12. Final G6 pass fixes in repo_rel: physical '..', exact-case first, 40-hop cap failing closed"
# ---------------------------------------------------------------------------
rrel() { ( cd "$SB/repo" && env -u ORCA_KIT_HOME KIT_HOME="$K10" bash -c '. "$1"; repo_rel "$2"' _ "$LIB" "$1" ); }
mkdir -p "$SB/repo/docs/a/b"; : > "$SB/repo/docs/a/flow5.md"; ln -s a/b "$SB/repo/docs/short"
ln -s ../../ux/flow3.md "$SB/repo/docs/a/b/link5.md"
ck "a folder symlink followed by '..' resolves physically" "docs/a/flow5.md" "$(rrel docs/short/../flow5.md)"
ck "a symlink whose target has '..', inside a symlinked folder, resolves physically" "docs/ux/flow3.md" "$(rrel docs/short/link5.md)"
if ln -s flow3.md "$SB/repo/docs/ux/FLOW3.md" 2>/dev/null; then
  ck "case-sensitive disk: a case-variant symlink never replaces the exact name" "docs/ux/flow3.md" "$(rrel docs/ux/flow3.md)"
  rm -f "$SB/repo/docs/ux/FLOW3.md"
else
  say "  skip case-variant symlink check: this disk is case-insensitive (runs on a case-sensitive disk)"
fi
mkdir -p "$SB/repo/docs/chain"; prev=../ux/flow3.md
i=1; while [ "$i" -le 45 ]; do ln -s "$prev" "$SB/repo/docs/chain/l$i"; prev="l$i"; i=$((i + 1)); done
ck "a 25-link chain still resolves (old cap was 20)" "docs/ux/flow3.md" "$(rrel docs/chain/l25)"
ck "a chain longer than 40 links fails closed (unresolved marker)" "//unresolved//" "$(rrel docs/chain/l45)"
ck "post_author reports an unresolved path as an unverified author" "unresolved-path|unverified" \
  "$(lib_sh "$K10" 'a="$(post_author /no-such-log "$REPO_REL_UNRESOLVED")"; printf "%s|%s" "$a" "$(family "$a")"')"
d12="$(new_case 12)"; for a in claude agy-neon codex agy-sonnet; do plan "$d12" ok "$a"; done
GEM_APP_OFF=1 run_d "$d12" --tier dev "review the flow" --review-of claude --task S2X --role dev --in docs/chain/l45 --out out/c12.md; st=$?
ck_has "delegate --review-of on an unresolvable --in says G6 is not shown" "whose model family is unverified" "$(cat "$d12/stdout")"
rm -rf "$SB/repo/docs/chain" "$SB/repo/docs/short" "$SB/repo/docs/a"

# ---------------------------------------------------------------------------
say ""
say "13. Muse opts in by itself only in personal repos (MUSE_PERSONAL_REPOS)"
# ---------------------------------------------------------------------------
MP="$SB/muse-personal"; rm -rf "$MP"; mkdir -p "$MP/kit"
for r in mine sold plain; do mkdir -p "$MP/$r" && ( cd "$MP/$r" && git init -q ); done
( cd "$MP/mine" && git remote add origin git@github.com:ivanbayuf/mine-app.git )
( cd "$MP/sold" && git remote add origin https://github.com/ivanbayuf/sold-app )
mp_probe() { # <repo dir> [VAR=value ...]: prints the three Muse settings after muse_personal_optin
  r="$1"; shift
  ( cd "$r" && env -u MUSE_APP_ENABLED -u MUSE_USAGE_SCOPE -u MUSE_NO_THIRD_PARTY_DATA -u MUSE_SENSITIVE_DATA \
      MUSE_PERSONAL_REPOS="mine-app other" "$@" bash -c '. "$1"; [ -n "${MUSE_PERSONAL_REPOS_T+x}" ] && MUSE_PERSONAL_REPOS="$MUSE_PERSONAL_REPOS_T"; MUSE_NOT_PERSONAL="${MUSE_NOT_PERSONAL_T:-}"; muse_personal_optin; printf "%s|%s|%s" "${MUSE_APP_ENABLED:-}" "${MUSE_USAGE_SCOPE:-}" "${MUSE_NO_THIRD_PARTY_DATA:-}"' _ "$LIB" )
}
ck "personal repo (ssh origin) opts Muse in" "1|personal|1" "$(mp_probe "$MP/mine" MUSE_PERSONAL_REPOS_T="mine-app other")"
ck "repo not on the list stays opted out" "||" "$(mp_probe "$MP/sold" MUSE_PERSONAL_REPOS_T="mine-app other")"
ck "repo with no origin stays opted out" "||" "$(mp_probe "$MP/plain" MUSE_PERSONAL_REPOS_T="mine-app other")"
ck "explicit MUSE_APP_ENABLED=0 wins in a personal repo" "0||" "$(mp_probe "$MP/mine" MUSE_PERSONAL_REPOS_T="mine-app other" MUSE_APP_ENABLED=0)"
ck "MUSE_SENSITIVE_DATA=1 blocks the automatic opt-in" "||" "$(mp_probe "$MP/mine" MUSE_PERSONAL_REPOS_T="mine-app other" MUSE_SENSITIVE_DATA=1)"
ck "empty list opts nothing in" "||" "$(mp_probe "$MP/mine" MUSE_PERSONAL_REPOS_T="")"
ck "a name that only contains a listed name does not match" "||" "$(mp_probe "$MP/mine" MUSE_PERSONAL_REPOS_T="mine")"
ck "\"*\" opts every repo with an origin in" "1|personal|1" "$(mp_probe "$MP/sold" MUSE_PERSONAL_REPOS_T="*")"
ck "\"*\" still leaves a repo with no origin out" "||" "$(mp_probe "$MP/plain" MUSE_PERSONAL_REPOS_T="*")"
ck "MUSE_NOT_PERSONAL keeps a matching repo out under \"*\"" "||" "$(mp_probe "$MP/sold" MUSE_PERSONAL_REPOS_T="*" MUSE_NOT_PERSONAL_T="*sold*")"
ck "MUSE_NOT_PERSONAL leaves other repos in" "1|personal|1" "$(mp_probe "$MP/mine" MUSE_PERSONAL_REPOS_T="*" MUSE_NOT_PERSONAL_T="*sold*")"
touch "$MP/sold/zzz-file"
ck "a pattern in MUSE_NOT_PERSONAL is not expanded to file names" "||" "$(mp_probe "$MP/sold" MUSE_PERSONAL_REPOS_T="*" MUSE_NOT_PERSONAL_T="*")"
ck "the shipped list covers every repo" "*" \
  "$(sed -n 's/^MUSE_PERSONAL_REPOS="\(.*\)"$/\1/p' "$WT/global/config/models.env")"
ck "the shipped off list keeps the whiteboard practice app out" "*whiteboard*" \
  "$(sed -n 's/^MUSE_NOT_PERSONAL="\(.*\)"$/\1/p' "$WT/global/config/models.env")"
rm -rf "$MP"

# ---------------------------------------------------------------------------
say ""
say "14. Step tiers (product/ux/ui/dev/star), light-bug fast lane, removed tiers, #10 author tracking, M2, M3"
# ---------------------------------------------------------------------------
mkdir -p "$SB/repo/docs/st"; printf 'step context\n' > "$SB/repo/docs/st/ctx.md"
d14a="$(new_case 14a)"
( export GEM_APP_OFF=1; run_d "$d14a" --tier ux "plan the flow" --out out/c14a.md --task S14A ); st=$?
ck "ux with no files reads the repo itself" "0" "$st"
ck "with no files, agy (hydrogen) reads the repo before claude/codex" "agy" "$(calls_of "$d14a")"
d14a_dev="$(new_case 14a_dev)"
( export GEM_APP_OFF=1; run_d "$d14a_dev" --tier dev "plan it" --out out/c14a_dev.md --task S14AD ); st=$?
ck_has "Muse is left out with a reason on dev with no files" "muse-app left out" "$(cat "$d14a_dev/stderr" "$d14a_dev/stdout")"
d14b="$(new_case 14b)"
( export GEM_APP_OFF=0; run_d "$d14b" --tier product "frame it" --out out/c14b.md --task S14B ); st=$?
ck "product with no files runs gem-app with tools" "0" "$st"
ck "product uses gem-app with tools when no --in files given" "gem-app" "$(calls_of "$d14b")"
d14b0="$(new_case 14b0)"
( export GEM_APP_OFF=0 DELEGATE_GEM_TOOLS=0; run_d "$d14b0" --tier product "frame it" --out out/c14b0.md --task S14B0 ); st=$?
ck "product with no files drops gem-app when DELEGATE_GEM_TOOLS=0 -> agy-neon" "agy-neon" "$(calls_of "$d14b0")"
d14ui="$(new_case 14ui)"
( export GEM_APP_OFF=0; run_d "$d14ui" --tier ui "build screen" --edit --no-guard --in docs/st/ctx.md --out out/c14ui.md --task S14UI ); st=$?
ck "ui edit runs gem-app-hydrogen first" "0|gem-app-hydrogen" "$st|$(calls_of "$d14ui")"
d14e="$(new_case 14e)"
( export MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1 MUSE_SENSITIVE_DATA=1 GEM_APP_OFF=1
  run_d "$d14e" --tier ux "plan the flow" --in docs/st/ctx.md --out out/c14e.md --task S14E ); st=$?
ck "MUSE_SENSITIVE_DATA keeps Muse off a step tier" "agy" "$(calls_of "$d14e")"
d14g="$(new_case 14g)"
( export MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1
  run_d "$d14g" --tier dev "plan it" --in docs/st/ctx.md --out out/c14g.md --task S14G ); st=$?
ck "dev planning starts with Muse" "muse-app" "$(calls_of "$d14g")"
d14h="$(new_case 14h)"
( export GEM_APP_OFF=0; run_d "$d14h" --tier dev "fix it" --in docs/st/ctx.md --edit --no-guard --out out/c14h.md --task S14H ); st=$?
ck "dev edit runs gem-app with tools" "gem-app" "$(calls_of "$d14h")"
d14lb="$(new_case 14lb)"
( export GEM_APP_OFF=0; run_d "$d14lb" gem-app-hydrogen "fix easy bug" --edit --in docs/st/ctx.md --no-guard --fallback "gem-app agy-neon claude codex" --out out/c14lb.md --task S14LB ); st=$?
ck "light-bug fast lane runs gem-app-hydrogen directly" "0|gem-app-hydrogen" "$st|$(calls_of "$d14lb")"

# Removed legacy tiers are all refused cleanly before any model call.
for rm_t in cheap cheap-extract cheap-newcode medium high review bug-light bug-normal bug-heavy; do
  d14rm="$(new_case "14rm_$rm_t")"
  run_d "$d14rm" --tier "$rm_t" "x" --out "out/c14rm_$rm_t.md" --task "S14RM_$rm_t"; st=$?
  ck "removed tier --tier $rm_t refused" "1|" "$st|$(calls_of "$d14rm")"
  ck_has "--tier $rm_t error lists the 5 valid tiers" "--tier must be product, ux, ui, dev or star" "$(cat "$d14rm/stderr")"
done

# UI code-only critique: --role ui is allowed (uses DEV critics) and enforces G6.
d14uic="$(new_case 14uic)"; for a in gem-app-hydrogen agy-sonnet claude codex; do plan "$d14uic" pass "$a"; done
crit "$d14uic" docs/st/ctx.md --role ui --review-of codex --task S14UIC; st=$?
ck "critique --role ui runs code-only review with gem-app-hydrogen" "0|gem-app-hydrogen" "$st|$(calls_of "$d14uic")"

# #10: read-only runs never write Round: edit; post_author checks target file only; critique refuses unknown author.
d14ro="$(new_case 14ro)"
run_d "$d14ro" claude "read only check" --task S14RO --out docs/st/ro-out.md; st=$?
ck "read-only step writes no Round: edit mark" "0|" "$st|$(grep '^- Round: edit ' "$SB/repo/docs/logs/S14RO.md" 2>/dev/null || true)"
printf -- '- Round: edit claude -> docs/st/other.md
' >> "$SB/repo/docs/logs/S14RO.md"
ck "post_author with target file ignores unrelated file's Round: edit mark" ""   "$(lib_sh "$d14ro/kit" 'post_author "'"$SB/repo/docs/logs/S14RO.md"'" "docs/st/ctx.md"')"
d14unk="$(new_case 14unk)"; plan "$d14unk" pass gem-app-hydrogen
crit "$d14unk" docs/st/ctx.md --role dev --task S14RO; st=$?
ck "critique refuses unknown author when no Round: edit matches and --review-of is omitted" "1|" "$st|$(calls_of "$d14unk")"
ck_has "unknown author error tells caller to pass --review-of" "author unknown for docs/st/ctx.md; pass --review-of <author> (G6)" "$(cat "$d14unk/out")"

# M2: failed --edit that already modified repo files on disk stops and warns.
d14m2="$(new_case 14m2)"
cat > "$d14m2/m2stub.sh" <<'EOS2'
#!/usr/bin/env bash
printf '%s
' "$1" >> "$STUB_CALLS"
printf 'dirty
' >> docs/st/ctx.md
printf '503 Service Unavailable
' >&2
exit 1
EOS2
chmod +x "$d14m2/m2stub.sh"
( cd "$SB/repo" &&
  env -u ORCA_KIT_HOME -u MODEL_PROFILE -u HERMES_PROFILE -u REPO_GUARD_PROJECT -u ORCA_AGENT_SESSION_ID       ORCA_KIT_PROFILE=subscriptions KIT_HOME="$d14m2/kit" DELEGATE_TEST_RUN="$d14m2/m2stub.sh"       DELEGATE_TIMEOUT=30 DELEGATE_NOW_EPOCH="$NOW" STUB_CALLS="$d14m2/calls" STUB_PLAN="$d14m2/plan"       HERMES_HOME="$SB/isolated-hermes" PATH="$SB/bin:$PATH"       "$DELEGATE" claude "edit ctx" --edit --no-guard --fallback "codex" --out out/c14m2.md --task S14M2 ) > "$d14m2/stdout" 2> "$d14m2/stderr"; st=$?
ck "M2: failed --edit with dirty disk stops immediately without fallback" "1|claude" "$st|$(calls_of "$d14m2")"
ck_has "M2: dirty-disk warning printed" "failed --edit already modified repo files on disk" "$(cat "$d14m2/stdout" "$d14m2/stderr")"
( cd "$SB/repo" && git checkout -- docs/st/ctx.md 2>/dev/null || printf 'step context
' > docs/st/ctx.md )

# M2b: failed --edit that only writes to its --out worker staging file inside the repo still falls back cleanly.
d14m2b="$(new_case 14m2b)"
cat > "$d14m2b/m2bstub.sh" <<'EOS2B'
#!/usr/bin/env bash
printf '%s
' "$1" >> "$STUB_CALLS"
if [ "$1" = agy-neon ]; then
  printf 'Testing in headless Chrome before editing...
' > "$2"
  printf 'timed out
' >&2
  exit 142
fi
printf 'Fixed cleanly by %s.
===END===
' "$1" > "$2"
EOS2B
chmod +x "$d14m2b/m2bstub.sh"
( cd "$SB/repo" &&
  env -u ORCA_KIT_HOME -u MODEL_PROFILE -u HERMES_PROFILE -u REPO_GUARD_PROJECT -u ORCA_AGENT_SESSION_ID       ORCA_KIT_PROFILE=subscriptions KIT_HOME="$d14m2b/kit" DELEGATE_TEST_RUN="$d14m2b/m2bstub.sh"       DELEGATE_TIMEOUT=30 DELEGATE_NOW_EPOCH="$NOW" STUB_CALLS="$d14m2b/calls" STUB_PLAN="$d14m2b/plan"       HERMES_HOME="$SB/isolated-hermes" PATH="$SB/bin:$PATH"       "$DELEGATE" agy-neon "edit ctx" --edit --no-guard --fallback "codex" --out docs/dev/c14m2b.md --task S14M2B ) > "$d14m2b/stdout" 2> "$d14m2b/stderr"; st=$?
ck "M2b: timed-out --edit that only wrote to its .worker staging file falls back to codex" "0|agy-neon codex" "$st|$(calls_of "$d14m2b")"
ck_no "M2b: no false dirty-disk park" "failed --edit already modified repo files on disk" "$(cat "$d14m2b/stdout" "$d14m2b/stderr")"
rm -f "$SB/repo/docs/dev/c14m2b.md"

# M3: failed delegate/critique does not dump model output into stderr.
d14m3="$(new_case 14m3)"
cat > "$d14m3/m3stub.sh" <<'EOS3'
#!/usr/bin/env bash
printf '%s
' "$1" >> "$STUB_CALLS"
printf 'SECRET_MODEL_STDOUT_LEAK
' > "$2"
printf '503 Service Unavailable
' >&2
exit 1
EOS3
chmod +x "$d14m3/m3stub.sh"
( cd "$SB/repo" &&
  env -u ORCA_KIT_HOME -u MODEL_PROFILE -u HERMES_PROFILE -u REPO_GUARD_PROJECT -u ORCA_AGENT_SESSION_ID       ORCA_KIT_PROFILE=subscriptions KIT_HOME="$d14m3/kit" DELEGATE_TEST_RUN="$d14m3/m3stub.sh"       DELEGATE_TIMEOUT=30 DELEGATE_NOW_EPOCH="$NOW" STUB_CALLS="$d14m3/calls" STUB_PLAN="$d14m3/plan"       HERMES_HOME="$SB/isolated-hermes" PATH="$SB/bin:$PATH"       "$DELEGATE" claude "read ctx" --out out/c14m3.md --task S14M3 ) > "$d14m3/stdout" 2> "$d14m3/stderr"; st=$?
ck "M3: failed delegate exits 1" 1 "$st"
ck_no "M3: delegate stderr never includes model stdout" "SECRET_MODEL_STDOUT_LEAK" "$(cat "$d14m3/stderr")"
rm -rf "$SB/repo/docs/st"

# ---------------------------------------------------------------------------
say ""
say "15. Muse 400 KB inline cap (standalone & chains) and uncapped gem-app"
# ---------------------------------------------------------------------------
python3 - "$SB/repo/docs/ux/muse-inline-at-limit.txt" "$SB/repo/docs/ux/muse-inline-over-limit.txt" "$SB/repo/docs/ux/muse-inline-mid.txt" <<'PY'
from pathlib import Path
import sys
unit = b"Synthetic safe Muse input for size-boundary testing.\n"
for name, size in zip(sys.argv[1:], (400000, 400001, 100001)):
    Path(name).write_bytes((unit * ((size + len(unit) - 1) // len(unit)))[:size])
PY
printf '# Task log: MUSEINLINE\n' > "$SB/repo/docs/logs/MUSEINLINE.md"
d15a="$(new_case 15a)"; plan "$d15a" ok muse-app
MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1 \
  run_d "$d15a" muse-app "Read the synthetic test input." --out docs/ux/muse-limit-at.md --task MUSEINLINE \
  --in docs/ux/muse-inline-at-limit.txt --inline --timeout 1200; st=$?
ck "Muse accepts exactly 400,000 bytes in the inline path" "0|muse-app" "$st|$(calls_of "$d15a")"

d15b="$(new_case 15b)"; plan "$d15b" ok muse-app
MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1 \
  run_d "$d15b" muse-app "Read the synthetic test input." --out docs/ux/muse-limit-over.md --task MUSEINLINE \
  --in docs/ux/muse-inline-over-limit.txt --inline --timeout 1200; st=$?
ck "Muse rejects 400,001 bytes before the model runner" "1|" "$st|$(calls_of "$d15b")"
ck_has "over-limit error names the combined cap" "combined limit 400000 bytes" "$(cat "$d15b/stderr")"

d15c="$(new_case 15c)"; plan "$d15c" ok codex; plan "$d15c" ok muse-app
MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1 GEM_APP_OFF=1 \
  run_d "$d15c" --tier dev "Read the synthetic test input." --out docs/ux/muse-limit-mid.md --task MUSEINLINE \
  --in docs/ux/muse-inline-mid.txt --timeout 1200; st=$?
ck "tier dev runs Muse up to 400 KB even when followed by fallback models" "0|muse-app" "$st|$(calls_of "$d15c")"
ck_has "Muse prompt receives the inlined text in a tier chain" "Synthetic safe Muse input" "$(cat "$d15c"/kit/prompts/*muse-app*.muse 2>/dev/null)"

d15c2="$(new_case 15c2)"; plan "$d15c2" ok codex; plan "$d15c2" ok muse-app
MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1 GEM_APP_OFF=1 \
  run_d "$d15c2" --tier dev "Read the synthetic test input." --out docs/ux/muse-limit-over-tier.md --task MUSEINLINE \
  --in docs/ux/muse-inline-over-limit.txt --timeout 1200; st=$?
ck "tier dev skips Muse over 400 KB and falls back to agy-neon" "0|agy-neon" "$st|$(calls_of "$d15c2")"
ck_has "Muse skip over 400 KB is reported" "muse-app left out" "$(cat "$d15c2/stderr" "$d15c2/stdout")"

d15e="$(new_case 15e)"; plan "$d15e" ok codex; plan "$d15e" ok muse-app
MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1 \
  run_d "$d15e" muse-app "Read the synthetic test input." --fallback codex --out docs/ux/muse-limit-explicit-fallback.md --task MUSEINLINE \
  --in docs/ux/muse-inline-mid.txt --inline --timeout 1200; st=$?
ck "explicit Muse call with fallback runs Muse between 90 KB and 400 KB" "0|muse-app" "$st|$(calls_of "$d15e")"

d15f="$(new_case 15f)"; plan "$d15f" "$Q429" codex; plan "$d15f" ok muse-app
MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1 \
  run_d "$d15f" codex "Read the synthetic test input." --fallback muse-app --out docs/ux/codex-muse-fallback.md --task MUSEINLINE \
  --in docs/ux/muse-inline-mid.txt --inline --timeout 1200; st=$?
ck "Muse at the end of an explicit fallback chain runs up to 400 KB" "0|codex muse-app" "$st|$(calls_of "$d15f")"

d15g="$(new_case 15g)"; plan "$d15g" ok gem-app
printf '#!/bin/sh\nexit 0\n' > "$SB/bin/gemini-app"; chmod +x "$SB/bin/gemini-app"
run_d "$d15g" gem-app "Read the synthetic test input." --out docs/ux/gem-no-cap.md --task MUSEINLINE \
  --in docs/ux/muse-inline-over-limit.txt --timeout 1200; st=$?
ck "gem-app runs over 400 KB with no host-imposed byte cap" "0|gem-app" "$st|$(calls_of "$d15g")"

d15h="$(new_case 15h)"; plan "$d15h" pass muse-app
MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1 \
  crit "$d15h" docs/ux/muse-inline-mid.txt --role ux --task MUSEINLINE --review-of codex --only muse-app --timeout 1200; st=$?
ck "critique --only muse-app accepts 100,001 bytes" "0|muse-app" "$st|$(calls_of "$d15h")"

d15d="$(new_case 15d)"; plan "$d15d" ok muse-app
MUSE_APP_ENABLED=1 MUSE_USAGE_SCOPE=personal MUSE_NO_THIRD_PARTY_DATA=1 \
  run_d "$d15d" muse-app "Read the synthetic test input." --out docs/ux/muse-timeout-gate.md --task MUSEINLINE \
  --in docs/ux/muse-inline-at-limit.txt --inline; st=$?
ck "400,000-byte Muse input requires the long timeout before any runner starts" "1|" "$st|$(calls_of "$d15d")"
ck_has "long-timeout error reports Big input" "use --timeout 1200" "$(cat "$d15d/stderr")"

# ---------------------------------------------------------------------------
say ""
say "8. Bash 3.2 compatibility (static)"
# ---------------------------------------------------------------------------
b4="$(grep -nE 'declare -A|local -A|typeset -A|mapfile|readarray|\$\{[A-Za-z_][A-Za-z0-9_]*(,,|\^\^)|&>>|\|&|coproc |local -n|declare -n|;;&' \
  "$LIB" "$DELEGATE" "$SWARM" "$CRITIQUE" 2>/dev/null)"
ck "no Bash 4+ only syntax in the Stage 2 scripts" "" "$b4"
for f in "$LIB" "$DELEGATE" "$SWARM" "$CRITIQUE" "$0"; do bash -n "$f" || fail "syntax: $f"; done
PASS=$((PASS + 1)); say "  ok   bash -n on every Stage 2 script"

say ""
say "=== Stage 2 results: passed=$PASS, failed=$FAIL ==="
[ "$FAIL" -eq 0 ]
