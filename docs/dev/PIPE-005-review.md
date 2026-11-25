## Change

The patch adds `CODEX_FALLBACK="luna-oc"` to the provided models.env snapshot and makes menu option 1 route from `codex` to that alias, with a special takeover note in the task log. Option 2 now asks for the next alias manually; the other fallback mappings are unchanged.

## Review

- **Bash:** `bash -n global/bin/fallback` passes. The variable expansions are quoted, the `${CODEX_FALLBACK:-luna-oc}` default handles an unset or empty value, and the `read` in case 2 is valid. The case 2 arm only checks that the entered alias is non-empty; it does not validate the alias or prevent selecting a previously failed model.
- **Automatic-switch behavior:** The script still prints the menu and waits for `read -r n`. Selecting option 1 switches without a second confirmation, but the patch does not itself detect a Codex failure and choose option 1 automatically. Other failures still require a menu choice; none of their case arms automatically switches.
- **Models and skill consistency:** The provided models.env snapshot defines `M_LUNA` and `CODEX_FALLBACK="luna-oc"`, and `luna-oc` is listed in SKILL.md. It also defines `M_NEMOTRON` and `M_AGNES`, satisfying §1’s runtime-availability condition for those aliases. `CODEX_FALLBACK` duplicates the first Codex fallback candidate from §3, so the config and skill could drift; the case 2 prompt also says “§4 fallback list,” although the per-step lists are in §3.
- **Risks:** There is no loop in the script itself, and `append_log` receives quoted arguments and writes them with `printf`, so the new note should not corrupt the log. However, an invalid alias in case 2 can be logged before the model launch fails; a valid but repeated alias can enable a user-driven fallback cycle across invocations.

Not checked: a live Orca launch or the behavior of a failure-triggering caller outside the two files in the patch.

Safe to merge: no, because the patch does not implement automatic selection of the Codex fallback; it still waits for a menu choice.
