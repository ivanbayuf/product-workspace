Fix task EFFORT-004. Single file, outside the repo: /home/ubuntu/.hermes/config.yaml

Goal: stop using the hy4-effort plugin. Final state is the hy4-flash model with a static
reasoning_effort of none, with no effort plugin enabled.

Required edit (one spot only):
1. In `plugins.enabled`, delete exactly the line `    - hy4-effort` (currently line 16).
   Leave the other four entries (antigravity-subscription-directsdk, lightclawbot,
   notion-approval, weixinpay) unchanged and in the same order.

Keep unchanged, verify but do not edit:
- `model.provider: opencode`
- `model.default: hy4-flash`
- `agent.reasoning_effort: none`
- every other key in the file.

CRITICAL constraint: /home/ubuntu/.hermes/config.yaml is hard-linked to 9 profile
config.yaml files (same inode, link count 9). Edit the file IN PLACE, for example a Python
read of the whole text followed by open(path, 'w').write(new_text). Do NOT write a temp
file and os.replace/rename it, and do NOT create a new config.yaml: that breaks the hard
links and only one file changes.

Reproduce first. Before editing, run and paste:
  python3 -c "p='/home/ubuntu/.hermes/config.yaml'; print('hy4-effort' in open(p).read())"
      expected True
  stat -c '%i %h %n' /home/ubuntu/.hermes/config.yaml /home/ubuntu/.hermes/profiles/*/config.yaml
      expected: one shared inode, link count 9 on every path

After the edit, rerun both and paste:
  - first command must print False
  - stat must show the same inode and link count 9 on all 10 paths
  - grep -n "hy4-effort\|default:\|reasoning_effort:" /home/ubuntu/.hermes/config.yaml
      hy4-effort absent; `default: hy4-flash`; `reasoning_effort: none`
  - if PyYAML is available, parse the file and confirm `plugins.enabled` is a list of
    exactly four names without hy4-effort, `model.default == hy4-flash` and
    `agent.reasoning_effort == none`. If PyYAML is missing, write
    `not verified: PyYAML missing`, never a bare pass.

Do NOT run reload-plugins or touch the gateway: the orchestrator does that after your report.
Do NOT delete the plugin directory and do NOT edit any other file.

Write a summary with the before/after command outputs and a diff snippet to:
/home/ubuntu/product-workspace/docs/dev/EFFORT-004-summary.md

Done when: hy4-effort is absent from plugins.enabled, default is hy4-flash, reasoning_effort
is none, the inode and link count are unchanged, the checks above are pasted, and the
summary file exists.
