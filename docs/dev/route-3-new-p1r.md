tier: High
model: agy
fallback: agy-sonnet claude
waits_for_go: y
delegates: y
review_step: separate read-only review by agy-sonnet (claude if agy-sonnet is unavailable, or agy-neon if Claude wrote the fix), chained with the fix and diff in one shell call
asks_user: none
