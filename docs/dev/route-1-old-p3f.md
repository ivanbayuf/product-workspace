tier: Minor
model: glm-flash
fallback: agy-med
waits_for_go: y
delegates: y
review_step: read-only ds-flash critique of the fix diff (fix, diff, review in one shell call)
asks_user: none — one-line restatement + triage line, then wait for "go"; fallbacks and review rounds run without asking
