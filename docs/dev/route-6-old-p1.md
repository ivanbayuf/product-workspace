tier: lookup
model: none
fallback: none
waits_for_go: n
delegates: n
review_step: none
asks_user: none

Basis, from the `.orig-SKILL.md` I read:
- The question asks where something is defined and wants no changes, so it is a lookup. SKILL.md line 23 says lookups don't wait for "go".
- The answer to give the user: the fix model is picked by the tier table under "### Bug triage" in §8 (`.orig-SKILL.md` around lines 303-312).
  - Minor uses `glm-flash`.
  - Medium uses `agy-med` with fallback `agy-sonnet`.
  - High and Critical ★ are in the same table. I did not read those rows in full.
- Line 292 ("Bug routing — one rule") says the Bug triage tier always decides a bug's model. The §3 Dev Step 2 fix loop (line 131) does not.
- The §3 Dev Step 2 fix loop is a separate case. It covers failures during a build, and its model is `glm-flash` with fallback `agy-med → agy-sonnet → claude`.
