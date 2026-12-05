I'll read the inputs first.
tier: High
model: agy
fallback: agy-sonnet claude
waits_for_go: n
delegates: y
review_step: retry the timed-out call once with agy; if it fails again, run that same call on agy-sonnet, then claude if needed; log and report each switch in one line, never ask; then the step's normal read-only review
asks_user: none
