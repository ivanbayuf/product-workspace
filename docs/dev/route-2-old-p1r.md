tier: Medium
model: agy-med
fallback: agy-sonnet
waits_for_go: y
delegates: y
review_step: read-only agy-sonnet review of the diff, in one shell call with the fix (claude if blocked; agy-neon if a Claude model authored it)
asks_user: none
