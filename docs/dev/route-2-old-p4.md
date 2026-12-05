I'll read the input files and task log first.
tier: Medium
model: agy-med
fallback: agy-sonnet
waits_for_go: y
delegates: y
review_step: separate read-only critique of the diff, run in the same shell call as the fix; the reviewer is set by references/bug-fix-pipeline.md Stage 5, which is not in the inputs, so it is unknown
asks_user: none
