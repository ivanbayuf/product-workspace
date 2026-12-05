tier: High
model: agy
fallback: agy-sonnet claude
waits_for_go: n
delegates: y
review_step: retry agy once, then agy-sonnet for this call only; log and report the switch in one line; separate read-only review after the fix
asks_user: none
