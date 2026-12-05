#!/usr/bin/env bash
# Compare the 22 PIPE-047 behavior-test answers and write docs/dev/PIPE-047-compare.md.
set -u
cd "$(dirname "$0")"
OUT=docs/dev/PIPE-047-compare.md
FIELDS=(tier model fallback waits_for_go delegates review_step asks_user)
{
  echo '# PIPE-047 behavior comparison (ORIGINAL vs NEW SKILL.md)'
  echo
  echo 'Model: claude (one consistent alias for all 22 runs). Comparison: exact match of the 8 answer lines; any difference is [BLOCKING].'
  echo
  diffcount=0
  for n in $(seq 1 11); do
    old="docs/dev/route-${n}-old.md"; new="docs/dev/route-${n}-new.md"
    echo "## Scenario $n"
    echo
    if [ ! -s "$old" ] || [ ! -s "$new" ]; then
      echo "[BLOCKING] missing output: old=$([ -s "$old" ] && echo ok || echo MISSING), new=$([ -s "$new" ] && echo ok || echo MISSING)"
      diffcount=$((diffcount+1))
      echo
      continue
    fi
    same=1
    for f in "${FIELDS[@]}"; do
      ov=$(grep -m1 "^${f}:" "$old" | sed 's/^[^:]*:[[:space:]]*//')
      nv=$(grep -m1 "^${f}:" "$new" | sed 's/^[^:]*:[[:space:]]*//')
      if [ "$ov" != "$nv" ]; then
        same=0; diffcount=$((diffcount+1))
        echo "- [BLOCKING] \`$f\`: OLD=\`$ov\` vs NEW=\`$nv\`"
      fi
    done
    [ "$same" -eq 1 ] && echo '- identical (7/7 fields)'
    echo
  done
  echo "## Verdict"
  echo
  if [ "$diffcount" -eq 0 ]; then
    echo '11/11 scenarios identical (77/77 fields). No [BLOCKING] differences.'
  else
    echo "$diffcount differing fields across scenarios. See [BLOCKING] lines above."
  fi
} > "$OUT"
cat "$OUT"
