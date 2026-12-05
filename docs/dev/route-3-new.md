tier: High
model: agy
fallback: agy-sonnet claude
waits_for_go: y
delegates: y
review_step: separate read-only review by agy-sonnet (claude if blocked, agy-neon if a Claude model wrote the fix), run in the same shell call as the fix and diff
asks_user: none
