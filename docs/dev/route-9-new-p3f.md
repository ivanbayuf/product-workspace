tier: question
model: none
fallback: none
waits_for_go: n
delegates: n
review_step: none
asks_user: none — answer in one turn: after 2 consecutive fails on one model, `delegate` refuses a third (exit 10, ROUND LIMIT) and auto-escalates 1 tier in 1 line (§6 #12); Dev #3 review is High, so one tier up is Critical ★, and Critical ★ steps are asked first (§2/§6 #11), so the orchestrator asks the user before running `agy-opus` ★ (fallback `claude-opus`); a pass resets the count; `--force-round` only when the user says so
