# Shared Notion updater — draft for the throwaway live test

status: draft (not committed; becomes the content of docs/define/smoke-test.md on the draft branch)

# Smoke Test

This page is the throwaway target for the shared Notion updater (PIPE-011).

- One **bold**, one *italic*, one `inline code`, and a [link](https://example.com).
- Nested list:
  - outer item A
    - inner item A.1
  - outer item B
- Table:

| Step | Expectation |
|------|-------------|
| dry-run | preview only, zero writes |
| sign | Ed25519 SSHSIG over the plan file |
| publish | in-place update, read-back verified |

- Quote: formatting must survive — **verbatim from this draft**.
