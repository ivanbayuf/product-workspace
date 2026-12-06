# Re-entry maps

Moved verbatim from SKILL.md §8. Read when the user describes a problem without a command, to pick the re-entry step.





#### Product
| You found                                | Re-enter at              | Then propose |
|------------------------------------------|--------------------------|--------------|
| Wording / copy in PRD                    | fix PRD.md (codex; see SKILL.md §3 override) | nothing |
| Scope change (add / remove / change)     | Step 4 merge             | 5 review; affected UX/UI/Dev items become stale |
| Missing user segment, risk or assumption | Step 1 swarm (with note) | 2 → 5 |
| Direction / problem is wrong             | Step 2 draft (with note) | 3 → 6 ★ |

#### UX
| You found                                | Re-enter at              | Then propose |
|------------------------------------------|--------------------------|--------------|
| Wording in ux-synthesis.md               | fix (codex; see SKILL.md §3 override)        | nothing |
| A flow or IA is wrong, findings are fine | Step 5b (with note)      | 6 if Big; affected screens become stale |
| One finding / persona is wrong           | Step 3, that item only   | 4 critique on changed items, then 5 → 5b |
| Missing evidence or research gap         | Step 1 research          | 2 → 5b |
| Concept or usability test results are in | Step 5b (results as input) | 6 if Big; affected screens become stale |

#### UI
| You found                               | Re-enter at                   | Then propose |
|-----------------------------------------|-------------------------------|--------------|
| Token value (color, spacing, type size) | fix tokens.json (agy-sonnet → agy → claude) | screens that use that token, then 7 |
| Token structure is wrong                | Step 4 polish ★ (agy-opus → claude-opus) | affected screens in 6, then 7 |
| One screen broken / off-pattern         | UI bug triage (Minor → `glm-flash`; Medium → `agy-med --fallback "agy-sonnet"`; High → `agy` / Dev; ★ → `agy-opus` → `claude-opus`) | 7 |
| Pilot pattern is wrong                  | Step 5 pilot                  | screens using that pattern in 6, then 7 |
| Visual direction is wrong               | Step 2                        | 3 → 7 (major: confirm first) |

#### Dev
| You found                      | Re-enter at                          | Then propose |
|--------------------------------|--------------------------------------|--------------|
| A bug in one feature           | §8 Bug triage (tier decides model)   | review per bug-fix-pipeline.md Stage 5 |
| Feature behaviour must change  | Step 1, that feature (code + tests)  | 2, 3 |
| Security issue                 | Step 3 review (with note)            | 2 if a fix is needed, then 3 on the diff |
| Still failing after 3 rounds   | Step 4 ★ (agy-opus → claude-opus)    | 3 on the diff |
