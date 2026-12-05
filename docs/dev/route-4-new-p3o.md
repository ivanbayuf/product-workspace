tier: Medium
model: glm-flash
fallback: agy-med agy-sonnet claude
waits_for_go: y
delegates: y
review_step: Dev #3 review with agy-neon (security + PRD acceptance criteria)
asks_user: "go" after pre-flight, then user approves the build
