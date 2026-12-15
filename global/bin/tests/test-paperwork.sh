#!/usr/bin/env bash
# Offline tests for PIPE-067/068/069: delegate summary block + READ FULL, critique READ FULL, swarm, review-round, notion-md.
set -u
WT="$(cd "$(dirname "$0")/../../.." && pwd)"; BIN="$WT/global/bin"
SB="$(mktemp -d)"; trap 'rm -rf "$SB"' EXIT
PASS=0; FAIL=0
ck()  { if [ "$2" = "$3" ]; then PASS=$((PASS+1)); echo "  ok   $1"; else FAIL=$((FAIL+1)); echo "  FAIL $1 (want '$2' got '$3')"; fi; }
has() { case "$3" in *"$2"*) PASS=$((PASS+1)); echo "  ok   $1";; *) FAIL=$((FAIL+1)); echo "  FAIL $1 (missing '$2')"; echo "$3" | tail -5;; esac; }
cat > "$SB/stub.sh" <<'EOS'
#!/usr/bin/env bash
a="$1"; out="$2"; echo "$a" >> "$STUB_CALLS"
mode="$(cat "$STUB_PLAN/$a" 2>/dev/null || echo done)"
case "$mode" in
  fail) echo "stub: forced failure" >&2; exit 1 ;;
  nosum) printf 'Body only.\n===END===\n' > "$out" ;;
  open) printf 'Body.\n===SUMMARY===\nSTATUS: done\nGIST: did it\nNEEDS IVAN: no\nOPEN: one risky bit\n===END===\n' > "$out" ;;
  critpass) printf '## Issues\n[FOLLOW-UP] · minor\nVERDICT: pass\n===END===\n' > "$out" ;;
  critfail) printf '## Issues\n[BLOCKING] · wrong claim\nVERDICT: fail\n===END===\n' > "$out" ;;
  *) printf 'Body from %s.\n===SUMMARY===\nSTATUS: done\nGIST: wrote the thing\nNEEDS IVAN: no\nOPEN: none\n===END===\n' "$a" > "$out" ;;
esac
EOS
chmod +x "$SB/stub.sh"
mkdir -p "$SB/repo/docs/logs" "$SB/repo/docs/ux" "$SB/plan" && (cd "$SB/repo" && git init -q -b feat/test-branch)
export DELEGATE_TEST_RUN="$SB/stub.sh" STUB_CALLS="$SB/calls" STUB_PLAN="$SB/plan" KIT_HOME="$SB/kit" DELEGATE_TIMEOUT=20 ORCA_AGENT_SESSION_ID=test
unset ORCA_KIT_HOME
mkdir -p "$SB/kit" && cp "$WT/global/config/models.env" "$SB/kit/models.env"
cd "$SB/repo"

echo "delegate summary"
o="$("$BIN/delegate" codex "do x" --out out/a.md --task T1 2>&1)"
has "prints READ FULL: no on clean done" "READ FULL: no" "$o"
has "prints the gist" "GIST: wrote the thing" "$o"
ck "summary cut from deliverable" 0 "$(grep -c SUMMARY out/a.md)"
has "deliverable body kept" "Body from codex." "$(cat out/a.md)"
echo open > "$SB/plan/codex"; o="$("$BIN/delegate" codex "do y" --out out/b.md --task T1 2>&1)"
has "open items force full read" "READ FULL: yes (open items)" "$o"
echo nosum > "$SB/plan/codex"; o="$("$BIN/delegate" codex "do z" --out out/c.md --task T1 2>&1)"
has "missing summary forces full read" "READ FULL: yes (no summary block)" "$o"
rm "$SB/plan/codex"

echo "critique READ FULL"
printf 'draft\n' > docs/ux/d.md
echo critpass > "$SB/plan/gem-app-hydrogen"; echo critpass > "$SB/plan/agy-sonnet"
o="$("$BIN/critique" docs/ux/d.md --role ux --review-of agy-sonnet --task T2 2>&1)"
has "pass -> READ FULL: no" "READ FULL: no (pass" "$o"
echo critfail > "$SB/plan/gem-app-hydrogen"
o="$("$BIN/critique" docs/ux/d.md --role ux --review-of agy-sonnet --task T2 2>&1)"
has "fail -> READ FULL: yes" "READ FULL: yes (blocking issues)" "$o"
o="$("$BIN/critique" docs/ux/d.md --role ux --review-of agy-sonnet --task T2 --swap gem-app 2>&1)"
# gem-app may critique UX only for a known non-Gemini author (G6); passing --review-of agy-sonnet supplies it.
has "gem-app UX critique runs for a known non-Gemini author (G6)" "yes" "$(grep -qx gem-app "$SB/calls" && echo yes)"

echo "swarm"
rm -f "$SB/plan/"*; echo fail > "$SB/plan/agy-med"
o="$("$BIN/swarm" "extract insights" --aliases "agy codex agy-med" --out docs/ux/sw.md --task T3 --role ux 2>&1)"; st=$?
ck "2 of 3 ok -> exit 0" 0 "$st"
ck "merged file has 2 sources" 2 "$(grep -c '^## Source:' docs/ux/sw.md)"
has "failed alias reported" "✗ agy-med" "$o"
echo fail > "$SB/plan/codex"
o="$("$BIN/swarm" "extract" --aliases "agy codex agy-med" --out docs/ux/sw2.md --task T3 --role ux 2>&1)"; st=$?
ck "1 of 3 ok -> exit 1" 1 "$st"
rm -f "$SB/plan/"*
o="$("$BIN/swarm" "extract" --aliases "agy codex" --out docs/ux/sw3.md --task T3S --role ux --skill research-synthesis 2>&1)"; st=$?
ck "swarm --skill passes through -> exit 0" 0 "$st"
has "swarm workers got the skill as input" "skills-vendor/research-synthesis/SKILL.md" "$(cat docs/logs/T3S.md 2>/dev/null)"

echo "review-round"
rm -f "$SB/plan/"*; printf '[BLOCKING] · wrong claim\nVERDICT: fail\n' > docs/ux/crit.md
echo critpass > "$SB/plan/gem-app-hydrogen"; echo critpass > "$SB/plan/agy-sonnet"
: > "$SB/calls"
o="$("$BIN/review-round" docs/ux/d.md --critique docs/ux/crit.md --fixer agy-sonnet --task T4 --role ux 2>&1)"; st=$?
ck "round 2 exits 0" 0 "$st"
# Stage 1: critique defaults to 1 critic (--count 2 / --two for a second), so round 2 re-reviews with one.
ck "fixer then 1 critic ran" "agy-sonnet gem-app-hydrogen" "$(sort "$SB/calls" | tr '\n' ' ' | sed 's/ $//')"
has "re-review verdict printed" "verdict: pass" "$o"
printf 'VERDICT: pass\n' > docs/ux/crit2.md
o="$("$BIN/review-round" docs/ux/d.md --critique docs/ux/crit2.md --fixer agy-sonnet --task T4 2>&1)"; st=$?
ck "no blocking -> refuses" 1 "$st"

echo "inline (PIPE-068/091)"
rm -f "$SB/plan/"*; latest() { ls -t "$SB/kit/prompts/"*"$1"* | head -1; }
printf 'SECRET-LINE-42\n' > docs/ux/in1.md
"$BIN/delegate" codex "sum it" --out out/i1.md --task T5 --in docs/ux/in1.md --inline >/dev/null 2>&1
p="$(cat "$(latest delegate-codex)")"
has "inline: file text in prompt" "SECRET-LINE-42" "$p"
has "inline: told not to open files" "Do not open files or run tools." "$p"
has "summary block asked for by default" "===SUMMARY===" "$p"
"$BIN/delegate" codex "sum it" --out out/i1s.md --task T5 --in docs/ux/in1.md --inline --no-summary >/dev/null 2>&1
p="$(cat "$(latest delegate-codex)")"
ck "--no-summary: no summary block asked for" 0 "$(printf '%s' "$p" | grep -c '===SUMMARY===')"
has "--no-summary: end marker still asked for" "make your last line exactly ===END===" "$p"
"$BIN/delegate" codex "sum it" --out out/i1b.md --task T5 --in docs/ux/in1.md >/dev/null 2>&1
has "auto-inline: read step with --in embeds text by default" "SECRET-LINE-42" "$(cat "$(latest delegate-codex)")"
"$BIN/delegate" codex "sum it" --out out/i2.md --task T5 --in docs/ux/in1.md --no-inline >/dev/null 2>&1
ck "--no-inline: text not in prompt" 0 "$(grep -c SECRET-LINE-42 "$(latest delegate-codex)")"
head -c 95000 /dev/zero | tr '\0' 'a' > docs/ux/big.md
o="$("$BIN/delegate" codex "sum it" --out out/i3.md --task T5 --in docs/ux/big.md --inline 2>&1)"
has "inline: over cap falls back" "--inline skipped" "$o"
has "inline: fallback reads by path" "Open and read every input file" "$(cat "$(latest delegate-codex)")"
o="$("$BIN/delegate" codex "sum it" --out out/i4.md --task T5 --in docs/ux --inline 2>&1)"
has "inline: folder falls back" "--inline skipped" "$o"
echo critpass > "$SB/plan/gem-app-hydrogen"; echo critpass > "$SB/plan/agy-sonnet"
printf 'DRAFT-LINE-7\n' > docs/ux/d2.md
printf 'CITED-SOURCE-99\n' > docs/ux/src99.md
"$BIN/critique" docs/ux/d2.md --in docs/ux/src99.md --role ux --review-of agy-sonnet --task T5 >/dev/null 2>&1
cprompt="$(cat "$(latest critique-gem-app-hydrogen)")"
has "critique: draft inlined" "DRAFT-LINE-7" "$cprompt"
has "critique --in: cited source inlined" "CITED-SOURCE-99" "$cprompt"
"$BIN/critique" docs/ux/big.md --role ux --review-of agy-sonnet --task T5 >/dev/null 2>&1
has "critique: big draft read by path" "Open and read the file under review" "$(cat "$(latest critique-gem-app-hydrogen)")"

echo "critique skills (PIPE-077)"
"$BIN/critique" docs/ux/d2.md --role ux --review-of agy-sonnet --task T6 >/dev/null 2>&1
pf="$(cat "$(latest critique-gem-app-hydrogen)")"
has "critique: UX default skills named" "Skills for this review: user-research, research-synthesis" "$pf"
has "critique: skill text inlined" "skills-vendor/research-synthesis/SKILL.md =====" "$pf"
"$BIN/critique" docs/ux/d2.md --role ux --review-of agy-sonnet --task T6 --skill antislop >/dev/null 2>&1
has "critique: --skill replaces defaults" "Skills for this review: antislop." "$(cat "$(latest critique-gem-app-hydrogen)")"
o="$("$BIN/critique" docs/ux/d2.md --role ux --task T6 --skill nope 2>&1)"; st=$?
ck "critique: unknown skill exits 1" 1 "$st"; has "critique: unknown skill named" "unknown skill 'nope'" "$o"
o="$("$BIN/critique" docs/ux/d2.md --role ux --task T6 --skill ../x 2>&1)"
has "critique: path skill refused" "bad --skill name" "$o"

echo "instructions file (PIPE-069)"
printf 'Use the `Discover` page'"'"'s "framing" as-is.\n' > "$SB/instr.md"
"$BIN/delegate" codex "@$SB/instr.md" --out out/f1.md --task T6 >/dev/null 2>&1
has "@file: text with quotes/backticks reaches prompt" 'Use the `Discover` page'"'"'s "framing" as-is.' "$(cat "$(latest delegate-codex)")"
o="$("$BIN/delegate" codex "@$SB/nope.md" --out out/f2.md --task T6 2>&1)"; st=$?
ck "@missing file -> exit 1" 1 "$st"
has "@missing file -> clear error" "instructions file not found" "$o"

echo "notion-md"
printf '{"object":"page","markdown":"# Hi\\nbody","truncated":true}' > "$SB/p.json"
has "page markdown" "# Hi" "$("$BIN/notion-md" "$SB/p.json")"
has "truncated warning" "TRUNCATED" "$("$BIN/notion-md" "$SB/p.json")"
printf '{"results":[{"id":"x1","url":"u","last_edited_time":"t","properties":{"Name":{"type":"title","title":[{"plain_text":"Page A"}]}}}],"has_more":false}' > "$SB/r.json"
has "result line" "Page A · x1 · t · u" "$("$BIN/notion-md" "$SB/r.json")"
"$BIN/notion-md" "$SB/calls" >/dev/null 2>&1; ck "non-Notion file -> exit 1" 1 $?

echo "checks passed: $PASS, failed: $FAIL"
[ "$FAIL" -eq 0 ] && echo "ALL CASES PASS" || { echo "FAILURES PRESENT"; exit 1; }
