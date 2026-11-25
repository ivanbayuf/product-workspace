What changed: Commit `d472c26` adds caller-ordered fallback, quota blocks and return, temporary retries, guards, logging, and offline tests. Commit `96589ed` replaces the fallback rule in `SKILL.md`; without `--fallback`, the implementation retains the old single-model failure behavior.

Review against the seven requirements:
1. **Fallback order:** The implementation builds its model queue from the primary and the caller’s `--fallback` list; it does not add or reorder models.
2. **Quota and return:** It stores a block, skips active blocks, and retries the original after expiry. However, reset times with numeric offsets are parsed as UTC without applying the offset, so the stored deadline can be wrong.
3. **Temporary errors:** It retries the same model once, then switches for that call without a block note.
4. **Guards:** Raw-input runs skip free fallback models; starred `claude-opus` parks rather than switching; no allowed model means a non-zero park.
5. **Logging:** Switches are echoed and appended to the task log. Automatic fallback does not ask for approval; parking does ask the user to choose the next model.
6. **Wording:** The replacement line matches the implementation’s main behavior and preserves no-list behavior. But surrounding §4 rules still call for approval on batch, swarm, and critique failures, and its heading still says the user approves every fallback. Those rules conflict with the new automatic rule; the Hermes spec does not include those exceptions. The Hermes spec also says malformed block records are ignored, while the implementation can treat a numeric prefix in a malformed record as an active block.
7. **Tests:** `bash global/bin/tests/test-delegate-fallback.sh` passed all 42 checks across the 10 required cases plus the isolation precheck. It uses stubbed errors and a fake epoch, with no model calls or network. The script leaves `.scratch/pipe007-tests/` behind after the run; it removes that directory only at startup.

Safe to approve: no, because offset reset times can block models until the wrong time, and the remaining §4 wording conflicts with automatic fallback.
