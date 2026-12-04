Edit applied to /home/ubuntu/code/product-workspace/global/standards/app-AGENTS.md: the traceability pointer line was inserted immediately after the "Who does each step:" line and before the blank line preceding the Mac note. Verified with the required command:

```
$ sed -n '1,9p' /home/ubuntu/code/product-workspace/global/standards/app-AGENTS.md
# Canonical App Agent Rules

Shared rules for every app repository (`~/code/<app>` on Mac, `~/apps/<app>` on Hermes VPS). Keep each app repo's `AGENTS.md` as a short pointer to this file.

Process docs (`product-workspace/global/process/` → `prd.md`, `ux.md`, `ui.md`, `dev.md`): worker inputs. Workers read the current phase's doc; orchestrators pass it with `--in` on full builds and don't need it to route or triage.
Who does each step: `product-workspace/global/skills/multi-model-pipeline/SKILL.md` §3 (models: §1) · Logging: `product-workspace/global/process/task-logs.md`
Traceability (Source → Decision → Output): global/standards/documentation.md §5 (every phase doc ends with this chain).

*(On Mac, `product-workspace` lives at `/Users/ivanbayu/code/product-workspace`; on VPS, use your local `product-workspace` checkout.)*
```

DONE
