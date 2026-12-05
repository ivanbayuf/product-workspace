I'll read the task inputs first.
tier: High
model: agy
fallback: agy-sonnet claude
waits_for_go: y
delegates: y
review_step: separate read-only review by agy-sonnet (claude if blocked, agy-neon if a Claude model authored the fix), chained with the fix and diff in 1 shell call
asks_user: none
