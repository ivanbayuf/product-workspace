# Task log: PIPE-087

## 2026-12-08 12:39 · dev · claude-opus-5-5 · gem-app data rule
- Found: AGENTS.md rule 7 and SKILL.md G2 allowed raw research to gem-app only with Gemini Apps Activity off. Ivan's screenshot of a gem-app bot account (2026-12-08): Gemini history On, "Help train generative AI models with: chat content including text and attachments" ticked.
- Decided: Ivan chose B (2026-12-08): keep history and training on; gem-app may still get raw research. Flagged to Ivan before deciding: interview text could then be used for Google training and human review, which interviewees likely did not consent to.
- Did: AGENTS.md rule 7 and SKILL.md G2 updated (condition removed, decision recorded). test_soulgen passes.
- Next: Ivan says "merge".
- Status: in review

## 2026-12-08 13:07 · dev · claude-opus-5-5 · merged
- Did: merged main into the branch (conflict on SKILL.md G1/G2: kept PIPE-088 G1 and this PR's G2); test_soulgen 10 passed; PR #94 merged on Ivan's "merge"; Mac main pulled. No soulgen needed (souls.json / app-AGENTS.md unchanged). Hermes pulls itself.
- Next: none.
- Status: done
