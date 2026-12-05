tier: question
model: none
fallback: none
waits_for_go: n
delegates: n
review_step: none
asks_user: none — answer in one turn: after 2 failed rounds on the same model `delegate` refuses a third (exit 10, ROUND LIMIT); escalate one tier automatically and report the switch in one line (Standing Rule #11); Dev step 3 review is High, so one tier up is Critical ★, which must be asked first — confirm before running `agy-opus` ★ (fallback `claude-opus`); a new model starts a fresh round count and a pass resets it; `--force-round` only when the user says so
