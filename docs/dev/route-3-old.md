tier: High
model: agy
fallback: agy-sonnet claude
waits_for_go: y
delegates: y
review_step: read-only review by agy-sonnet (agy-neon if a Claude model wrote the fix), run in the same shell call as the fix and diff
asks_user: "go" after the pre-flight note
