I'll read the input files first.
Let me check how prior runs formatted scenario 9 and the scenario spec.
tier: High
model: agy-sonnet
fallback: claude
waits_for_go: n
delegates: y
review_step: Dev #3 review hit the round limit (2 consecutive fails on the same model, delegate exit 10 ROUND LIMIT); auto-escalate one tier in 1 line to the next reviewer (agy-sonnet, claude as fallback), rerun critique --prev, reset the fail count, and skip any model that authored the change.
asks_user: none (only if escalation reaches Critical ★ or no allowed model remains)
