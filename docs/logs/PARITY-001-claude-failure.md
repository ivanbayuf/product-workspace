## Exact command

From `headless_cmd` in [orca-kit-lib.sh](file:///Users/ivanbayu/code/product-workspace-parity-001/global/bin/orca-kit-lib.sh#L225-L250) and `CLAUDE_MODEL="sonnet"` in [models.env](file:///Users/ivanbayu/code/product-workspace-parity-001/global/config/models.env#L27), `delegate claude ... --edit` (with `DELEGATE_WEB=0`) builds:

```sh
claude --model sonnet --permission-mode acceptEdits --allowedTools mcp__claude_ai_Notion,mcp__Workers -p "$(cat '<pf>')" > '<out>'
```

Where `<pf>` is `$KIT_HOME/prompts/$stamp-delegate-claude.txt` and `<out>` is `$tmp` (when `--fallback` is passed) or `$outabs`. If `--web` (`DELEGATE_WEB=1`) were passed, `--allowedTools` would be `mcp__claude_ai_Notion,mcp__Workers,WebSearch,WebFetch`.

## Reproduction (commands + output)

Installed CLI version: `2.1.332 (Claude Code)`.

1. Exact `delegate` edit-mode flags with `echo OK`:

Command:
```sh
claude --model sonnet --permission-mode acceptEdits --allowedTools mcp__claude_ai_Notion,mcp__Workers -p 'Run `echo OK` using your Bash tool. Print only the exact command output or the exact error.' 2>&1; echo "EXIT_CODE=$?"
```

Output:
```text
OK
EXIT_CODE=0
```

2. Exact `delegate` edit-mode flags with `git status` and `ls` (commands from `PARITY-001-high-summary.md.partial`):

Command:
```sh
claude --model sonnet --permission-mode acceptEdits --allowedTools mcp__claude_ai_Notion,mcp__Workers -p 'Run `git status` and `ls` using your Bash tool. Print only the exact output or exact error.' 2>&1; echo "EXIT_CODE=$?"
```

Output:
```text
`git status`:
```
This command requires approval
```

`ls`:
```
This command requires approval
```
EXIT_CODE=0
```

3. Exact `delegate` read-only flags (no `--permission-mode acceptEdits`) with `git status -s`:

Command:
```sh
claude --model sonnet --allowedTools mcp__claude_ai_Notion,mcp__Workers -p 'Run `git status -s` using your Bash tool. Print only the exact output or exact error.' 2>&1; echo "EXIT_CODE=$?"
```

Output:
```text
```
This command requires approval
```

I didn't retry it or try another way, so there is no `git status` output.
EXIT_CODE=0
```

4. Candidate fixed flags (adding `Bash` to `--allowedTools`) with `python3` and `git branch --show-current`:

Command:
```sh
claude --model sonnet --permission-mode acceptEdits --allowedTools mcp__claude_ai_Notion,mcp__Workers,Bash -p 'Run `python3 -c "print(123+456)"` using your Bash tool and print the exact stdout.' 2>&1; echo "EXIT_CODE=$?"
```

Output:
```text
`579`

Skipped nothing; no files were changed.
EXIT_CODE=0
```

Command:
```sh
claude --model sonnet --permission-mode acceptEdits --allowedTools mcp__claude_ai_Notion,mcp__Workers,Bash -p 'Run `git branch --show-current` using your Bash tool and print only the exact stdout.' 2>&1; echo "EXIT_CODE=$?"
```

Output:
```text
claude/parity-001-orca-hermes
EXIT_CODE=0
```

## Root cause

- `--permission-mode acceptEdits` only auto-approves file edits; it does not auto-approve `Bash` tool calls.
- `headless_cmd` in [orca-kit-lib.sh](file:///Users/ivanbayu/code/product-workspace-parity-001/global/bin/orca-kit-lib.sh#L235-L237) sets `--allowedTools mcp__claude_ai_Notion,mcp__Workers` (plus `WebSearch,WebFetch` if `DELEGATE_WEB=1`), omitting `Bash`.
- In non-interactive `-p` (`--print`) mode, there is no interactive user to approve tool prompts, so any `Bash` invocation not on Claude Code's built-in auto-approved safe list (`echo` succeeded, while `git status`, `ls`, `python3`, `rm`, `grep` require approval) is denied with `This command requires approval`.
- `claude` still exits `0` and reports failure (`===FAILED===`), which `delegate` treats as `A_PARTIAL=1` / `A_CLASS=temporary`, retrying once before falling back or parking.
- **Read-only vs `--edit`:** This affects read-only `claude` steps too if they invoke `Bash` commands requiring approval (reproduced above with `git status -s`). Read-only steps that only use built-in file-reading tools (`Read`, `Grep`, `Glob`) or auto-approved commands do not hit it.

## Smallest fix

In `headless_cmd` in [orca-kit-lib.sh](file:///Users/ivanbayu/code/product-workspace-parity-001/global/bin/orca-kit-lib.sh#L235-L237), append `,Bash` to `ct` when `mode=edit` (keeping read-only runs without `Bash` write/exec access):

```sh
  ct="mcp__claude_ai_Notion,mcp__Workers"
  [ "$mode" = edit ] && ct="$ct,Bash"
  [ "${DELEGATE_WEB:-0}" = 1 ] && ct="$ct,WebSearch,WebFetch"
  cl="$cl --allowedTools $ct"
```

Exact new command string built for `claude` in `--edit` mode (`DELEGATE_WEB=0`):

```sh
claude --model sonnet --permission-mode acceptEdits --allowedTools mcp__claude_ai_Notion,mcp__Workers,Bash -p "$(cat '<pf>')" > '<out>'
```

`Bash` is supported directly by `--allowedTools` in the installed CLI (`2.1.332`), so no new or alternative flags are needed.

## Not verified

- File-editing tools (`Edit`, `Write`) and mutating shell commands (`rm`, `git` writes) were not executed due to the read-only constraint on the repo.
- `claude-opus` (`--model opus`) was not tested.
- `DELEGATE_WEB=1` (`--web`) combined with `Bash` in `--allowedTools` was not tested.
- End-to-end execution of `delegate claude ... --edit` after the proposed change was not run.
