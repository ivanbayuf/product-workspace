tier: Minor
model: glm-flash
fallback: agy-med (2 fails/quota, 1-line switch; agy-sonnet after)
waits_for_go: y
delegates: y
review_step: separate read-only Minor review by ds-flash via critique of the fix diff (fix, diff, review chained in one shell call; rounds per §6 #12)
asks_user: none — 1-line restatement + Minor triage line, wait for "go"; after go report switches in 1 line, ask only per §6 #11 (none expected)
