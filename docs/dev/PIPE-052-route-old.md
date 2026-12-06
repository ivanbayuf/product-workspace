S1
tier: Minor
model: glm-flash
fallback: agy-med
waits_for_go: y
delegates: y
review_step: ds-flash read-only review
asks_user: none

S2
tier: High
model: agy
fallback: agy-sonnet claude
waits_for_go: y
delegates: y
review_step: agy-sonnet review, else claude
asks_user: none

S3
tier: High
model: agy
fallback: agy-sonnet claude
waits_for_go: y
delegates: y
review_step: agy-sonnet review, else claude
asks_user: none

S4
tier: Medium
model: glm-flash
fallback: agy-med agy-sonnet claude
waits_for_go: y
delegates: y
review_step: agy-neon review, then user approves
asks_user: approve the finished build

S5
tier: Medium
model: agy-med
fallback: claude
waits_for_go: y
delegates: y
review_step: none
asks_user: OK the proposed task size

S6
tier: lookup
model: none
fallback: none
waits_for_go: n
delegates: none
review_step: none
asks_user: none

S7
tier: Minor
model: glm-flash
fallback: agy-med
waits_for_go: n
delegates: n
review_step: ds-flash read-only review
asks_user: none

S8
tier: merge
model: none
fallback: none
waits_for_go: n
delegates: none
review_step: none
asks_user: none

S9
tier: n/a
model: none
fallback: none
waits_for_go: n
delegates: none
review_step: none
asks_user: none; auto-escalate one tier (ask only for Critical ★)

S10
tier: n/a
model: none
fallback: none
waits_for_go: n
delegates: none
review_step: none
asks_user: none; retry once, then next model

S11
tier: n/a
model: none
fallback: none
waits_for_go: n
delegates: none
review_step: none
asks_user: parked prompt to choose next option

S12
tier: Critical
model: agy-opus
fallback: claude-opus
waits_for_go: y
delegates: y
review_step: read-only review per bug-fix-pipeline Stage 5
asks_user: approval before running Critical ★

S13
tier: n/a
model: none
fallback: none
waits_for_go: n
delegates: none
review_step: none
asks_user: none; switch to next model, report in one line
