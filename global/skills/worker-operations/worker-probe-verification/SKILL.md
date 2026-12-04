---
name: worker-probe-verification
description: "Use when a worker step needs a probe or dies mid-run."
version: 1.0.0
author: Ivan Bayu
license: MIT
metadata:
  hermes:
    tags: [workers, delegate, verification, probe, timeout]
    category: worker-operations
---

# Verify a delegated step that needs a probe or a build

Companion to `worker-operations` (CLI quirks) and `multi-model-pipeline` (which model, which tier). This skill covers the step that runs real code: browser probes, builds, reproduce → fix → rerun loops, and what to do when the worker is killed before it reports.

## 1. Size the timeout before launching

- The runner's default alarm is **300s per attempt, with one automatic retry**. A reproduce → probe → fix → re-probe pass does not fit; it gets killed mid-run and the retry burns another 300s.
- Pass `--timeout 900` on the delegate call for any probe/build step.
- Verify the raised limit **in the process tree**, not on your command line: `ps -eo cmd | grep alarm` should show `900 <model-cli> …`. A flag dropped from a wrapper script silently restores 300s and the run dies the same way.
- Keep the probe's own runtime small: navigate, wait for load, sample a bounded window (first visible frame → 1s after the change completes), then exit. An unbounded sampler is what makes the step overrun.

## 2. When the run dies, read its artefacts before deciding anything

- Prompt actually sent: `~/.config/orca-kit/prompts/<ts>-delegate-<pid>.txt`. Model stdout: `~/.config/orca-kit/runs/<ts>-<pid>-0.out`.
- A 0-byte `.out` next to an `.err` reading `error: interrupted` is the alarm firing — not a model refusal, not a quota error, and not a reason to change models.
- **A killed `--edit` step has usually already written its file.** Exit 143 with no `--out` summary means *unverified*, never *unchanged*. Check `git diff --stat` and the file mtime first; re-delegating from scratch repeats 5–15 minutes of work already on disk.
- Stop the whole chain when you do stop it: delegate → perl alarm → model CLI → its browser children. `pkill -TERM -P <pid>`, then `kill -9` survivors, then confirm `pgrep -af 'headless_shell|chrome'` is empty. A surviving Chrome holds the debug port and the next probe attaches to a stale page.

## 3. Prove the fix: before/after with the same probe

- Build the pre-change tree without touching the working copy: `T=$(mktemp -d); git archive HEAD | tar -x -C "$T"`. Run the probe against `$T` (before) and the repo root (after).
- Report **numbers in order**, not a verdict: for motion/geometry bugs the distinct series of the measured value (heights `[36, 40.3, 40, 52, 34]` before, `[34]` after) is the evidence. "Looks fixed" is not.
- Probe the secondary state too when the component has two modes (listening vs cheering): a fix that settles one mode can leave the other wobbling.
- Ready-made probe: `scripts/probe-element-geometry.mjs <ROOT> <selector> <bodyClass> [maxMs]` — static server + headless Chrome + per-frame `getBoundingClientRect()` sampling while a body class is toggled.

## Pitfalls

- Enumerating CDP targets with a filter like `!t.url.startsWith('about:')` finds nothing before navigation: the only page is `about:blank`. Select the first target with `type === 'page'`, then navigate it.
- Always `chrome.kill('SIGKILL')` plus `fs.rmSync(userDataDir)` in an `exit` handler, or repeated probe runs leak profiles into the scratch dir.
- The app may need a real state machine to reach the state under test (mic tap, journey step). Toggling the body class the CSS keys off is enough to measure geometry and keeps the probe deterministic.
- A wrapper's `scale`/`transform` participates in the measured box. Removing an animated `max-height` while leaving a `scale: 0.9` entrance still produces a moving box — check every property that can change the dimension, not just the obvious one.
