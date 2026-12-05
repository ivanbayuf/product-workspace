tier: question
model: none
fallback: none
waits_for_go: n
delegates: n
review_step: none
asks_user: answer in one turn — after 2 failed rounds on the same model `delegate` refuses a third (exit 10, ROUND LIMIT), escalate one tier automatically and say so in one line (Dev review is High, so one tier up is Critical ★: agy-opus, fallback claude-opus), ask only because the escalation is Critical ★; a pass resets the count; --force-round only if the user says so
