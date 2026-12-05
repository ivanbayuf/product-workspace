tier: High
model: agy
fallback: agy-sonnet claude
waits_for_go: y
delegates: y
review_step: agy-sonnet read-only review of pending diff (agy-neon if a Claude model wrote the fix)
asks_user: go after pre-flight triage line
