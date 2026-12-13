# REPLY-STYLE-001 · Replies detailed with context

## 2026-12-13 · dev · claude opus · Switch shared reply style from short to detailed with context
- Why: Ivan asked for detailed answers with context instead of short ones, and wants Hermes to apply it too.
- Did: rewrote global/standards/replies.md (detailed, with context, focused; plain words and no filler kept; verbatim outputs still win). Updated the lines that repeated "short": AGENTS.md rule 10, global/bots/soul-template.md Replies, multi-model-pipeline SKILL.md rule 10, and the default Hermes identity in global/bots/souls.json.
- Left as is: the To-Do bot's "short" style (digest is returned verbatim).
- Checked: soulgen.py --platform all renders into a temp dir; 16 SOULs carry the new line, the Hermes default identity carries the new text.
- Next: Ivan says merge → Mac and Hermes regenerate SOULs on pull.
- Status: review

## 2026-12-13 · dev · claude opus · Merged
- Did: Ivan said merge; PR #144 merged to main. Mac and Hermes regenerate SOULs on their next pull.
- Next: —
- Status: done
