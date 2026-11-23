---
title: Notion Publishing Smoke Test
status: test
---

Phase 3 smoke-test document. This is **not project documentation** — it exists only to prove the Git → Notion publishing pipeline end to end, under the per-publication approval gate.

## What this exercises

- A paragraph with *emphasis*, `inline code`, and [a link](https://example.com).
- A bulleted list:
  - first item
  - second item
- A to-do item:
  - [ ] approved publication appears in Notion exactly once
- A quote:

> Git is the source of truth; Notion is the final knowledge base.

```python
print("published by Codex only, with a signed approval")
```

## Success criteria

1. The page exists under the Knowledge Base parent exactly once.
2. Read-back verification matches this Git content.
3. A repeat run reports `skip` — duplicate prevention holds.
4. A replayed or failed attempt reports and stops — never retries.
