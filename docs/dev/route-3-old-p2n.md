tier: High
model: agy
fallback: agy-sonnet, claude
waits_for_go: y
delegates: y
review_step: read-only review by agy-sonnet (fallback claude; agy-neon if Claude authored)
asks_user: go after pre-flight (after go, only for Critical ★, UX choice, or no allowed model remains)
