I'll read the inputs first.
tier: Minor
model: glm-flash
fallback: agy-med
waits_for_go: y
delegates: y
review_step: read-only ds-flash review of the diff (same shell call as fix)
asks_user: one-line note that Rule #9 bars self-edit, then wait for "go" before delegating
