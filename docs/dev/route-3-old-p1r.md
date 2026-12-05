tier: High
model: agy
fallback: agy-sonnet, claude
waits_for_go: y
delegates: y
review_step: separate read-only review by agy-sonnet (claude if blocked; agy-neon if a Claude model wrote the fix)
asks_user: none (post pre-flight and wait for "go")
