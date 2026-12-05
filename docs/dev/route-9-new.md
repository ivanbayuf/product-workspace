tier: High
model: agy-sonnet
fallback: claude
waits_for_go: n
delegates: y
review_step: Round limit hit (exit 10, no 3rd round on the same model). Auto-escalate in 1 line to the next Dev #3 reviewer, which resets the round count. Run `critique <diff> --prev <round-2 critique>` there, with `claude` as the fallback. If the author was `agy-sonnet` or `claude`, skip both and use `agy-neon` instead.
asks_user: none (only if Critical ★ or no allowed model remains)
