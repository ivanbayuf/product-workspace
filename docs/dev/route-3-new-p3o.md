tier: High
model: agy
fallback: agy-sonnet claude
waits_for_go: y
delegates: y
review_step: read-only review by agy-sonnet (else claude; agy-neon if Claude authored)
asks_user: none (only go after pre-flight; ask only if no allowed model left)
