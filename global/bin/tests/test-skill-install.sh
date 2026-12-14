#!/usr/bin/env bash
# Offline tests for global/bin/skill-install (local bare/work git repos, zero network).
set -u

here="$(cd "$(dirname "$0")" && pwd)"
SCRIPT="$here/../skill-install"
SB="$(mktemp -d)"; trap 'rm -rf "$SB"' EXIT

PASS=0; FAIL=0
ck() { if [ "$2" = "$3" ]; then PASS=$((PASS+1)); echo "  ok   $1"; else FAIL=$((FAIL+1)); echo "  FAIL $1: want [$2] got [$3]"; fi; }
ck_has() { case "$3" in *"$2"*) PASS=$((PASS+1)); echo "  ok   $1" ;; *) FAIL=$((FAIL+1)); echo "  FAIL $1: missing [$2]" ;; esac; }

# Fake product-workspace repo (main + feature branch)
PW="$SB/pw"
mkdir -p "$PW/global/bin" "$PW/global/skills/multi-model-pipeline" "$PW/global/skills-vendor"
cp "$SCRIPT" "$PW/global/bin/skill-install"
chmod +x "$PW/global/bin/skill-install"
( cd "$PW" && git init -q -b main && git config user.email t@t.test && git config user.name t && \
  touch global/skills/multi-model-pipeline/SKILL.md && git add -A && git commit -qm init )

# 1. Single-skill remote repo
R1="$SB/rem-single"
mkdir -p "$R1"
cat > "$R1/SKILL.md" <<'EOF'
---
name: cool-skill
description: Test single skill
---
# Cool Skill v1
EOF
mkdir -p "$R1/node_modules/junk"
echo junk > "$R1/node_modules/junk/a.js"
( cd "$R1" && git init -q -b main && git config user.email t@t.test && git config user.name t && git add -A && git commit -qm v1 )

# 2. Multi-skill remote repo (includes blocked manage-skills, graphify, and first-party clash)
R2="$SB/rem-multi"
mkdir -p "$R2/skills/alpha-skill" "$R2/skills/beta-skill" "$R2/skills/manage-skills" "$R2/skills/graphify" "$R2/skills/multi-model-pipeline"
printf -- '---\nname: alpha-skill\n---\n# Alpha\n' > "$R2/skills/alpha-skill/SKILL.md"
printf -- '---\nname: beta-skill\n---\n# Beta\n' > "$R2/skills/beta-skill/SKILL.md"
printf -- '---\nname: manage-skills\n---\n# Blocked\n' > "$R2/skills/manage-skills/SKILL.md"
printf -- '---\nname: graphify\n---\n# Blocked\n' > "$R2/skills/graphify/SKILL.md"
printf -- '---\nname: multi-model-pipeline\n---\n# Clash\n' > "$R2/skills/multi-model-pipeline/SKILL.md"
( cd "$R2" && git init -q -b main && git config user.email t@t.test && git config user.name t && git add -A && git commit -qm multi )

# Test G7 refusal on main
out_main="$(cd "$PW" && "$PW/global/bin/skill-install" "$R1" 2>&1)"; st=$?
ck "refuses install on main branch (G7)" 1 "$st"
ck_has "explains G7 branch guard" "refusing to install on 'main'" "$out_main"

# Test --dry-run allowed on main and makes no changes
out_dry="$(cd "$PW" && "$PW/global/bin/skill-install" --dry-run "$R1" 2>&1)"; st=$?
ck "--dry-run allowed on main" 0 "$st"
ck_has "--dry-run reports would add" "would add cool-skill" "$out_dry"
ck "--dry-run writes nothing" 0 "$([ -e "$PW/global/skills-vendor/cool-skill" ] && echo 1 || echo 0)"

# Switch to feature branch
( cd "$PW" && git checkout -qb feat/add-skills )

# Install single skill
out_add="$(cd "$PW" && "$PW/global/bin/skill-install" "$R1" 2>&1)"; st=$?
ck "single-skill install exits 0" 0 "$st"
ck_has "reports added cool-skill" "+ added cool-skill" "$out_add"
ck "SKILL.md copied" 1 "$([ -f "$PW/global/skills-vendor/cool-skill/SKILL.md" ] && echo 1 || echo 0)"
ck "node_modules excluded" 0 "$([ -e "$PW/global/skills-vendor/cool-skill/node_modules" ] && echo 1 || echo 0)"
ck ".git excluded" 0 "$([ -e "$PW/global/skills-vendor/cool-skill/.git" ] && echo 1 || echo 0)"

# Re-running unchanged reports unchanged
out_same="$(cd "$PW" && "$PW/global/bin/skill-install" "$R1" 2>&1)"; st=$?
ck "re-run reports unchanged" 0 "$st"
ck_has "reports = unchanged cool-skill" "= unchanged cool-skill" "$out_same"

# Update remote and re-run reports updated
printf '\n# Cool Skill v2\n' >> "$R1/SKILL.md"
( cd "$R1" && git add -A && git commit -qm v2 )
out_upd="$(cd "$PW" && "$PW/global/bin/skill-install" "$R1" 2>&1)"; st=$?
ck "update install exits 0" 0 "$st"
ck_has "reports ~ updated cool-skill" "~ updated cool-skill" "$out_upd"
ck_has "updated content present" "Cool Skill v2" "$(cat "$PW/global/skills-vendor/cool-skill/SKILL.md")"

# Multi-skill repo with filter
out_filt="$(cd "$PW" && "$PW/global/bin/skill-install" "$R2" alpha-skill 2>&1)"; st=$?
ck "filtered multi-skill install exits 0" 0 "$st"
ck "alpha-skill installed" 1 "$([ -f "$PW/global/skills-vendor/alpha-skill/SKILL.md" ] && echo 1 || echo 0)"
ck "beta-skill not installed when filtered" 0 "$([ -e "$PW/global/skills-vendor/beta-skill" ] && echo 1 || echo 0)"

# Multi-skill repo without filter: skips manage-skills, graphify, and first-party clash
out_all="$(cd "$PW" && "$PW/global/bin/skill-install" "$R2" 2>&1)"; st=$?
ck "unfiltered multi-skill install exits 0" 0 "$st"
ck "beta-skill installed" 1 "$([ -f "$PW/global/skills-vendor/beta-skill/SKILL.md" ] && echo 1 || echo 0)"
ck "manage-skills blocked" 0 "$([ -e "$PW/global/skills-vendor/manage-skills" ] && echo 1 || echo 0)"
ck "graphify blocked" 0 "$([ -e "$PW/global/skills-vendor/graphify" ] && echo 1 || echo 0)"
ck "first-party skill clash blocked" 0 "$([ -e "$PW/global/skills-vendor/multi-model-pipeline" ] && echo 1 || echo 0)"
ck_has "reports blocked skills" "3 skipped" "$out_all"

# Missing requested skill name fails cleanly
out_miss="$(cd "$PW" && "$PW/global/bin/skill-install" "$R2" nope-skill 2>&1)"; st=$?
ck "unknown requested skill exits 1" 1 "$st"
ck_has "lists available skills on miss" "available:" "$out_miss"

echo "checks passed: $PASS, failed: $FAIL"
[ "$FAIL" -eq 0 ] && echo "ALL CASES PASS" && exit 0; exit 1
