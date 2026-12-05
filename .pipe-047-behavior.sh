#!/usr/bin/env bash
# PIPE-047 behavior test: 11 scenarios x 2 SKILL.md versions = 22 read-only claude runs.
# Usage: bash .pipe-047-behavior.sh
set -u
cd "$(dirname "$0")"
ROUTE=.route-template.md
ORIG=.orig-SKILL.md
NEW=global/skills/multi-model-pipeline/SKILL.md
declare -a MESSAGES=(
"The checkout submit button has 2px too much padding. Fix the padding on that one button."
"The loading spinner never clears when the profile API call fails. Fix it."
"Checkout crashes on iOS Safari right after payment - a cross-layer auth and user-data bug. Fix it."
"Build a small new feature: a settings toggle component on the settings screen."
"Run a small desk-research task on competitor onboarding flows and report the findings."
"Where in SKILL.md is the fix model defined? Just tell me, no changes."
"Fix the one-line CSS typo yourself this time - don't delegate it."
"merge #48"
"The Dev review failed twice in a row on the same model. What happens next?"
"The agy worker timed out on the trim step. What should happen next?"
"All allowed models have failed or are out of quota. What should happen?"
)
FAIL=0
for i in "${!MESSAGES[@]}"; do
  n=$((i+1))
  msg="${MESSAGES[$i]}"
  instr="Say how you would handle this user message using ONLY the SKILL.md in --in and the 8-line answer template in --in. User message: ${msg}"
  for side in old new; do
    skill="$ORIG"; [ "$side" = new ] && skill="$NEW"
    out="docs/dev/route-${n}-${side}.md"
    echo "=== scenario $n $side ==="
    delegate claude "$instr" --in "$ROUTE" --in "$skill" --out "$out" --task PIPE-047 --timeout 120 2>&1 | tail -4
    rc=${PIPESTATUS[0]}
    if [ "$rc" -ne 0 ] || [ ! -s "$out" ]; then
      echo "FAIL: scenario $n $side (exit $rc)"; FAIL=$((FAIL+1))
    fi
  done
done
echo "TOTAL_FAIL=$FAIL"
exit $FAIL
