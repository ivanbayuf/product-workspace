### Files Changed
- [orca-kit-lib.sh](file:///Users/ivanbayu/code/product-workspace-parity-001/global/bin/orca-kit-lib.sh#L235-L238) — appended `,Bash` to `ct` in `headless_cmd` when `mode=edit` so `delegate claude ... --edit` can run shell commands while read-only mode stays without `Bash`.

### Diff
```diff
--- a/global/bin/orca-kit-lib.sh
+++ b/global/bin/orca-kit-lib.sh
@@ -233,6 +233,7 @@ headless_cmd() {
   fi
   # Pre-approve Notion MCP for claude -p (no permission prompt in background runs); Mac server name, then VPS "Workers"
   ct="mcp__claude_ai_Notion,mcp__Workers"
+  [ "$mode" = edit ] && ct="$ct,Bash"
   [ "${DELEGATE_WEB:-0}" = 1 ] && ct="$ct,WebSearch,WebFetch"
   cl="$cl --allowedTools $ct"
   # When a bot that is itself a Codex session runs `codex exec`, the child inherits CODEX_* variables
```

### Verification

**Before (reproduction):**
`claude --model sonnet --permission-mode acceptEdits --allowedTools mcp__claude_ai_Notion,mcp__Workers -p 'Run `git status` using your Bash tool. Print only the exact output or exact error.'`
```text
This command requires approval
```

**Syntax check:**
`bash -n global/bin/orca-kit-lib.sh` exited with `0` (no output).

**After (with `,Bash` in `--allowedTools`):**
`claude --model sonnet --permission-mode acceptEdits --allowedTools mcp__claude_ai_Notion,mcp__Workers,Bash -p 'Run `git status` using your Bash tool. Print only the exact output or exact error.'`
```text
* claude/parity-001-orca-hermes
 M AGENTS.md
 M global/bin/orca-kit-lib.sh
 M global/bots/soul-template.md
 M global/bots/souls.json
 M global/process/dev.md
 D global/process/pipelines.md
 M global/scripts/soulgen.py
 M global/scripts/test_soulgen.py
 M global/skills/multi-model-pipeline/SKILL.md
 M global/skills/multi-model-pipeline/references/bug-fix-pipeline.md
 M global/skills/multi-model-pipeline/references/dry-run-procedure.md
 M global/skills/multi-model-pipeline/references/invoking-workers.md
 M global/standards/app-AGENTS.md
 M global/standards/handoffs.md
 D indexes/tasks.yaml
?? .pipeline/pending/
?? docs/dev/critiques/
?? docs/logs/PARITY-001-audit.md
?? docs/logs/PARITY-001-bash-fix-summary.md
?? docs/logs/PARITY-001-claude-failure.md
?? docs/logs/PARITY-001-high-summary.md.partial
?? docs/logs/PARITY-001-medium-r2-summary.md
?? docs/logs/PARITY-001-medium-summary.md
?? docs/logs/PARITY-001.md
```

**Git diff check:**
`git diff --stat` showed 15 modified/deleted files total in the worktree (14 pre-existing from earlier `PARITY-001` steps, plus `global/bin/orca-kit-lib.sh | 1 +`); `git diff global/bin/orca-kit-lib.sh` confirmed only the 1-line insertion above was made in this step.

### Left Open
- End-to-end `delegate claude ... --edit` wrapper execution was not run directly; `DELEGATE_WEB=1` combined with `Bash` and `claude-opus` were not tested.
- Note that `global/bin/orca-kit-lib.sh` is symlinked into `~/.local/bin` from the main checkout, so the fix in this worktree won't affect live `delegate` runs until merged/deployed.
