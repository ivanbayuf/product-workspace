I'll read the required inputs and task log first.
tier: High
model: agy
fallback: agy-sonnet claude
waits_for_go: y
delegates: y
review_step: agy-sonnet read-only review of the fix diff (agy-neon if a Claude model wrote the fix), run in the same shell call as fix and diff
asks_user: go after the pre-flight note
