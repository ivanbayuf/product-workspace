tier: High
model: agy (retry once after the timeout)
fallback: agy-sonnet, claude
waits_for_go: n
delegates: y
review_step: read-only review by agy-sonnet (claude if blocked; agy-neon if a Claude model wrote the fix)
asks_user: none (ask only if no allowed model remains)
