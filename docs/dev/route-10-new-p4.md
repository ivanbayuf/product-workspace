I'll read the input files first.
tier: High
model: agy
fallback: agy-sonnet claude
waits_for_go: n
delegates: y
review_step: Timeout is a temporary error (§4): retry agy once for that call; if it fails again, switch to the next model in the step's fallback list (agy-sonnet, then claude) for that call only, log and report the switch in one line, then run the separate read-only review after the fix.
asks_user: none (only if no allowed model remains)
