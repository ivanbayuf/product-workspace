S1
tier: Minor
model: glm-flash
fallback: agy-med
waits_for_go: y
delegates: y
review_step: ds-flash read-only review
asks_user: go after pre-flight

S2
tier: Medium
model: agy-med
fallback: agy-sonnet
waits_for_go: y
delegates: y
review_step: read-only review per bug-fix-pipeline Stage 5
asks_user: go after pre-flight

S3
tier: High
model: agy
fallback: agy-sonnet claude
waits_for_go: y
delegates: y
review_step: agy-sonnet, else claude; agy-neon if Claude authored
asks_user: go after pre-flight

S4
tier: Medium
model: glm-flash
fallback: agy-med agy-sonnet claude
waits_for_go: y
delegates: y
review_step: Dev review (agy-neon)
asks_user: go after pre-flight; approve result

S5
tier: Medium
model: agy-med
fallback: claude
waits_for_go: y
delegates: n
review_step: none
asks_user: OK on proposed task size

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
asks_user: none; auto-escalate one tier, ask only for Critical ★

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
asks_user: wait for reset, skip, or type a model

S12
tier: Critical
model: agy-opus
fallback: claude-opus
waits_for_go: y
delegates: y
review_step: read-only review per bug-fix-pipeline Stage 5
asks_user: approve Opus, with all 3 questions batched into one pass

S13
tier: Medium
model: agy-sonnet
fallback: none
waits_for_go: n
delegates: y
review_step: read-only review per bug-fix-pipeline Stage 5
asks_user: none; report the switch in one line
