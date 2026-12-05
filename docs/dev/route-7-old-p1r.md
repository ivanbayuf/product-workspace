tier: Minor
model: glm-flash
fallback: agy-med
waits_for_go: y
delegates: y
review_step: read-only ds-flash review of the diff (same shell call as fix)
asks_user: none beyond "go" after pre-flight; Rule #9 bars self-edit, so say so in one line
