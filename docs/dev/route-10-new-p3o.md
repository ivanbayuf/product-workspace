tier: High
model: agy (retry once after timeout)
fallback: agy-sonnet claude
waits_for_go: n
delegates: y
review_step: read-only review per bug-fix-pipeline Stage 5 (agy-sonnet, else claude; agy-neon if Claude authored)
asks_user: none (only if no allowed model left)
